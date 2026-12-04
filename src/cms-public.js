import {esc,imagePath,renderBody,labels,contentURL} from './cms-content.js';
import {authorize} from './cms-auth.js';
const canonical='https://www.espritstec.com';
const html=(body,status=200,privatePage=false)=>new Response(body,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':privatePage?'no-store':'no-cache','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",...(privatePage?{'X-Robots-Tag':'noindex, nofollow'}:{})}});
export async function layout(env,locale,main,title,description='',meta='',privatePage=false) {
  const res=await env.ASSETS.fetch(new Request(`${canonical}/${locale}/`));
  if(!res.ok)return html('Page template unavailable',503,true);
  let source=await res.text();
  source=source.replace(/<title>[\s\S]*?<\/title>/,`<title>${esc(title)} | ESPRITS TEC</title>`)
    .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${esc(description)}">`)
    .replace(/<link rel="(?:canonical|alternate)"[^>]*>|<meta property="og:[^"]+"[^>]*>/g,'')
    .replace('</head>',`${meta}<link rel="alternate" type="application/rss+xml" href="/${locale}/rss.xml" title="ESPRITS TEC Blog"></head>`)
    .replace(/<main\b[^>]*>[\s\S]*?<\/main>/,`<main id="main">${main}</main>`);
  return html(source,200,privatePage);
}
async function rows(db,kind,locale){return (await db.prepare('SELECT * FROM content WHERE kind=? AND locale=? AND deleted_at IS NULL AND published IS NOT NULL ORDER BY sort_order,published_at DESC LIMIT 500').bind(kind,locale).all()).results;}
const pageMain=(data,locale,kind,slug)=>data.legacyHtml || `<section class="page-title"><div class="eyebrow">ESPRITS TEC</div><h1>${esc(data.title)}</h1><p>${esc(data.summary)}</p></section><article class="section prose">${data.cover?`<img src="${esc(imagePath(data.cover))}" alt="${esc(data.alt||data.title)}" style="max-width:100%;max-height:600px;object-fit:contain" decoding="async">`:''}${kind==='post'?`<p>${esc(data.author)} <time>${esc(data.date)}</time> · ${esc(data.category)} · ${esc(data.tags)}</p>`:''}${data.badge?`<p class="oem-badge">${esc(data.badge)}</p>`:''}${renderBody(data.body)}<div class="product-gallery">${(data.gallery||[]).map(i=>`<figure><img src="${esc(imagePath(i.src))}" alt="${esc(i.alt)}" loading="lazy" decoding="async" style="max-width:100%"><figcaption>${esc(i.alt)}</figcaption></figure>`).join('')}</div><a class="button" href="/${locale}/quote/?category=${encodeURIComponent(kind==='product'?slug:'custom-sourcing-services')}">${labels[locale][1]}</a></article>`;
export async function preview(request,env) {
  const auth=await authorize(request,env);if(auth instanceof Response)return auth;
  if(!env.CMS_DB)return html('Database unavailable',503,true);
  const row=await env.CMS_DB.prepare('SELECT * FROM content WHERE id=?').bind(new URL(request.url).searchParams.get('id')||'').first();
  if(!row)return html('Not found',404,true);
  const d=JSON.parse(row.draft);
  return layout(env,row.locale,`<p style="padding:20px;background:#fff0c1">草稿预览 · 尚未发布</p>${pageMain(d,row.locale,row.kind,row.slug)}`,d.title,d.seoDescription||d.summary,'<meta name="robots" content="noindex,nofollow">',true);
}
export async function publicCMS(request,env) {
  const url=new URL(request.url),path=url.pathname, db=env.CMS_DB;
  if(path.startsWith('/media/')) {
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
    if(!/^\/media\/[a-f0-9-]+\.(webp|jpg|png)$/.test(path)||!env.CMS_IMAGES)return new Response('Not found',{status:404});
    const object=await env.CMS_IMAGES.get(path.slice(7));if(!object)return new Response('Not found',{status:404});
    return new Response(request.method==='HEAD'?null:object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
  }
  if(!db)return null;
  if(!['GET','HEAD'].includes(request.method))return null;
  if(path==='/sitemap.xml') {
    const source=await (await env.ASSETS.fetch(new Request(`${canonical}/sitemap.xml`))).text();
    const all=(await db.prepare("SELECT kind,locale,slug,published,deleted_at,updated_at FROM content WHERE kind IN ('post','product','page') LIMIT 5000").all()).results;
    let base=source;for(const row of all){const href=`${canonical}${contentURL(row.kind,row.locale,row.slug)}`;base=base.replace(new RegExp(`<url>\\s*<loc>${href.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}<\\/loc>[\\s\\S]*?<\\/url>`,'g'),'');}
    const extra=all.filter(r=>r.published&&!r.deleted_at).map(r=>`<url><loc>${canonical}${contentURL(r.kind,r.locale,r.slug)}</loc><lastmod>${r.updated_at.slice(0,10)}</lastmod></url>`).join('');
    return new Response(base.replace('</urlset>',`${extra}</urlset>`),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-cache'}});
  }
  const rss=path.match(/^\/(en|es|ru|ar|fr|pt|zh)\/rss.xml$/);
  if(rss){const items=await rows(db,'post',rss[1]);return new Response(`<?xml version="1.0"?><rss version="2.0"><channel><title>ESPRITS TEC Blog</title><link>${canonical}/${rss[1]}/blog/</link><description>Sourcing insights</description>${items.map(r=>{const d=JSON.parse(r.published),href=`${canonical}${contentURL(r.kind,r.locale,r.slug)}`;return `<item><title>${esc(d.title)}</title><link>${href}</link><guid>${href}</guid><description>${esc(d.summary)}</description><pubDate>${new Date(r.published_at).toUTCString()}</pubDate></item>`;}).join('')}</channel></rss>`,{headers:{'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'no-cache'}});}
  const detail=path.match(/^\/(en|es|ru|ar|fr|pt|zh)\/(blog|products)\/([a-z0-9-]+)\/?$/);
  if(detail){
    const [,locale,type,slug]=detail,kind=type==='blog'?'post':'product';
    const row=await db.prepare('SELECT * FROM content WHERE kind=? AND locale=? AND slug=?').bind(kind,locale,slug).first();
    if(!row)return null;
    if(!row.published||row.deleted_at)return html('Not found',404);
    if(!path.endsWith('/'))return Response.redirect(`${canonical}${path}/${url.search}`,301);
    const d=JSON.parse(row.published),href=`${canonical}${contentURL(kind,locale,slug)}`;
    const alternates=(await db.prepare('SELECT locale FROM content WHERE kind=? AND slug=? AND published IS NOT NULL AND deleted_at IS NULL').bind(kind,slug).all()).results;
    let meta=`<link rel="canonical" href="${href}"><meta property="og:title" content="${esc(d.seoTitle||d.title)}"><meta property="og:description" content="${esc(d.seoDescription||d.summary)}"><meta property="og:url" content="${href}"><meta property="og:type" content="${kind==='post'?'article':'website'}">${d.cover?`<meta property="og:image" content="${canonical}${esc(d.cover)}">`:''}${alternates.map(r=>`<link rel="alternate" hreflang="${r.locale}" href="${canonical}${contentURL(kind,r.locale,slug)}">`).join('')}`;
    let main=pageMain(d,locale,kind,slug);
    if(kind==='post'){
      const related=(await rows(db,'post',locale)).filter(r=>r.id!==row.id&&JSON.parse(r.published).category===d.category).slice(0,3);
      main+=`<section class="section"><h2>${labels[locale][2]}</h2>${related.map(r=>`<p><a href="${contentURL('post',locale,r.slug)}">${esc(JSON.parse(r.published).title)}</a></p>`).join('')}<a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(href)}" rel="noopener noreferrer" target="_blank">LinkedIn</a> · <a href="https://wa.me/?text=${encodeURIComponent(href)}" rel="noopener noreferrer" target="_blank">WhatsApp</a></section>`;
    }
    return layout(env,locale,main,d.seoTitle||d.title,d.seoDescription||d.summary,meta);
  }
  // HTMLRewriter preserves all other existing content and replaces only CMS-owned regions.
  const match=path.match(/^\/(en|es|ru|ar|fr|pt|zh)\/(?:blog\/|portfolio\/)?$/);
  if(match){
    const locale=match[1],isBlog=path.endsWith('/blog/'),isCatalog=path.endsWith('/portfolio/');
    const {card}=await import('./cms-content.js');
    const items=await rows(db,isBlog?'post':'product',locale);
    const source=await env.ASSETS.fetch(request);if(!source.ok)return source;
    const render=items.map(r=>card(r,locale)).join('');
    const rewriter=new HTMLRewriter();
    if(!isBlog&&!isCatalog){
      const home=await db.prepare("SELECT published FROM content WHERE kind='page' AND slug='home' AND locale=? AND published IS NOT NULL AND deleted_at IS NULL").bind(locale).first();
      if(home){const d=JSON.parse(home.published);rewriter.on('main h1',{element(e){e.setInnerContent(esc(d.title),{html:true});}}).on('main .hero p',{element(e){e.setInnerContent(esc(d.summary),{html:true});}});}
    }
    if(isBlog)rewriter.on('main',{element(e){e.setInnerContent(`<section class="section"><h1>${labels[locale][2]}</h1><div class="product-grid">${render}</div></section>`,{html:true});}});
    else rewriter.on('#products',{element(e){e.setInnerContent(`<h2>${labels[locale][3]}</h2><div class="product-grid">${render}</div>`,{html:true});}});
    if(!isBlog&&!isCatalog){
      const posts=await rows(db,'post',locale);
      rewriter.on('section',{element(e){if(e.getAttribute('data-cms-blog')==='true')e.setInnerContent(`<h2>${labels[locale][2]}</h2><div class="product-grid">${posts.slice(0,8).map(r=>card(r,locale)).join('')}</div>`,{html:true});}});
    }
    const result=rewriter.transform(source);const headers=new Headers(result.headers);headers.set('Cache-Control','no-cache');return new Response(result.body,{status:result.status,headers});
  }
  const page=path.match(/^\/(en|es|ru|ar|fr|pt|zh)\/([a-z0-9-]+)\/$/);
  if(page){const row=await db.prepare("SELECT * FROM content WHERE kind='page' AND locale=? AND slug=?").bind(page[1],page[2]).first();if(row){if(!row.published||row.deleted_at)return html('Not found',404);const d=JSON.parse(row.published);return layout(env,page[1],pageMain(d,page[1],'page',row.slug),d.seoTitle||d.title,d.seoDescription||d.summary,`<link rel="canonical" href="${canonical}${path}">`);}}
  return null;
}
export async function applySettings(request,env,result){
  const locale=new URL(request.url).pathname.split('/')[1];
  if(!env.CMS_DB||!labels[locale]||!result.headers.get('Content-Type')?.includes('text/html'))return result;
  const row=await env.CMS_DB.prepare("SELECT published FROM content WHERE kind='settings' AND slug='contact' AND locale=? AND published IS NOT NULL AND deleted_at IS NULL").bind(locale).first();
  if(!row)return result;const d=JSON.parse(row.published);
  return new HTMLRewriter().on('a',{element(e){const href=e.getAttribute('href');if(d.email&&href==='mailto:info@espritstec.com'){e.setAttribute('href',`mailto:${d.email}`);e.setInnerContent(esc(d.email),{html:true});}if(d.whatsapp&&href==='https://wa.me/8615139173393')e.setAttribute('href',`https://wa.me/${d.whatsapp}`);}}).transform(result);
}
