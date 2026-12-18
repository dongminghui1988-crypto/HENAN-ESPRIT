import { privateHeaders,verifyAccess,csrfOK } from './workspace-auth.js';
import { schemas } from './workspace-schema.js';
import { HTTPError,bounded,jsonBody,rows,audit,listRecords,saveRecord,deleteRecord,convertInquiry,importRecords,csv,dashboard } from './workspace-data.js';
import { html,css,client } from './workspace-ui.js';
const reply=(body,status=200,headers={})=>new Response(body,{status,headers:{...privateHeaders,...headers}});
const json=(body,status=200)=>reply(JSON.stringify(body),status,{'Content-Type':'application/json; charset=utf-8'});
const err=(status,message)=>json({error:message},status);
const idPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const formats={pdf:['application/pdf',[37,80,68,70,45]],png:['image/png',[137,80,78,71,13,10,26,10]],jpg:['image/jpeg',[255,216,255]],jpeg:['image/jpeg',[255,216,255]],xlsx:['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',[80,75,3,4]],docx:['application/vnd.openxmlformats-officedocument.wordprocessingml.document',[80,75,3,4]],zip:['application/zip',[80,75,3,4]]};
async function attachment(req,env,actor,parts,url){
 const db=env.WORKSPACE_DB,bucket=env.WORKSPACE_FILES;
 if(!bucket)throw new HTTPError(503,'尚未配置私有 R2');
 if(parts.length===1&&req.method==='GET')return json({records:await rows(db,'SELECT * FROM attachments ORDER BY created_at DESC LIMIT 500')});
 if(parts.length===1&&req.method==='POST'){
   const name=(url.searchParams.get('name')||'').trim(), inquiry=url.searchParams.get('inquiry_id')||null;
   const ext=name.split('.').pop().toLowerCase(),type=Object.hasOwn(formats,ext)?formats[ext]:null;
   if(!type||name.length>200||/[\/\\\x00-\x1f\x7f]/.test(name))throw new HTTPError(400,'不支持的文件名或类型');
   if(inquiry&&(!idPattern.test(inquiry)||!await db.prepare('SELECT id FROM inquiries WHERE id=?').bind(inquiry).first()))throw new HTTPError(400,'询盘不存在');
   const bytes=await bounded(req,10*1024*1024);
   if(!type[1].every((n,i)=>bytes[i]===n))throw new HTTPError(415,'文件内容与扩展名不符');
   const id=crypto.randomUUID(),key='workspace/'+id;
   await bucket.put(key,bytes,{httpMetadata:{contentType:'application/octet-stream'}});
   try{await db.batch([db.prepare('INSERT INTO attachments VALUES (?,?,?,?,?,?)').bind(id,inquiry,name,bytes.length,type[0],new Date().toISOString()),audit(db,actor,'upload','attachments',id)]);}
   catch(e){await bucket.delete(key).catch(()=>{});throw e;}
   return json({id},201);
 }
 if(parts.length===2&&idPattern.test(parts[1])){
   const id=parts[1],record=await db.prepare('SELECT * FROM attachments WHERE id=?').bind(id).first();
   if(!record)throw new HTTPError(404,'附件不存在');
   if(req.method==='GET'){
     const object=await bucket.get('workspace/'+id);
     if(!object)throw new HTTPError(404,'附件文件不存在');
     return reply(object.body,200,{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename=download; filename*=UTF-8''"+encodeURIComponent(record.name).replace(/['()!*]/g,c=>'%'+c.charCodeAt(0).toString(16))});
   }
   if(req.method==='DELETE'){
     await bucket.delete('workspace/'+id);
     await db.batch([db.prepare('DELETE FROM attachments WHERE id=?').bind(id),audit(db,actor,'delete','attachments',id)]);
     return json({ok:true});
   }
 }
 throw new HTTPError(405,'不支持的操作');
}
export async function handleWorkspace(req,env){
 const auth=await verifyAccess(req,env);
 if(auth.status!==200)return err(auth.status,auth.status===503?'工作台尚未启用，请完成 Cloudflare 配置':'请通过 Cloudflare Access 登录授权账号');
 const url=new URL(req.url),path=url.pathname,db=env.WORKSPACE_DB;
 if(!['GET','HEAD'].includes(req.method)&&!csrfOK(req))return err(403,'请求来源无效');
 try{
   if(path==='/workspace'||path==='/workspace/')return req.method==='GET'?reply(html,200,{'Content-Type':'text/html; charset=utf-8'}):err(405,'不支持的操作');
   if(path==='/workspace/app.css'&&req.method==='GET')return reply(css,200,{'Content-Type':'text/css; charset=utf-8'});
   if(path==='/workspace/app.js'&&req.method==='GET')return reply('('+client.toString()+')('+JSON.stringify(schemas)+')',200,{'Content-Type':'text/javascript; charset=utf-8'});
   if(!path.startsWith('/workspace/api/'))return err(404,'页面不存在');
   const parts=path.slice('/workspace/api/'.length).split('/'),[table,id]=parts;
   if(table==='dashboard'&&parts.length===1&&req.method==='GET')return json({...await dashboard(db),email:auth.email,analyticsEnabled:true,filesEnabled:!!env.WORKSPACE_FILES});
   if(table==='audit'&&parts.length===1&&req.method==='GET')return json({records:await rows(db,'SELECT * FROM workspace_audit ORDER BY created_at DESC LIMIT 100')});
   if(table==='attachments')return await attachment(req,env,auth.email,parts,url);
   if(table==='inquiries'&&parts.length===3&&idPattern.test(id)&&parts[2]==='convert'&&req.method==='POST')return json({id:await convertInquiry(db,auth.email,id)});
   if(!Object.hasOwn(schemas,table)||parts.length>2)return err(404,'未知模块');
   const keys=Object.keys(schemas[table].fields);
   if(parts.length===2&&['export','template'].includes(id)&&req.method==='GET'){
     const data=id==='template'?[]:await rows(db,'SELECT * FROM '+table+' ORDER BY created_at LIMIT 10001');
     if(data.length>10000)throw new HTTPError(413,'数据超过 10000 行，请使用 D1 备份');
     return reply(csv(data,id==='template'?keys:['id',...keys,'created_at','updated_at']),200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename='+table+'-'+id+'.csv'});
   }
   if(id==='import'&&req.method==='POST')return json({count:await importRecords(db,auth.email,table,req)},201);
   if(!id&&req.method==='GET')return json(await listRecords(db,table,url));
   if(!id&&req.method==='POST')return json({id:await saveRecord(db,auth.email,table,await jsonBody(req))},201);
   if(id&&idPattern.test(id)){
     if(req.method==='GET'){
       const record=await db.prepare('SELECT * FROM '+table+' WHERE id=?').bind(id).first();
       return record?json(record):err(404,'记录不存在');
     }
     if(req.method==='PUT')return json({id:await saveRecord(db,auth.email,table,await jsonBody(req),id)});
     if(req.method==='DELETE'){await deleteRecord(db,auth.email,table,id);return json({ok:true});}
   }
   return err(405,'不支持的操作');
 }catch(e){
   if(e instanceof HTTPError)return err(e.status,e.message);
   console.error('workspace operation failed',e?.name||'Error');
   return err(503,'服务暂不可用，请确认 D1/R2 配置并重试');
 }
}
