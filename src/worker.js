import {authorize} from './cms-auth.js';
import {adminAPI} from './cms-api.js';
import {publicCMS,preview,applySettings} from './cms-public.js';
const fields = {
  name: 'Full name',
  company: 'Company',
  country: 'Country',
  email: 'Email',
  phone: 'WhatsApp or phone',
  product: 'Product or model',
  quantity: 'Quantity',
  specifications: 'Technical specifications',
  destination: 'Destination',
  delivery: 'Expected delivery',
  targetPrice: 'Target price (USD)',
  notes: 'Additional requirements',
};
const services = [
  'Product Sourcing', 'Factory Audit', 'Quality Inspection', 'Cost Optimization',
  'Order Management', 'Logistics and Export Support', 'Long-Term Purchasing Agent',
];
const confirmations = {
  en: ['Quote request received', 'Thank you for contacting ESPRITS TEC. We received your quote request and will get back to you.'],
  es: ['Solicitud de presupuesto recibida', 'Gracias por contactar con ESPRITS TEC. Hemos recibido su solicitud y nos pondremos en contacto con usted.'],
  ru: ['Запрос на расчёт получен', 'Спасибо за обращение в ESPRITS TEC. Мы получили ваш запрос и свяжемся с вами.'],
  ar: ['تم استلام طلب عرض السعر', 'شكرًا لتواصلك مع ESPRITS TEC. تلقينا طلب عرض السعر وسنتواصل معك.'],
  fr: ['Demande de devis reçue', 'Merci d’avoir contacté ESPRITS TEC. Nous avons reçu votre demande et vous répondrons.'],
  pt: ['Pedido de orçamento recebido', 'Obrigado por contactar a ESPRITS TEC. Recebemos o seu pedido e entraremos em contacto.'],
  zh: ['已收到报价请求', '感谢您联系 ESPRITS TEC。我们已收到您的报价请求，并会与您联系。'],
};
const emailPattern = /^(?!\.)(?![^@]*\.\.)[a-z0-9.!#$%&'*+/=?^_`{|}~-]+(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const validEmail = value => value.length <= 254 && value.indexOf('@') <= 64 && emailPattern.test(value);
const maxBodyBytes = 32 * 1024;

function response(status, code, headers) {
  return Response.json({ ok: status < 400, code }, {
    status, headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return response(400, 'invalid_json');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let content = '';
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        await reader.cancel();
        return response(413, 'payload_too_large');
      }
      content += decoder.decode(value, { stream: true });
    }
    return JSON.parse(content + decoder.decode());
  } catch {
    return response(400, 'invalid_json');
  } finally {
    reader.releaseLock();
  }
}

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      body.consent !== true || typeof body.locale !== 'string' || !Object.hasOwn(confirmations, body.locale) ||
      typeof body.requestId !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.requestId) ||
      !Array.isArray(body.services) || !body.services.length ||
      body.services.length > services.length ||
      new Set(body.services).size !== body.services.length ||
      !body.services.every(service => services.includes(service))) return null;

  const clean = {};
  for (const key of Object.keys(fields)) {
    const optional = key === 'targetPrice' || key === 'notes';
    const multiline = key === 'specifications' || key === 'notes';
    const value = optional ? body[key] ?? '' : body[key];
    if (typeof value !== 'string' || value.length > (multiline ? 2500 : 300)) return null;
    const normalized = value.trim().replace(/\r\n?/g, '\n');
    const inline = normalized.replace(/[\t\n]/g, '');
    if ((!optional && !normalized) || /[\u0000-\u001f\u007f-\u009f]/.test(inline) ||
        (!multiline && normalized !== inline)) return null;
    clean[key] = normalized;
  }
  if (!validEmail(clean.email) ||
      (clean.targetPrice && (!Number.isFinite(Number(clean.targetPrice)) ||
        !/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})(?:e[+-]?\d+)?$/i.test(clean.targetPrice) ||
        Math.abs(Number(clean.targetPrice) * 100 - Math.round(Number(clean.targetPrice) * 100)) > 1e-7))) return null;
  return clean;
}

async function sendEmail(env, message, key) {
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({ from: env.MAIL_FROM, ...message }),
    signal: AbortSignal.timeout(8000),
  });
  await result.body?.cancel();
  return result.ok;
}

async function quote(request, env) {
  if (request.method !== 'POST') return response(405, 'method_not_allowed', { Allow: 'POST' });
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return response(403, 'invalid_origin');
  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return response(415, 'unsupported_media_type');
  }
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip && !(await env.QUOTE_LIMIT.limit({ key: `ip:${ip}` })).success) {
    return response(429, 'rate_limited', { 'Retry-After': '60' });
  }
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const data = validate(body);
  if (!data || (body.website !== undefined && body.website !== '')) return response(400, 'invalid_submission');
  if (!env.RESEND_API_KEY || !validEmail(env.INQUIRY_TO ?? '') ||
      !validEmail(env.MAIL_FROM ?? '') || !env.MAIL_FROM.toLowerCase().endsWith('@espritstec.com')) {
    return response(503, 'quote_unavailable');
  }
  if (!(await env.QUOTE_LIMIT.limit({ key: `recipient:${data.email.toLowerCase()}` })).success) {
    return response(429, 'rate_limited', { 'Retry-After': '60' });
  }

  const details = Object.entries(fields).filter(([key]) => data[key])
    .map(([key, label]) => `${label}: ${data[key]}`);
  const text = [...details, `Services: ${body.services.join(', ')}`, `Language: ${body.locale}`].join('\n\n');
  const key = `quote-${body.requestId}`;
  if(env.CMS_DB){
    const payload=JSON.stringify({...data,services:body.services,locale:body.locale});
    const old=await env.CMS_DB.prepare('SELECT payload,delivery FROM inquiries WHERE id=?').bind(body.requestId).first();
    if(old&&old.payload!==payload)return response(409,'request_conflict');
    if(old?.delivery==='sent')return response(200,'submitted');
    const now=new Date().toISOString();
    await env.CMS_DB.prepare('INSERT INTO inquiries(id,payload,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(body.requestId,payload,now,now).run();
  }
  const notified = await sendEmail(env, {
    to: [env.INQUIRY_TO], reply_to: data.email, subject: 'ESPRITS TEC — Quote request', text,
  }, `${key}-owner`);
  if (!notified) {
    if(env.CMS_DB)await env.CMS_DB.prepare("UPDATE inquiries SET delivery='owner_failed',updated_at=? WHERE id=?").bind(new Date().toISOString(),body.requestId).run();
    return response(502, 'delivery_failed');
  }

  const [subject, confirmation] = confirmations[body.locale];
  const confirmed = await sendEmail(env, {
    to: [data.email], reply_to: env.INQUIRY_TO, subject: `ESPRITS TEC — ${subject}`, text: confirmation,
  }, `${key}-customer`);
  if(env.CMS_DB)await env.CMS_DB.prepare('UPDATE inquiries SET delivery=?,updated_at=? WHERE id=?').bind(confirmed?'sent':'confirmation_failed',new Date().toISOString(),body.requestId).run();
  return confirmed ? response(200, 'submitted') : response(502, 'delivery_failed');
}

export default {
  async fetch(request, env) {
    const originalPath = new URL(request.url).pathname;
    let path=originalPath;
    try{for(let i=0;i<3;i++){const decoded=decodeURIComponent(path).replace(/\\/g,'/').replace(/\/+/g,'/');if(decoded===path)break;path=decoded;}}
    catch{return response(400,'invalid_path');}
    try {
      if(path==='/admin'||path.startsWith('/admin/')||path==='/api/admin'||path.startsWith('/api/admin/')){
        if(path!==originalPath)return response(403,'noncanonical_admin_path');
        if(path.startsWith('/api/admin'))return adminAPI(request,env);
        const identity=await authorize(request,env);if(identity instanceof Response)return identity;
        if(path==='/admin/preview')return preview(request,env);
        if(path==='/admin')return Response.redirect('https://www.espritstec.com/admin/',301);
        const asset=await env.ASSETS.fetch(request),headers=new Headers(asset.headers);
        headers.set('Cache-Control','no-store');headers.set('X-Robots-Tag','noindex, nofollow');
        headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
        return new Response(asset.body,{status:asset.status,headers});
      }
      if(path==='/api/quote')return await quote(request,env);
      if(path==='/api/catalog'&&request.method==='GET'){
        const locale=new URL(request.url).searchParams.get('locale')||'en';
        if(!/^(en|es|ru|ar|fr|pt|zh)$/.test(locale))return response(400,'invalid_locale');
        if(!env.CMS_DB)return Response.json({items:[],active:false});
        const {results}=await env.CMS_DB.prepare("SELECT slug,published FROM content WHERE kind='product' AND locale=? AND published IS NOT NULL AND deleted_at IS NULL ORDER BY sort_order LIMIT 500").bind(locale).all();
        return Response.json({active:true,items:results.map(r=>({id:r.slug,title:JSON.parse(r.published).title}))},{headers:{'Cache-Control':'no-cache'}});
      }
      if(path.startsWith('/api/'))return response(404,'not_found');
      const result=await publicCMS(request,env)||await env.ASSETS.fetch(request);
      return await applySettings(request,env,result);
    } catch {
      return response(503,path==='/api/quote'?'quote_unavailable':'service_unavailable');
    }
  },
};
