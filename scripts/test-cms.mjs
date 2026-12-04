import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {generateKeyPairSync,sign} from 'node:crypto';
import assert from 'node:assert/strict';
let require=createRequire(new URL('../package.json',import.meta.url));
try{require.resolve('miniflare');}catch{require=createRequire(new URL('../../HENAN-ESPRIT/package.json',import.meta.url));}
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=new URL('../',import.meta.url),issuer='https://cms-test.cloudflareaccess.com';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'test-key',alg:'RS256',use:'sig'};
const token=(changes={},wrongSignature=false)=>{
 const header=Buffer.from(JSON.stringify({alg:'RS256',kid:'test-key'})).toString('base64url');
 const payload=Buffer.from(JSON.stringify({iss:issuer,aud:['test-aud'],email:'info@espritstec.com',type:'app',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,...changes})).toString('base64url');
 const signature=sign('RSA-SHA256',Buffer.from(`${header}.${payload}`),privateKey).toString('base64url');return `${header}.${payload}.${wrongSignature?'bad':signature}`;
};
const bundle=await build({entryPoints:[new URL('src/worker.js',root).pathname.slice(1)],bundle:true,format:'esm',write:false,target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{
 name:'cms',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-12-03',
 bindings:{ACCESS_ISSUER:issuer,ACCESS_AUD:'test-aud',ADMIN_EMAIL:'info@espritstec.com',RESEND_API_KEY:'test-only',INQUIRY_TO:'info@espritstec.com',MAIL_FROM:'quotes@espritstec.com'},
 d1Databases:['CMS_DB'],r2Buckets:['CMS_IMAGES'],ratelimits:{QUOTE_LIMIT:{namespace_id:'999',simple:{limit:500,period:60}}},
 assets:{directory:new URL('dist',root).pathname.slice(1),binding:'ASSETS',run_worker_first:true,routerConfig:{has_user_worker:true},assetConfig:{html_handling:'auto-trailing-slash',not_found_handling:'404-page'}},
 outboundService:'mock'
},{name:'mock',modules:true,script:`export default {async fetch(request){const url=new URL(request.url);if(url.pathname==='/cdn-cgi/access/certs')return Response.json({keys:[${JSON.stringify(jwk)}]});if(url.hostname==='api.resend.com'){const body=await request.json();return body.text.includes('FAIL_TEST')?new Response('mail unavailable',{status:500}):Response.json({id:'mock-mail'});}return new Response('unexpected outbound',{status:500});}}`} ]}));
const passed=[];
async function check(name,action){await action();passed.push(name);console.log('PASS',name);}
const base='https://www.espritstec.com';
const get=(path,auth=token(),host=base)=>mf.dispatchFetch(host+path,{headers:auth?{'Cf-Access-Jwt-Assertion':auth}:{}});
const mutate=(path,body,method='POST',extra={})=>mf.dispatchFetch(base+path,{method,headers:{'Cf-Access-Jwt-Assertion':token(),'Origin':base,'X-CMS-Request':'1','Content-Type':'application/json',...extra},body:JSON.stringify(body)});
try{
 const db=await mf.getD1Database('CMS_DB');
 for(const file of ['0001_cms.sql','0002_content.sql']){const sql=await readFile(new URL(`migrations/${file}`,root),'utf8');for(const statement of sql.split(/;\s*(?:\r?\n|$)/).filter(s=>s.trim())){try{await db.prepare(statement).run();}catch(e){throw new Error(`Migration ${file}: ${statement.slice(0,100)}: ${e.message}`);}}}
 await check('admin assets blocked without JWT',async()=>{const r=await get('/admin/admin.js',null);assert.equal(r.status,401,await r.text());});
 for(const path of ['/%61dmin/admin.js','/admin%2fadmin.js','//admin/admin.js','/%2561dmin/admin.js'])await check(`encoded route cannot expose admin ${path}`,async()=>assert.equal((await get(path,null)).status,403));
 for(const [name,claims]of [['expired',{exp:1}],['wrong audience',{aud:['other']}],['wrong issuer',{iss:'https://other.cloudflareaccess.com'}],['wrong email',{email:'attacker@example.com'}],['service token',{type:'service'}]])await check(`reject ${name}`,async()=>assert.equal((await get('/api/admin/session',token(claims))).status,403));
 await check('reject invalid signature',async()=>assert.equal((await get('/api/admin/session',token({},true))).status,403));
 for(const host of ['https://website.workers.dev','https://preview.espritstec.com','http://www.espritstec.com'])await check(`reject alias ${host}`,async()=>assert.equal((await get('/api/admin/session',token(),host)).status,403));
 await check('authorized admin session',async()=>assert.equal((await get('/api/admin/session')).status,200));
 await check('same-origin enforced',async()=>assert.equal((await mutate('/api/admin/content',{},'POST',{Origin:'https://evil.example'})).status,403));
 let id,version;
 const data={title:'CMS integration test',body:'Hello <script>alert(1)</script>',summary:'Draft isolation',gallery:[],date:'2026-12-04'};
 await check('create draft',async()=>{const r=await mutate('/api/admin/content',{kind:'post',locale:'en',slug:'cms-integration-test',data});assert.equal(r.status,201);({id,version}=await r.json());});
 await check('draft not public',async()=>assert.equal((await get('/en/blog/cms-integration-test/',null)).status,404));
 await check('draft preview protected',async()=>assert.equal((await get(`/admin/preview?id=${id}`,null)).status,401));
 await check('publish without deployment',async()=>{const r=await mutate(`/api/admin/content/${id}/publish`,{version});assert.equal(r.status,200);version=(await r.json()).version;const page=await get('/en/blog/cms-integration-test/',null);assert.equal(page.status,200);const text=await page.text();assert(text.includes('CMS integration test'));assert(text.includes('&lt;script&gt;'));assert(!text.includes('<script>alert(1)</script>'));});
 await check('editing published article preserves live snapshot',async()=>{const r=await mutate(`/api/admin/content/${id}`,{version,data:{...data,title:'Unpublished new title'}},'PUT');assert.equal(r.status,200);version=(await r.json()).version;const text=await (await get('/en/blog/cms-integration-test/',null)).text();assert(!text.includes('Unpublished new title'));});
 await check('reject stale version',async()=>assert.equal((await mutate(`/api/admin/content/${id}`,{version:1,data},'PUT')).status,409));
 await check('dynamic sitemap and RSS',async()=>{assert((await (await get('/sitemap.xml',null)).text()).includes('/en/blog/cms-integration-test/'));assert((await (await get('/en/rss.xml',null)).text()).includes('CMS integration test'));});
 await check('trash hides published content',async()=>{const r=await mutate(`/api/admin/content/${id}/trash`,{version});version=(await r.json()).version;assert.equal((await get('/en/blog/cms-integration-test/',null)).status,404);assert(!(await (await get('/en/rss.xml',null)).text()).includes('CMS integration test'));});
 await check('restore is reversible',async()=>{assert.equal((await mutate(`/api/admin/content/${id}/restore`,{version})).status,200);assert.equal((await get('/en/blog/cms-integration-test/',null)).status,200);});
 await check('inquiries unreadable without auth',async()=>assert.equal((await get('/api/admin/inquiries',null)).status,401));
 await check('reject SVG uploads',async()=>{const r=await mf.dispatchFetch(base+'/api/admin/media',{method:'POST',headers:{'Cf-Access-Jwt-Assertion':token(),'Origin':base,'X-CMS-Request':'1','Content-Type':'image/svg+xml'},body:'<svg onload="alert(1)"/>'});assert.equal(r.status,400);});
 await check('private R2 image upload and retrieval',async()=>{const bytes=await readFile(new URL('assets/products-v3/cover-0-480.webp',root));const r=await mf.dispatchFetch(base+'/api/admin/media',{method:'POST',headers:{'Cf-Access-Jwt-Assertion':token(),'Origin':base,'X-CMS-Request':'1','Content-Type':'image/webp'},body:bytes});assert.equal(r.status,201);const {url}=await r.json();assert.deepEqual(Buffer.from(await (await get(url,null)).arrayBuffer()),bytes);});
 await check('existing products all locales retain HTTP 200',async()=>{for(const locale of ['en','es','ru','ar']){assert.equal((await get(`/${locale}/products/industrial-brakes/`,null)).status,200);const catalog=await (await get(`/api/catalog?locale=${locale}`,null)).json();assert.equal(catalog.items.length,7);}});
 await check('category and contact imports available',async()=>{assert.equal((await (await get('/api/admin/content?kind=category&locale=ar')).json()).items.length,7);assert.equal((await (await get('/api/admin/content?kind=settings&locale=en')).json()).items.length,1);});
 const inquiryId=crypto.randomUUID();
 const quote={name:'Local test',company:'Test only',country:'Test country',email:'local-test@example.com',phone:'123456789',product:'Test product',quantity:'1',specifications:'Test specification',destination:'Test destination',delivery:'To confirm',services:['Product Sourcing'],locale:'en',consent:true,requestId:inquiryId};
 const submit=body=>mf.dispatchFetch(base+'/api/quote',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});
 await check('quote stored and mocked notifications accepted before success',async()=>{const r=await submit(quote);assert.equal(r.status,200);const row=await db.prepare('SELECT * FROM inquiries WHERE id=?').bind(inquiryId).first();assert.equal(row.delivery,'sent');assert.equal(JSON.parse(row.payload).email,quote.email);});
 await check('quote replay does not create duplicate inquiry',async()=>{assert.equal((await submit(quote)).status,200);assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM inquiries WHERE id=?').bind(inquiryId).first()).n,1);});
 await check('quote request id cannot overwrite another payload',async()=>assert.equal((await submit({...quote,product:'different'})).status,409));
 await check('failed email does not display success',async()=>{const r=await submit({...quote,requestId:crypto.randomUUID(),product:'FAIL_TEST'});assert.equal(r.status,502);assert.equal((await r.json()).ok,false);});
 await check('admin html has noindex and no-store',async()=>{const r=await get('/admin/');assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert(r.headers.get('x-robots-tag').includes('noindex'));});
 await mkdir(new URL('test-results/',root),{recursive:true});await writeFile(new URL('test-results/cms.json',root),JSON.stringify({environment:'local Miniflare; test-only RSA identity and mocked Resend, not production acceptance',passed,at:new Date().toISOString()},null,2));
 console.log(`${passed.length} checks passed. Production Access, D1, R2 and real email remain to verify.`);
}finally{await mf.dispose();}
