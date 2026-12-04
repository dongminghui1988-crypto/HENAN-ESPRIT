import {authorize} from './cms-auth.js';
import {validateContent,kinds,locales} from './cms-content.js';
export const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'}});
export async function bounded(request,max) {
  if(Number(request.headers.get('Content-Length'))>max) throw new Error('上传内容超过大小限制');
  const reader=request.body?.getReader(); if(!reader) throw new Error('请求内容为空');
  const chunks=[]; let bytes=0;
  while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>max){await reader.cancel();throw new Error('上传内容超过大小限制');}chunks.push(value);}
  const data=new Uint8Array(bytes); let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}return data;
}
const bodyOf=async request=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(request,100000)));
const audit=(db,email,action,target)=>db.prepare('INSERT INTO audit(actor,action,target,created_at) VALUES(?,?,?,?)').bind(email,action,target,new Date().toISOString());
export async function adminAPI(request,env) {
  const identity=await authorize(request,env); if(identity instanceof Response)return identity;
  const url=new URL(request.url), path=url.pathname.slice('/api/admin'.length), db=env.CMS_DB;
  if(path==='/session'&&request.method==='GET')return json({ok:true,email:identity.email,database:!!db,images:!!env.CMS_IMAGES});
  if(!db)return json({ok:false,code:'database_not_configured'},503);
  try {
    if(path==='/content'&&request.method==='GET') {
      const kind=url.searchParams.get('kind')||'post',locale=url.searchParams.get('locale')||'en';
      if(!kinds.includes(kind)||!locales.includes(locale))return json({ok:false,code:'invalid_filter'},400);
      const page=Math.max(0,Math.min(10000,Number(url.searchParams.get('page'))||0));
      const {results}=await db.prepare('SELECT * FROM content WHERE kind=? AND locale=? ORDER BY sort_order,updated_at DESC LIMIT 50 OFFSET ?').bind(kind,locale,page*50).all();
      return json({ok:true,items:results,page});
    }
    if(path==='/content'&&request.method==='POST') {
      const b=await bodyOf(request);
      if(!kinds.includes(b.kind)||!locales.includes(b.locale)||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(b.slug||'')||b.slug.length>100)return json({ok:false,message:'类型、语言或 URL 格式错误'},400);
      const value=validateContent(b.data),id=crypto.randomUUID(),now=new Date().toISOString();
      await db.batch([db.prepare('INSERT INTO content(id,kind,locale,slug,draft,sort_order,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,b.kind,b.locale,b.slug,JSON.stringify(value),Math.min(9999,Math.max(0,Number(b.sort_order)||0)),now,now),audit(db,identity.email,'create',id)]);
      return json({ok:true,id,version:1},201);
    }
    const match=path.match(/^\/content\/([a-zA-Z0-9_-]+)(?:\/(publish|unpublish|trash|restore))?$/);
    if(match&&['PUT','POST'].includes(request.method)) {
      const row=await db.prepare('SELECT * FROM content WHERE id=?').bind(match[1]).first();if(!row)return json({ok:false,code:'not_found'},404);
      const b=await bodyOf(request);if(b.version!==row.version)return json({ok:false,message:'内容已在其他窗口更新，请重新加载后编辑'},409);
      const action=match[2]||'save',now=new Date().toISOString();let sql,bindings;
      if(row.deleted_at&&action!=='restore')return json({ok:false,message:'请先从回收站恢复'},409);
      if(action==='save'){sql='draft=?,sort_order=?';bindings=[JSON.stringify(validateContent(b.data)),Math.min(9999,Math.max(0,Number(b.sort_order)||0))];}
      else if(action==='publish'){sql='published=draft,published_at=?';bindings=[now];}
      else if(action==='unpublish'){sql='published=NULL';bindings=[];}
      else if(action==='trash'){sql='deleted_at=?';bindings=[now];}
      else {sql='deleted_at=NULL';bindings=[];}
      const changes=await db.batch([db.prepare(`UPDATE content SET ${sql},version=version+1,updated_at=? WHERE id=? AND version=?`).bind(...bindings,now,row.id,row.version),
        db.prepare('INSERT INTO audit(actor,action,target,created_at) SELECT ?,?,?,? WHERE changes()=1').bind(identity.email,action,row.id,now)]);
      if(!changes[0].meta.changes)return json({ok:false,message:'内容版本冲突，请重新加载'},409);
      return json({ok:true,version:row.version+1});
    }
    if(path==='/media'&&request.method==='GET') {
      const page=Math.max(0,Math.min(10000,Number(url.searchParams.get('page'))||0));
      const {results}=await db.prepare('SELECT * FROM media WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 50 OFFSET ?').bind(page*50).all();return json({ok:true,items:results,page});
    }
    if(path==='/media'&&request.method==='POST') {
      if(!env.CMS_IMAGES)return json({ok:false,code:'images_not_configured'},503);
      const bytes=await bounded(request,5*1024*1024),type=request.headers.get('Content-Type')?.split(';')[0];
      const sig=Array.from(bytes.slice(0,12));
      const valid= type==='image/jpeg'?sig[0]===255&&sig[1]===216&&sig[2]===255:
        type==='image/png'?sig.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':
        type==='image/webp'?new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP':false;
      if(!valid)return json({ok:false,message:'仅支持有效的 WebP、JPEG、PNG 图片，最大 5MB'},400);
      const id=crypto.randomUUID(),key=`${id}.${type==='image/jpeg'?'jpg':type.split('/')[1]}`;
      const name=(decodeURIComponent(request.headers.get('X-Filename')||'image')).slice(0,200),now=new Date().toISOString();
      await env.CMS_IMAGES.put(key,bytes,{httpMetadata:{contentType:type,cacheControl:'public, max-age=31536000, immutable'}});
      try{await db.batch([db.prepare('INSERT INTO media(id,object_key,name,mime,bytes,created_at) VALUES(?,?,?,?,?,?)').bind(id,key,name,type,bytes.length,now),audit(db,identity.email,'upload',id)]);}
      catch(error){await env.CMS_IMAGES.delete(key);throw error;}
      return json({ok:true,id,url:`/media/${key}`},201);
    }
    if(path==='/inquiries'&&request.method==='GET'){
      const page=Math.max(0,Math.min(10000,Number(url.searchParams.get('page'))||0));
      const {results}=await db.prepare('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 30 OFFSET ?').bind(page*30).all();return json({ok:true,items:results,page});
    }
    const inquiry=path.match(/^\/inquiries\/([a-f0-9-]+)$/);
    if(inquiry&&request.method==='PUT'){
      const b=await bodyOf(request);if(!['new','in_progress','closed'].includes(b.status)||typeof b.note!=='string'||b.note.length>5000)return json({ok:false,code:'invalid_status'},400);
      const result=await db.batch([db.prepare('UPDATE inquiries SET status=?,note=?,updated_at=? WHERE id=?').bind(b.status,b.note,new Date().toISOString(),inquiry[1]),audit(db,identity.email,'inquiry_update',inquiry[1])]);return json({ok:!!result[0].meta.changes});
    }
    if(path==='/audit'&&request.method==='GET')return json({ok:true,items:(await db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 100').all()).results});
    return json({ok:false,code:'not_found'},404);
  }catch(error){
    if(/UNIQUE constraint/.test(error.message))return json({ok:false,message:'该语言中已存在相同 URL，请使用其他 URL'},409);
    if(error instanceof SyntaxError || /字段|格式|图片|最多|日期|邮箱|WhatsApp|大小|为空/.test(error.message))return json({ok:false,message:error.message},400);
    console.error('CMS operation failed');return json({ok:false,message:'服务暂时不可用；请重试，未显示成功的操作请重新加载核对'},503);
  }
}
