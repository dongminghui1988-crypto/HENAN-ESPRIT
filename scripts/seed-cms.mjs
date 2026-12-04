// Deterministic one-time migration of the existing website. Never overwrite edited D1 rows.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {locales} from '../src/cms-content.js';
const root=new URL('../',import.meta.url),read=path=>readFile(new URL(path,root),'utf8');
const decode=s=>s.replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([a-f0-9]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const plain=s=>decode(s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/g,'').replace(/<\/p>|<\/h[1-6]>|<\/li>/g,'\n\n').replace(/<[^>]*>/g,'')).trim();
const q=s=>`'${String(s).replace(/'/g,"''")}'`;
let lines=['-- One-time static content import; INSERT OR IGNORE preserves subsequent CMS changes.'];
function insert(kind,locale,slug,d,order=0){
  const now='2026-12-04T00:00:00.000Z';
  lines.push(`INSERT OR IGNORE INTO content(id,kind,locale,slug,draft,published,sort_order,created_at,updated_at,published_at) VALUES(${[`${kind}-${locale}-${slug}`,kind,locale,slug,JSON.stringify(d),JSON.stringify(d)].map(q).join(',')},${order},${q(now)},${q(now)},${q(now)});`);
}
const categories=JSON.parse(await read('assets/product-categories.json'));
for(const locale of locales){
  const home=await read(`${locale}/index.html`);
  insert('page',locale,'home',{title:plain(home.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]||'ESPRITS TEC'),summary:decode(home.match(/<meta name="description" content="([^"]*)"/)?.[1]||''),body:'首页记录用于编辑首页主标题与摘要。产品展示通过产品管理更新，Blog 展示通过文章管理更新。',gallery:[]});
  for(const [kind,dir] of [['post','blog'],['product','products']]){
    let entries;try{entries=await readdir(new URL(`${locale}/${dir}/`,root),{withFileTypes:true});}catch{continue;}
    for(const entry of entries.filter(e=>e.isDirectory())){
      let source;try{source=await read(`${locale}/${dir}/${entry.name}/index.html`);}catch{continue;}
      const main=source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]||'';
      const title=plain(source.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]||entry.name);
      const summary=decode(source.match(/<meta name="description" content="([^"]*)"/)?.[1]||'');
      const gallery=[...main.matchAll(/<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"[^>]*>/g)].map(m=>({src:m[1],alt:decode(m[2])}));
      const bodyHTML=main.replace(/<section class="page-title">[\s\S]*?<\/section>/,'').replace(/<section class="cta">[\s\S]*?<\/section>/,'');
      const body=plain(bodyHTML).replace(/Request a Quote\s*[→↗]?/g,'').trim();
      const index=categories.findIndex(c=>c.id===entry.name);
      const cover=kind==='product'&&index>=0?`/assets/products-v3/cover-${index}-1200.webp`:'';
      insert(kind,locale,entry.name,{title,summary,body,author:kind==='post'?'ESPRITS TEC':'',date:'',cover,alt:title,gallery,badge:index>=0?categories[index].badge||'':'',category:kind==='post'?'China Sourcing Guide':'',tags:'',seoTitle:title,seoDescription:summary,keywords:'',legacyHtml:main},index<0?0:index);
    }
  }
  for(const slug of ['about','services','how-it-works','success-stories']){
    const source=await read(`${locale}/${slug}/index.html`),main=source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]||'';
    insert('page',locale,slug,{title:plain(source.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]||slug),summary:'',body:plain(main),gallery:[],legacyHtml:main});
  }
  for(const [index,c]of categories.entries())insert('category',locale,c.id,{title:c[locale]||c.en,summary:'',body:'',gallery:[]},index);
  insert('settings',locale,'contact',{title:'公开联系方式',email:'info@espritstec.com',whatsapp:'8615139173393',summary:'',body:'',gallery:[]});
}
await writeFile(new URL('migrations/0002_content.sql',root),lines.join('\n')+'\n');
console.log(`Prepared ${lines.length-1} existing records without invented content.`);
