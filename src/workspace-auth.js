export const privateHeaders = {
 'Cache-Control':'private, no-store, max-age=0',
 'X-Robots-Tag':'noindex, nofollow, noarchive',
 'X-Content-Type-Options':'nosniff',
 'X-Frame-Options':'DENY',
 'Referrer-Policy':'no-referrer',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};
const decoder=new TextDecoder();
const b64 = s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let cache;
export async function verifyAccess(request, env) {
 // Fail closed on alternate worker URLs, absent settings, missing/expired/forged credentials.
 if(env.WORKSPACE_ENABLED!=='true' || !env.WORKSPACE_DB || !env.ACCESS_AUD ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER||'') ||
    !env.WORKSPACE_ADMIN_EMAIL) return {status:503};
 if(new URL(request.url).origin!=='https://www.espritstec.com') return {status:403};
 const raw=request.headers.get('Cf-Access-Jwt-Assertion')||'';
 if(!raw || raw.length>16000) return {status:401};
 try {
   const parts=raw.split('.');
   if(parts.length!==3 || parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p))) return {status:401};
   const h=JSON.parse(decoder.decode(b64(parts[0]))), p=JSON.parse(decoder.decode(b64(parts[1])));
   const now=Math.floor(Date.now()/1000);
   if(h.alg!=='RS256'||typeof h.kid!=='string'||p.iss!==env.ACCESS_ISSUER||
      !Array.isArray(p.aud)||!p.aud.includes(env.ACCESS_AUD)||!Number.isFinite(p.exp)||p.exp<=now||
      (p.nbf!==undefined&&(!Number.isFinite(p.nbf)||p.nbf>now))||
      typeof p.email!=='string'||p.type!=='app') return {status:401};
   if(p.email.toLowerCase()!==env.WORKSPACE_ADMIN_EMAIL.trim().toLowerCase()) return {status:403};
   if(!cache || cache.issuer!==env.ACCESS_ISSUER || cache.until<Date.now() || !cache.keys.some(k=>k.kid===h.kid)) {
     const res=await fetch(env.ACCESS_ISSUER+'/cdn-cgi/access/certs',{signal:AbortSignal.timeout(5000),redirect:'error'});
     if(!res.ok) return {status:503};
     const data=await res.json();
     if(!Array.isArray(data.keys)) return {status:503};
     cache={issuer:env.ACCESS_ISSUER,until:Date.now()+300000,keys:data.keys};
   }
   const jwk=cache.keys.find(k=>k.kid===h.kid&&k.kty==='RSA');
   if(!jwk) return {status:401};
   const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
   const valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(parts[2]),new TextEncoder().encode(parts.slice(0,2).join('.')));
   return valid?{status:200,email:p.email.toLowerCase()}:{status:401};
 } catch {return {status:401};}
}
export function csrfOK(req) {
 return req.headers.get('Origin')===new URL(req.url).origin &&
 req.headers.get('X-Workspace-Request')==='1' &&
 (!req.headers.has('Sec-Fetch-Site')||req.headers.get('Sec-Fetch-Site')==='same-origin');
}
