export const locales=['en','es','ru','ar','fr','pt','zh'];
export const kinds=['post','product','category','page','settings'];
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const imagePath=s=>typeof s==='string' && /^\/(?:media\/[a-f0-9-]+\.(?:webp|jpg|png)|assets\/[a-zA-Z0-9_./-]+\.(?:webp|jpg|jpeg|png|svg))$/.test(s) && !s.includes('..') ? s : '';
export function validateContent(body) {
  if(!body || typeof body!=='object' || Array.isArray(body)) throw new Error('内容格式错误');
  const text=(key,max,required=false)=>{
    const value=body[key]??'';
    if(typeof value!=='string'||value.length>max || (required&&!value.trim())) throw new Error(`${key} 字段长度或格式错误`);
    return value.trim();
  };
  const value={title:text('title',200,true),summary:text('summary',2000),author:text('author',120),date:text('date',10),
    category:text('category',160),tags:text('tags',1000),seoTitle:text('seoTitle',200),seoDescription:text('seoDescription',500),keywords:text('keywords',1000),
    cover:text('cover',300),alt:text('alt',500),badge:text('badge',120),body:text('body',60000),email:text('email',254),whatsapp:text('whatsapp',20)};
  if(value.cover&&!imagePath(value.cover)) throw new Error('图片地址必须来自本站媒体库');
  if(value.date&&!/^\d{4}-\d{2}-\d{2}$/.test(value.date)) throw new Error('日期格式错误');
  if(value.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) throw new Error('邮箱格式错误');
  if(value.whatsapp&&!/^\d{6,18}$/.test(value.whatsapp)) throw new Error('WhatsApp 请填写国际号码纯数字');
  if(!Array.isArray(body.gallery??[])||(body.gallery??[]).length>20) throw new Error('最多20张详情图');
  value.gallery=(body.gallery??[]).map(item=>{
    if(!imagePath(item.src)||typeof item.alt!=='string'||item.alt.length>500) throw new Error('详情图格式错误');
    return {src:item.src,alt:item.alt};
  });
  return value;
}
// User content is text with a small, escaped block syntax; never accept raw HTML.
export function renderBody(text='') {
  return text.split(/\n\s*\n/).map(block=>{
    const m=block.match(/^(#{1,3})\s+([\s\S]+)$/);
    if(m) return `<h${m[1].length+1}>${esc(m[2])}</h${m[1].length+1}>`;
    if(block.split('\n').every(l=>l.startsWith('- '))) return `<ul>${block.split('\n').map(l=>`<li>${esc(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${esc(block).replace(/\n/g,'<br>')}</p>`;
  }).join('');
}
export const labels={en:['View Details','Request a Quote','Blog','Products'],es:['Ver detalles','Solicitar presupuesto','Blog','Productos'],ru:['Подробнее','Запросить цену','Блог','Продукция'],ar:['عرض التفاصيل','طلب عرض سعر','المدونة','المنتجات'],fr:['Voir les détails','Demander un devis','Blog','Produits'],pt:['Ver detalhes','Pedir orçamento','Blog','Produtos'],zh:['查看详情','获取报价','博客','产品']};
export const contentURL=(kind,locale,slug)=>`/${locale}/${kind==='post'?'blog':kind==='product'?'products':''}${kind==='page'?'':'/'}${slug}/`.replace(/\/+/g,'/');
export function card(row,locale) {
  const d=JSON.parse(row.published), l=labels[locale];
  return `<article class="product"><a href="${contentURL(row.kind,locale,row.slug)}">${d.cover?`<img class="category-cover" src="${esc(d.cover)}" alt="${esc(d.alt||d.title)}" width="1200" height="900" loading="lazy" decoding="async">`:''}<h3>${esc(d.title)}</h3></a>${d.badge?`<span class="oem-badge">${esc(d.badge)}</span>`:''}<p>${esc(d.summary)}</p><div class="product-actions"><a href="${contentURL(row.kind,locale,row.slug)}">${l[0]}</a><a class="button" href="/${locale}/quote/?category=${encodeURIComponent(row.kind==='product'?row.slug:d.category||'custom-sourcing-services')}">${l[1]}</a></div></article>`;
}
