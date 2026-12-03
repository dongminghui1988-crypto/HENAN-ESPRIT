const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const email=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const serviceSet=new Set(['Product Sourcing','Supplier Verification','Factory Audit','Quality Inspection','International Logistics']);
const formEndpoint=/^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/;
const configured=env=>env.INQUIRIES_ENABLED==='true'&&!!env.TURNSTILE_SECRET_KEY&&(env.MAIL_PROVIDER==='formspree'?formEndpoint.test(env.FORMSPREE_ENDPOINT||''):!!env.RESEND_API_KEY&&!!env.MAIL_FROM)&&email.test(env.INQUIRY_TO||'');
export async function inquiry(req,env,net=fetch){
 if(req.method!=='POST')return json({error:'method'},405);
 if(req.headers.get('Origin')!==env.SITE_ORIGIN)return json({error:'origin'},403);
 if(!configured(env))return json({error:'not_configured'},503);
 if(!req.headers.get('Content-Type')?.includes('application/json'))return json({error:'content_type'},415);
 let text='';const reader=req.body?.getReader();if(!reader)return json({error:'body'},400);let size=0;const decoder=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>24000){await reader.cancel();return json({error:'too_large'},413)}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();
 let b;try{b=JSON.parse(text)}catch{return json({error:'json'},400)}
 const required=['name','company','email','country','phone','product','specifications','quantity','requirements'];
 if(!b||required.some(k=>typeof b[k]!=='string'||!b[k].trim()||b[k].length>3000)||!email.test(b.email)||/[\r\n]/.test(b.email)||!b.consent||!Array.isArray(b.services)||!b.services.length||b.services.length>5||b.services.some(s=>!serviceSet.has(s))||typeof b.token!=='string'||b.token.length>2048||!b.token||b.attachments)return json({error:'validation'},400);
 if(b.website)return json({error:'spam'},400);
 try{
 const turn=await net('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:b.token,remoteip:req.headers.get('CF-Connecting-IP')||''}),signal:AbortSignal.timeout(10000)});
 const proof=await turn.json();if(!turn.ok||!proof.success||proof.hostname!==new URL(env.SITE_ORIGIN).hostname||proof.action!=='inquiry')return json({error:'challenge'},403);
 if(env.MAIL_PROVIDER==='formspree'){
 const submitted=await net(env.FORMSPREE_ENDPOINT,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({name:b.name,email:b.email,subject:'ESPRITS TEC — Website inquiry',message:required.map(k=>`${k}: ${b[k].trim()}`).join('\n\n')+'\n\nservices: '+b.services.join(', ')}),signal:AbortSignal.timeout(15000)});const result=await submitted.json();if(!submitted.ok||result.ok!==true)return json({error:'mail_provider'},502);return json({accepted:true,id:crypto.randomUUID()});
 }
 const sent=await net('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:env.MAIL_FROM,to:[env.INQUIRY_TO],reply_to:b.email,subject:'ESPRITS TEC — Website inquiry',text:required.map(k=>`${k}: ${b[k].trim()}`).join('\n\n')+'\n\nservices: '+b.services.join(', ')}),signal:AbortSignal.timeout(15000)});
 const result=await sent.json();if(!sent.ok||typeof result.id!=='string')return json({error:'mail_provider'},502);
 return json({accepted:true,id:result.id});
 }catch{return json({error:'temporarily_unavailable'},502)}
}
const enc=new TextEncoder();
const hex=arr=>Array.from(new Uint8Array(arr),n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
async function sign(value,secret){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,enc.encode(value)));}
function cookie(value,age=600){return `__Host-cms_state=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;}
export async function oauth(req,env,net=fetch){
 if(req.method!=='GET')return json({error:'method'},405);
 if(!env.GITHUB_CLIENT_ID||!env.GITHUB_CLIENT_SECRET||!env.OAUTH_STATE_SECRET)return json({error:'oauth_not_configured'},503);
 const u=new URL(req.url);const origin=env.SITE_ORIGIN;
 if(u.pathname==='/oauth/auth'){
 const state=`${Date.now()}.${random()}`;const signed=state+'.'+await sign(state,env.OAUTH_STATE_SECRET);
 const auth=new URL('https://github.com/login/oauth/authorize');auth.search=new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:origin+'/oauth/callback',scope:'public_repo',state});return new Response(null,{status:302,headers:{Location:auth.href,'Set-Cookie':cookie(signed),'Cache-Control':'no-store'}});
 }
 if(u.pathname!=='/oauth/callback')return json({error:'not_found'},404);
 const saved=req.headers.get('Cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-cms_state='))?.slice(17)||'';
 const [stamp,nonce,signature]=saved.split('.');const state=`${stamp}.${nonce}`;
 if(!stamp||!nonce||u.searchParams.get('state')!==state||Date.now()-Number(stamp)>600000||Date.now()<Number(stamp)||signature!==await sign(state,env.OAUTH_STATE_SECRET)||!u.searchParams.get('code'))return json({error:'oauth_state'},403);
 try{
 const r=await net('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code:u.searchParams.get('code'),redirect_uri:origin+'/oauth/callback'}),signal:AbortSignal.timeout(10000)});const token=await r.json();if(!r.ok||!token.access_token)throw Error();
 const headers={Authorization:`Bearer ${token.access_token}`,Accept:'application/vnd.github+json','User-Agent':'ESPRITS-TEC-CMS'};
 const who=await net('https://api.github.com/user',{headers});const user=await who.json();
 const allowed=(env.CMS_ADMIN_LOGINS||'').toLowerCase().split(',').map(s=>s.trim());if(!who.ok||!allowed.includes(String(user.login).toLowerCase()))return json({error:'not_authorized'},403);
 const repo=await net(`https://api.github.com/repos/${env.GITHUB_REPO}`,{headers});const rights=await repo.json();if(!repo.ok||!rights.permissions?.admin)return json({error:'admin_required'},403);
 const payload=JSON.stringify('authorization:github:success:'+JSON.stringify({token:token.access_token,provider:'github'})).replace(/</g,'\\u003c');
 const html=`<!doctype html><meta charset="utf-8"><title>CMS authentication</title><p>Authentication complete. Return to the CMS.</p><script>const origin=${JSON.stringify(origin)};addEventListener('message',function receive(e){if(e.origin!==origin||e.source!==opener)return;opener.postMessage(${payload},origin);removeEventListener('message',receive);close();});opener?.postMessage('authorizing:github',origin);</script>`;
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':cookie('',0),'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; frame-ancestors 'none'"}});
 }catch{return json({error:'oauth_failed'},502)}
}
export default {async fetch(req,env){const u=new URL(req.url);if(u.hostname==='espritstec.com'){u.hostname='www.espritstec.com';u.protocol='https:';return Response.redirect(u.href,301)}if(u.pathname==='/api/inquiry')return inquiry(req,env);if(u.pathname==='/api/config')return json({sitekey:env.TURNSTILE_SITE_KEY||'',enabled:configured(env)});if(u.pathname.startsWith('/oauth/'))return oauth(req,env);return env.ASSETS.fetch(req);}};
