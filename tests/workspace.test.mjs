import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync,existsSync } from 'node:fs';
import worker from '../src/worker.js';
import { csv,parseCSV,day } from '../src/workspace-data.js';
import { cleanRecord } from '../src/workspace-schema.js';

const sql=readFileSync(new URL('../migrations/0001_workspace.sql',import.meta.url),'utf8');
function database(){
 const raw=new DatabaseSync(':memory:');raw.exec('PRAGMA foreign_keys=ON;'+sql);raw.exec(sql);
 function prep(query){return {bind(...args){return {first:async()=>raw.prepare(query).get(...args),all:async()=>({results:raw.prepare(query).all(...args)}),run:async()=>raw.prepare(query).run(...args),sync:()=>raw.prepare(query).run(...args)}}};}
 return {raw,prepare:prep,batch:async list=>{raw.exec('BEGIN');try{const r=list.map(s=>s.sync());raw.exec('COMMIT');return r;}catch(e){raw.exec('ROLLBACK');throw e;}}};
}
const root='https://www.espritstec.com',issuer='https://esprit-test.cloudflareaccess.com',aud='workspace-test-aud';
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'test-key',alg:'RS256'};
const encode=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url');
async function jwt(extra={}){
 const n=Math.floor(Date.now()/1000),p={iss:issuer,aud:[aud],exp:n+3600,nbf:n-30,email:'owner@example.com',type:'app',...extra};
 const msg=encode({alg:'RS256',kid:'test-key'})+'.'+encode(p);
 return msg+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(msg))).toString('base64url');
}
function fixture(){
 const db=database(),files=new Map(),mail=[];
 const env={WORKSPACE_ENABLED:'true',WORKSPACE_DB:db,ACCESS_AUD:aud,ACCESS_ISSUER:issuer,WORKSPACE_ADMIN_EMAIL:'owner@example.com',
  WORKSPACE_FILES:{put:async(k,b)=>files.set(k,b),get:async k=>files.has(k)?{body:files.get(k)}:null,delete:async k=>files.delete(k)},
  ASSETS:{fetch:async()=>new Response('public page',{headers:{'Content-Type':'text/html'}})},
  QUOTE_LIMIT:{limit:async()=>({success:true})},RESEND_API_KEY:'test-only',MAIL_FROM:'quotes@espritstec.com',INQUIRY_TO:'info@espritstec.com'};
 return {env,db,files,mail};
}
const originalFetch=globalThis.fetch;
async function runWithFetch(f,fn){
 globalThis.fetch=async(url,opts)=>{
   if(url===issuer+'/cdn-cgi/access/certs')return Response.json({keys:[jwk]});
   if(url==='https://api.resend.com/emails'){f.mail.push({message:JSON.parse(opts.body),id:opts.headers['Idempotency-Key']});return Response.json({id:'test'});}
   throw new Error('Unexpected outbound request');
 };
 try{await fn();}finally{globalThis.fetch=originalFetch;}
}
async function req(env,path,method='GET',body,token,headers={}){
 const h=new Headers(headers);if(token)h.set('Cf-Access-Jwt-Assertion',token);
 if(method!=='GET'){if(!h.has('Origin'))h.set('Origin',root);if(!h.has('X-Workspace-Request'))h.set('X-Workspace-Request','1');}
 if(body!==undefined&&!(body instanceof Uint8Array)&&typeof body!=='string'){h.set('Content-Type','application/json');body=JSON.stringify(body);}
 const queued=[];const result=await worker.fetch(new Request(root+path,{method,body,headers:h}),env,{waitUntil:p=>queued.push(p)});await Promise.all(queued);return result;
}
test('fail closed before configuration, valid Access JWT, forged / expired / wrong audience / email / origin rejected',async()=>{
 const f=fixture();await runWithFetch(f,async()=>{
 const token=await jwt();
 assert.equal((await req({},'/workspace/')).status,503);
 assert.equal((await req(f.env,'/workspace/')).status,401);
 assert.equal((await req(f.env,'/workspace/','GET',undefined,token)).status,200);
 for(const claims of [{aud:['other']},{exp:1},{email:'attacker@example.com'},{iss:'https://evil.cloudflareaccess.com'},{nbf:9999999999}]){
  assert.ok((await req(f.env,'/workspace/api/customers','GET',undefined,await jwt(claims))).status>=400);
 }
 const [a,b,c]=token.split('.');assert.equal((await req(f.env,'/workspace/api/customers','GET',undefined,a+'.'+b+'.'+(c[0]==='A'?'B':'A')+c.slice(1))).status,401);
 assert.equal((await req(f.env,'/workspace/api/customers','POST',{company:'X'},token,{Origin:'https://evil.test'})).status,403);
 const r=await req(f.env,'/workspace/api/customers','GET',undefined,token);
 assert.match(r.headers.get('X-Robots-Tag'),/noindex/);assert.match(r.headers.get('Cache-Control'),/no-store/);
 assert.equal((await worker.fetch(new Request('https://other.workers.dev/workspace/',{headers:{'Cf-Access-Jwt-Assertion':token}}),f.env)).status,403);
 }); 
});
test('real SQLite migration, CRM CRUD, inquiry association, followup, task, supplier, CSV, audit and R2',async()=>{
 const f=fixture();await runWithFetch(f,async()=>{
 const token=await jwt(),api=(p,m='GET',b,h)=>req(f.env,'/workspace/api/'+p,m,b,token,h);
 const create=async(t,b)=>{const r=await api(t,'POST',b);assert.equal(r.status,201,await r.clone().text());return (await r.json()).id;};
 const cid=await create('customers',{company:'客户 <script>alert(1)</script>',email:'buyer@example.com'});
 const iid=await create('inquiries',{company:'客户',product:'GWAB',customer_id:cid});
 const fid=await create('followups',{customer_id:cid,inquiry_id:iid,summary:'客户确认参数',next_date:day()});
 assert.equal((await (await api('inquiries/'+iid)).json()).next_date,day());
 const second=await create('inquiries',{company:'待转客户',product:'Dome'});
 const converted=await (await api('inquiries/'+second+'/convert','POST')).json();
 assert.ok(converted.id);assert.equal((await (await api('inquiries/'+second+'/convert','POST')).json()).id,converted.id);
 assert.equal((await (await api('inquiries/'+second)).json()).customer_id,converted.id);
 await api('inquiries/'+second,'DELETE');await api('customers/'+converted.id,'DELETE');
 const tid=await create('tasks',{title:'发送报价',due_date:day(),inquiry_id:iid});
 await create('suppliers',{company:'供应商 A'});
 assert.equal((await api('customers/'+cid,'PUT',{company:'更新公司'})).status,200);
 assert.equal((await (await api('customers?q=更新')).json()).records[0].company,'更新公司');
 assert.equal((await api('customers/'+cid,'DELETE')).status,409);
 assert.equal((await api('customers','POST',{company:''})).status,400);
 assert.equal((await api('tasks','POST',{title:'bad',due_date:'2026-02-30'})).status,400);
 assert.equal((await api('inquiries','POST',{company:'A',product:'X',customer_id:crypto.randomUUID()})).status,400);
 const imp=await api('customers/import','POST','company,email\r\nCSV Co,csv@example.com',{ 'Content-Type':'text/csv'});
 assert.equal((await imp.json()).count,1);assert.equal((await api('customers/export')).status,200);
 const untrusted=await api('customers/import','POST','company,email\nValid,ok@example.com\n,invalid',{ 'Content-Type':'text/csv'});
 assert.equal(untrusted.status,400);assert.equal(f.db.raw.prepare("SELECT count(*) n FROM customers WHERE company='Valid'").get().n,0);
 const file=await api('attachments?name=spec.pdf&inquiry_id='+iid,'POST',new TextEncoder().encode('%PDF-1.4 test'),{'Content-Type':'application/octet-stream'});
 assert.equal(file.status,201,await file.clone().text());const aid=(await file.json()).id;
 const downloaded=await api('attachments/'+aid);assert.equal(await downloaded.text(),'%PDF-1.4 test');assert.match(downloaded.headers.get('Content-Disposition'),/^attachment/);
 assert.equal((await api('attachments?name=bad.pdf','POST',new Uint8Array([0]))).status,415);
 assert.equal((await api('attachments/'+aid,'DELETE')).status,200);assert.equal(f.files.size,0);
 assert.equal((await api('dashboard')).status,200);
 const d=await (await api('dashboard')).json();assert.equal(d.counts.customers,2);assert.equal(d.counts.new_inquiries,1);assert.equal(d.counts.due_tasks,1);
 assert.ok((await (await api('audit')).json()).records.length>=8);
 for(const [t,id] of [['tasks',tid],['followups',fid],['inquiries',iid],['customers',cid]])assert.equal((await api(t+'/'+id,'DELETE')).status,200);
 });
});
test('quote regression all seven languages, no DB required, duplicate submission stays one record, analytics',async()=>{
 const f=fixture();await runWithFetch(f,async()=>{
 const quote={name:'Buyer',company:'Test company',country:'France',email:'buyer@example.com',phone:'+33 1234',product:'brakes',quantity:'2',specifications:'Model',destination:'Paris',delivery:'ASAP',targetPrice:'10',notes:'',consent:true,services:['Product Sourcing'],website:''};
 for(const locale of ['en','zh','fr','es','pt','ru','ar']){
 const body={...quote,locale,requestId:crypto.randomUUID()};
 assert.equal((await req(f.env,'/api/quote','POST',body)).status,200);
 assert.equal((await req(f.env,'/api/quote','POST',body)).status,200);
 }
 assert.equal(f.db.raw.prepare('SELECT count(*) n FROM inquiries').get().n,7);
 assert.equal(f.mail.length,28);assert.match(f.mail[0].id,/-owner$/);assert.match(f.mail[1].id,/-customer$/);
 const off={...f.env,WORKSPACE_ENABLED:undefined,WORKSPACE_DB:undefined};
 assert.equal((await req(off,'/api/quote','POST',{...quote,locale:'en',requestId:crypto.randomUUID()})).status,200);
 assert.equal((await req(f.env,'/api/quote','POST',{...quote,locale:'en',requestId:crypto.randomUUID(),website:'spam'})).status,400);
 for(const lang of ['en','zh','fr','es','pt','ru','ar']){
  assert.equal((await req(f.env,'/'+lang+'/','GET',undefined,undefined,{'User-Agent':'Mozilla/5.0',Referer:'https://www.google.com/'})).status,200);
  assert.ok(existsSync(new URL('../dist/'+lang+'/index.html',import.meta.url)));
 }
 assert.equal(f.db.raw.prepare('SELECT sum(views) n FROM page_daily').get().n,7);
 assert.equal((await worker.fetch(new Request('https://espritstec.com/'),f.env)).headers.get('Location'),root+'/en/');
 assert.equal((await req(f.env,'/api/unknown')).status,404);
 });
});
test('CSV quoting, formula mitigation and validation',()=>{
 assert.deepEqual(parseCSV('\uFEFFcompany,notes\r\n"Company, Inc","a\nb"'),[['company','notes'],['Company, Inc','a\nb']]);
 assert.match(csv([{x:'=HYPERLINK("evil")'}],['x']),/"'=HYPERLINK/);
 assert.throws(()=>cleanRecord('followups',{summary:'x'}));
 assert.throws(()=>parseCSV('a\n"unterminated'));
});

test('built sitemap only lists existing public language pages and excludes workspace',()=>{
 const xml=readFileSync(new URL('../dist/sitemap.xml',import.meta.url),'utf8');
 const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]));
 assert.ok(urls.length>0);
 assert.equal(urls.length,new Set(urls.map(u=>u.href)).size);
 for(const u of urls){
   assert.equal(u.origin,root);assert.match(u.pathname,/^\/(en|zh|fr|es|pt|ru|ar)\//);
   assert.ok(existsSync(new URL('../dist'+u.pathname+'index.html',import.meta.url)),u.pathname);
 }
 assert.match(readFileSync(new URL('../dist/robots.txt',import.meta.url),'utf8'),/Disallow: \/workspace/);
});
