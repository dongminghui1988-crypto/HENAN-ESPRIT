import { schemas, cleanRecord } from './workspace-schema.js';
const now=()=>new Date().toISOString();
const uuid=()=>crypto.randomUUID();
export const day=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const validId=id=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id||'');
export const rows=async (db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
export const audit=(db,actor,action,entity,id)=>stmt(db,'INSERT INTO workspace_audit VALUES (?,?,?,?,?,?)',uuid(),actor,action,entity,id,now());
export class HTTPError extends Error { constructor(status,message){super(message);this.status=status;} }
export async function bounded(req,max) {
 if(Number(req.headers.get('Content-Length'))>max) throw new HTTPError(413,'文件或请求过大');
 const reader=req.body?.getReader(); if(!reader) throw new HTTPError(400,'缺少内容');
 const chunks=[];let size=0;
 try{
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new HTTPError(413,'文件或请求过大');}chunks.push(value);}
 }finally{reader.releaseLock();}
 const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out;
}
export async function jsonBody(req,max=64*1024){
 if(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json') throw new HTTPError(415,'需要 JSON');
 const bytes=await bounded(req,max);
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new HTTPError(400,'JSON 无效');}
}
export async function ensureRefs(db,table,record){
 for(const [k,f] of Object.entries(schemas[table].fields)){
   if(f.ref&&record[k]&&!(await stmt(db,'SELECT id FROM '+f.ref+' WHERE id=?',record[k]).first())) throw new HTTPError(400,'关联记录不存在');
 }
}
export async function saveRecord(db,actor,table,input,id=null){
 let record;try{record=cleanRecord(table,input);}catch(e){throw new HTTPError(400,e.message);}
 await ensureRefs(db,table,record);
 const keys=Object.keys(record), values=Object.values(record), t=now();
 if(id){
   if(!validId(id)||!(await stmt(db,'SELECT id FROM '+table+' WHERE id=?',id).first())) throw new HTTPError(404,'记录不存在');
   await db.batch([stmt(db,'UPDATE '+table+' SET '+keys.map(k=>k+'=?').join(',')+',updated_at=? WHERE id=?',...values,t,id),audit(db,actor,'update',table,id),...followupPlan(db,actor,table,record,t)]);
 }else{
   id=uuid();await db.batch([stmt(db,'INSERT INTO '+table+' (id,'+keys.join(',')+',created_at,updated_at) VALUES ('+Array(keys.length+3).fill('?').join(',')+')',id,...values,t,t),audit(db,actor,'create',table,id),...followupPlan(db,actor,table,record,t)]);
 }
 return id;
}
function followupPlan(db,actor,table,r,t){
 if(table!=='followups'||!r.inquiry_id||!r.next_date)return [];
 return [stmt(db,'UPDATE inquiries SET next_date=?,updated_at=? WHERE id=?',r.next_date,t,r.inquiry_id),audit(db,actor,'schedule-followup','inquiries',r.inquiry_id)];
}
export async function convertInquiry(db,actor,id){
 const r=await stmt(db,'SELECT * FROM inquiries WHERE id=?',id).first();
 if(!r)throw new HTTPError(404,'询盘不存在');
 if(r.customer_id)return r.customer_id;
 const cid=uuid(),t=now();
 // Atomic conversion and link; conditional claim prevents duplicate creation during a concurrent retry.
 await db.batch([
  stmt(db,`INSERT INTO customers (id,company,contact,country,email,phone,source,status,created_at,updated_at)
   SELECT ?,company,contact,country,email,phone,source,'潜在客户',?,? FROM inquiries WHERE id=? AND customer_id IS NULL`,cid,t,t,id),
  stmt(db,'UPDATE inquiries SET customer_id=?,updated_at=? WHERE id=? AND customer_id IS NULL AND EXISTS(SELECT 1 FROM customers WHERE id=?)',cid,t,id,cid),
  audit(db,actor,'convert-customer','inquiries',id)
 ]);
 const updated=await stmt(db,'SELECT customer_id FROM inquiries WHERE id=?',id).first();
 if(!updated?.customer_id)throw new HTTPError(409,'客户关联失败，请重试');
 return updated.customer_id;
}
export async function deleteRecord(db,actor,table,id){
 if(!validId(id)||!(await stmt(db,'SELECT id FROM '+table+' WHERE id=?',id).first())) throw new HTTPError(404,'记录不存在');
 // Never silently remove relationships: ask the owner to un-link or delete dependent records first.
 const deps=table==='customers'?[['inquiries','customer_id'],['followups','customer_id']]:table==='inquiries'?[['followups','inquiry_id'],['tasks','inquiry_id'],['attachments','inquiry_id']]:[];
 for(const [t,k] of deps){if(await stmt(db,'SELECT id FROM '+t+' WHERE '+k+'=? LIMIT 1',id).first())throw new HTTPError(409,'仍有相关记录，请先解除关联');}
 await db.batch([stmt(db,'DELETE FROM '+table+' WHERE id=?',id),audit(db,actor,'delete',table,id)]);
}
export async function listRecords(db,table,url){
 const keys=Object.keys(schemas[table].fields), q=(url.searchParams.get('q')||'').slice(0,200), page=Math.max(1,Math.min(100000,Number.parseInt(url.searchParams.get('page')||'1')||1));
 const where=q?' WHERE '+keys.map(k=>'instr(lower(coalesce('+k+",'')),lower(?))>0").join(' OR '):'';
 const args=q?keys.map(()=>q):[];
 const results=await rows(db,'SELECT * FROM '+table+where+' ORDER BY updated_at DESC,id LIMIT 51 OFFSET ?',...args,(page-1)*50);
 return {records:results.slice(0,50),more:results.length>50,page};
}
const csvCell=v=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';
export function csv(records,keys){return '\uFEFF'+[keys.map(csvCell).join(','),...records.map(r=>keys.map(k=>csvCell(r[k])).join(','))].join('\r\n');}
// Excel UTF-8 CSV, strict quoted-field parser; no dynamic formulas or workbook evaluation.
export function parseCSV(text){
 text=text.replace(/^\uFEFF/,'');const out=[];let row=[],field='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){const c=text[i];
   if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
   if(closed&&c!==','&&c!=='\r'&&c!=='\n')throw new HTTPError(400,'CSV 引号格式错误');
   if(c==='"'&&!field&&!closed){quoted=true;continue;}
   if(c===','||c==='\r'||c==='\n'){row.push(field);field='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;out.push(row);row=[];}continue;}
   if(c==='"')throw new HTTPError(400,'CSV 引号格式错误');field+=c;
 }
 if(quoted)throw new HTTPError(400,'CSV 引号未闭合');
 if(field||row.length||closed){row.push(field);out.push(row);}
 return out.filter(r=>r.some(v=>v!==''));
}
export async function importRecords(db,actor,table,req){
 const bytes=await bounded(req,512*1024);let parsed;
 try{parsed=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch(e){throw new HTTPError(400,e instanceof HTTPError?e.message:'CSV 必须为 UTF-8');}
 const [header,...body]=parsed;const fields=schemas[table].fields;
 if(!header||!body.length||body.length>100||header.some(h=>!Object.hasOwn(fields,h))||new Set(header).size!==header.length)throw new HTTPError(400,'请使用导入模板，每批 1–100 行');
 const operations=[];
 for(let i=0;i<body.length;i++){
   if(body[i].length!==header.length)throw new HTTPError(400,'第 '+(i+2)+' 行列数错误');
   let record;
   try{record=cleanRecord(table,Object.fromEntries(header.map((k,j)=>[k,body[i][j]])));await ensureRefs(db,table,record);}catch(e){throw new HTTPError(400,'第 '+(i+2)+' 行：'+e.message);}
   const id=uuid(),t=now(),keys=Object.keys(record);
   operations.push(stmt(db,'INSERT INTO '+table+' (id,'+keys.join(',')+',created_at,updated_at) VALUES ('+Array(keys.length+3).fill('?').join(',')+')',id,...Object.values(record),t,t));
 }
 operations.push(audit(db,actor,'import:'+body.length,table,'batch'));
 await db.batch(operations);return body.length;
}
export async function dashboard(db){
 const today=day(), start=new Date(Date.parse(today)-6*86400000).toISOString().slice(0,10);
 const counts=await stmt(db,`SELECT
   (SELECT count(*) FROM customers) customers,
   (SELECT count(*) FROM inquiries WHERE status='新询盘') new_inquiries,
   (SELECT count(*) FROM inquiries WHERE status IN ('已报价','谈判中')) active_quotes,
   (SELECT count(*) FROM inquiries WHERE status='已成交') won,
   (SELECT count(*) FROM tasks WHERE status='待办' AND due_date<=?) due_tasks,
   (SELECT count(*) FROM inquiries WHERE next_date<>'' AND next_date<=? AND status NOT IN ('已成交','已丢单','暂缓')) due_inquiries`,today,today).first();
 return {today,counts, tasks:await rows(db,"SELECT * FROM tasks WHERE status='待办' ORDER BY due_date LIMIT 10"),
 inquiries:await rows(db,"SELECT * FROM inquiries WHERE next_date<>'' AND status NOT IN ('已成交','已丢单','暂缓') ORDER BY next_date LIMIT 10"),
 stage:await rows(db,'SELECT status,count(*) total FROM inquiries GROUP BY status ORDER BY total DESC'),
 trend:await rows(db,'SELECT day,sum(views) views FROM page_daily WHERE day>=? GROUP BY day ORDER BY day',start),
 pages:await rows(db,'SELECT path,sum(views) views FROM page_daily WHERE day>=? GROUP BY path ORDER BY views DESC LIMIT 10',start),
 countries:await rows(db,'SELECT country,sum(views) views FROM page_daily WHERE day>=? GROUP BY country ORDER BY views DESC LIMIT 10',start),
 sources:await rows(db,'SELECT source,sum(views) views FROM page_daily WHERE day>=? GROUP BY source ORDER BY views DESC',start)};
}
export async function storeWebsiteInquiry(env,body,data){
 if(env.WORKSPACE_ENABLED!=='true'||!env.WORKSPACE_DB)return;
 const t=now(),details=[data.specifications,'Services: '+body.services.join(', '),'Destination: '+data.destination,'Delivery: '+data.delivery,'Target price USD: '+data.targetPrice,data.notes].join('\n');
 const db=env.WORKSPACE_DB;
 await stmt(db,`INSERT OR IGNORE INTO inquiries (id,company,contact,country,email,phone,product,quantity,details,source,locale,status,created_at,updated_at)
 VALUES (?,?,?,?,?,?,?,?,?,?,?,'新询盘',?,?)`,body.requestId,data.company,data.name,data.country,data.email,data.phone,data.product,data.quantity,details,'网站表单',body.locale,t,t).run();
}
export async function trackPage(request,env,response){
 if(env.WORKSPACE_ENABLED!=='true'||!env.WORKSPACE_DB||request.method!=='GET'||response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return;
 const url=new URL(request.url);
 if(url.hostname!=='www.espritstec.com'||!/^\/(ar|en|es|fr|pt|ru|zh)\/(?:[a-zA-Z0-9_-]+\/)*$/.test(url.pathname)||url.pathname.length>200)return;
 const ua=request.headers.get('user-agent')||'';
 if(!ua||/bot|spider|crawler|curl|wget|headless|monitor/i.test(ua))return;
 let source='直接 / 未知';
 try{const host=new URL(request.headers.get('referer')||'').hostname.toLowerCase();if(host==='www.espritstec.com'||host==='espritstec.com')source='站内';else if(/(^|\.)google\.[a-z.]+$|(^|\.)bing\.com$|(^|\.)yandex\.[a-z.]+$/.test(host))source='搜索';else if(/(^|\.)(linkedin\.com|facebook\.com|instagram\.com|tiktok\.com|youtube\.com|x\.com)$/.test(host))source='社交媒体';else source='其他引荐';}catch{}
 const utm=(url.searchParams.get('utm_source')||'').toLowerCase();
 if(/^(google|bing|linkedin|facebook|instagram|tiktok|youtube|newsletter|email|whatsapp)$/.test(utm))source='UTM: '+utm;
 const country=/^[A-Z]{2}$/.test(request.cf?.country||'')?request.cf.country:'未知';
 await stmt(env.WORKSPACE_DB,'INSERT INTO page_daily (day,path,country,source,views) VALUES (?,?,?,?,1) ON CONFLICT(day,path,country,source) DO UPDATE SET views=views+1',day(),url.pathname,country,source).run();
}
