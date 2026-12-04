let cached;
const denied = (status, code) => Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
function decode(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('encoding');
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
}
export async function authorize(request, env) {
  const url=new URL(request.url);
  // Host protection is independent of Access, including static admin files.
  if(url.origin!=='https://www.espritstec.com') return denied(403,'canonical_host_required');
  const issuer=env.ACCESS_ISSUER, aud=env.ACCESS_AUD;
  if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer||'') || !aud || env.ADMIN_EMAIL!=='info@espritstec.com') return denied(503,'access_not_configured');
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!token || token.length>16384) return denied(401,'authentication_required');
  try {
    const parts=token.split('.'); if(parts.length!==3) throw new Error('token');
    const head=JSON.parse(new TextDecoder().decode(decode(parts[0])));
    const claims=JSON.parse(new TextDecoder().decode(decode(parts[1])));
    const now=Math.floor(Date.now()/1000);
    if(head.alg!=='RS256' || typeof head.kid!=='string' || claims.iss!==issuer || !Array.isArray(claims.aud) || !claims.aud.includes(aud) ||
      !Number.isFinite(claims.exp) || claims.exp<=now || !Number.isFinite(claims.iat) || claims.iat>now+30 ||
      (claims.nbf!==undefined && (!Number.isFinite(claims.nbf)||claims.nbf>now+30)) || claims.email!==env.ADMIN_EMAIL || claims.type!=='app') throw new Error('claims');
    if(!cached || cached.issuer!==issuer || cached.expires<Date.now()) {
      const res=await fetch(`${issuer}/cdn-cgi/access/certs`,{signal:AbortSignal.timeout(5000)});
      if(!res.ok) throw new Error('jwks');
      const body=await res.json(); if(!Array.isArray(body.keys)) throw new Error('keys');
      cached={issuer,keys:body.keys,expires:Date.now()+300000};
    }
    const jwk=cached.keys.find(k=>k.kid===head.kid && k.kty==='RSA');
    if(!jwk) {cached=undefined; throw new Error('key');}
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts.slice(0,2).join('.')))) throw new Error('signature');
    if(!['GET','HEAD'].includes(request.method) && (request.headers.get('Origin')!==url.origin || request.headers.get('X-CMS-Request')!=='1')) return denied(403,'invalid_origin');
    return {email:claims.email};
  } catch { return denied(403,'invalid_access_token'); }
}
