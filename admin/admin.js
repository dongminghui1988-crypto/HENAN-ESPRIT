const $=s=>document.querySelector(s),form=$('#contentForm');
let kind='post',locale='en',page=0,items=[],current=null,dirty=false,busy=false;
const names={post:'Blog 文章',product:'产品管理',category:'分类管理',page:'页面内容',settings:'网站设置',media:'图片媒体库',inquiries:'客户询盘',audit:'操作记录'};
const note=(s,error=false)=>{$('#notice').textContent=s;$('#notice').className=error?'error':'';};
async function api(path,options={}){
  const res=await fetch(`/api/admin${path}`,{...options,redirect:'error',headers:{'X-CMS-Request':'1',...(options.body instanceof Uint8Array?{}:{'Content-Type':'application/json'}),...options.headers}});
  let data;try{data=await res.json();}catch{throw new Error('登录会话可能已过期，请刷新页面重新登录');}
  if(!res.ok||data.ok===false)throw new Error(data.message||({authentication_required:'请重新登录',invalid_access_token:'登录已失效，请退出后重新登录',access_not_configured:'Access 尚未配置完成',database_not_configured:'数据库尚未绑定',images_not_configured:'图片存储尚未绑定'}[data.code]||'操作失败，请刷新重试'));
  return data;
}
function element(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,action){const b=element('button',text);b.type='button';b.onclick=()=>run(action);return b;}
async function run(action){if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);try{await action();}catch(e){note(e.message,true);}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}}
async function load(){
  const path=['media','inquiries','audit'].includes(kind)?`/${kind}?page=${page}`:`/content?kind=${kind}&locale=${locale}&page=${page}`;
  const data=await api(path);items=data.items;const list=$('#listing');list.replaceChildren();list.className=kind==='media'?'media-grid':'list';
  $('#heading').textContent=names[kind];$('#new').hidden=['media','inquiries','audit'].includes(kind);$('#uploadLabel').hidden=kind!=='media';$('#locale').disabled=['media','inquiries','audit'].includes(kind);
  $('#pageNumber').textContent=`第 ${page+1} 页`;$('#previous').hidden=page===0;$('#next').hidden=items.length<(['inquiries'].includes(kind)?30:50)||kind==='audit';
  if(!items.length)list.append(element('p','暂无内容。可选择语言后点击「新建」。'));
  for(const row of items){
    if(kind==='media'){const box=element('article',null,'media-card'),img=element('img');img.src=`/media/${row.object_key}`;img.alt=row.name;img.loading='lazy';box.append(img,element('p',row.name));const path=element('input');path.value=img.getAttribute('src');path.readOnly=true;path.onclick=()=>path.select();box.append(path,button('复制图片路径',async()=>{await navigator.clipboard.writeText(path.value);note('图片路径已复制');}));list.append(box);continue;}
    if(kind==='inquiries'){const box=element('article',null,'inquiry'),payload=JSON.parse(row.payload);box.append(element('h3',`${payload.name} · ${payload.product}`),element('p',`${row.created_at} · 邮件状态：${row.delivery}`),element('pre',JSON.stringify(payload,null,2)));const status=element('select');for(const [v,label]of [['new','待处理'],['in_progress','处理中'],['closed','已完成']]){const option=element('option',label);option.value=v;option.selected=row.status===v;status.append(option);}const notes=element('textarea');notes.value=row.note;notes.placeholder='内部跟进备注';box.append(status,notes,button('保存跟进',async()=>{await api(`/inquiries/${row.id}`,{method:'PUT',body:JSON.stringify({status:status.value,note:notes.value})});note('询盘跟进已保存');}));list.append(box);continue;}
    if(kind==='audit'){list.append(element('div',`${row.created_at} · ${row.actor} · ${row.action} · ${row.target}`,'row'));continue;}
    const data=JSON.parse(row.draft),box=element('article',null,'row'),left=element('div');left.append(element('h3',data.title),element('span',row.deleted_at?'回收站':row.published?'已发布 · 可编辑草稿':'草稿','pill'),element('p',`/${row.locale}/${row.slug}/ · 版本 ${row.version} · ${row.updated_at.slice(0,16)}`));box.append(left,button('编辑',()=>openEditor(row)));list.append(box);
  }
  note('内容已加载。保存草稿不会改变已发布页面。');
}
function openEditor(row=null){
  delete form.elements.slug.dataset.manual;
  current=row;form.reset();const d=row?JSON.parse(row.draft):{author:'ESPRITS TEC',date:new Date().toISOString().slice(0,10)};
  for(const field of form.elements){if(!field.name)continue;if(field.name==='gallery')field.value=(d.gallery||[]).map(i=>`${i.src} | ${i.alt}`).join('\n');else if(field.name==='slug')field.value=row?.slug||'';else if(field.name==='sort_order')field.value=row?.sort_order||0;else field.value=d[field.name]||'';}
  form.elements.slug.readOnly=!!row;$('#editorState').textContent=row?.deleted_at?'回收站':row?.published?'已发布版本保持可见；下面编辑的是草稿':'草稿';
  $('#publish').hidden=!!row?.deleted_at;$('#trash').hidden=!row||!!row.deleted_at;$('#restore').hidden=!row?.deleted_at;$('#unpublish').hidden=!row?.published||!!row.deleted_at;$('#preview').hidden=!row||['category','settings'].includes(kind);
  dirty=false;bodyPreview();$('#editor').showModal();
  api(`/content?kind=category&locale=${locale}`).then(data=>{const list=$('#categories');list.replaceChildren();for(const item of data.items.filter(r=>!r.deleted_at)){const option=document.createElement('option');option.value=JSON.parse(item.draft).title;list.append(option);}}).catch(()=>{});
}
function bodyPreview(){const host=$('#bodyPreview');host.replaceChildren();for(const p of form.elements.body.value.split(/\n\s*\n/)){const m=p.match(/^(#{1,3})\s+([\s\S]+)$/);host.append(element(m?`h${m[1].length+1}`:'p',m?m[2]:p));}}
function getData(){const data=Object.fromEntries(new FormData(form));delete data.slug;delete data.sort_order;data.gallery=data.gallery.split('\n').filter(s=>s.trim()).map(s=>{const [src,...alt]=s.split('|');return{src:src.trim(),alt:alt.join('|').trim()};});return data;}
async function save(){
  if(!form.reportValidity())throw new Error('请完成必填字段');
  const data=getData();
  if(current){const result=await api(`/content/${current.id}`,{method:'PUT',body:JSON.stringify({version:current.version,data,sort_order:Number(form.elements.sort_order.value)})});current={...current,draft:JSON.stringify(data),version:result.version};}
  else {const result=await api('/content',{method:'POST',body:JSON.stringify({kind,locale,slug:form.elements.slug.value,data,sort_order:Number(form.elements.sort_order.value)})});current={...result,kind,locale,slug:form.elements.slug.value,draft:JSON.stringify(data)};form.elements.slug.readOnly=true;$('#preview').hidden=['category','settings'].includes(kind);$('#trash').hidden=false;}
  dirty=false;note('草稿已保存。点击「正式发布」后，前台将直接读取新内容。');
}
async function action(name){
  if(!current)throw new Error('请先保存草稿');if(dirty)throw new Error('请先保存当前修改');
  if(!confirm({publish:'将已保存草稿正式发布到网站？',unpublish:'撤下此内容？前台将无法访问，草稿保留。',trash:'将内容移入回收站？已发布页面将下线，可随后恢复。',restore:'恢复这条内容？若之前已发布，将恢复显示。'}[name]))return;
  const result=await api(`/content/${current.id}/${name}`,{method:'POST',body:JSON.stringify({version:current.version})});current.version=result.version;$('#editor').close();await load();note('操作成功，前台内容已更新。');
}
form.onsubmit=e=>{e.preventDefault();run(save);};
form.oninput=()=>{dirty=true;bodyPreview();};
form.elements.title.addEventListener('input',()=>{if(!current&&!form.elements.slug.dataset.manual)form.elements.slug.value=form.elements.title.value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100);});
form.elements.slug.oninput=()=>form.elements.slug.dataset.manual='1';
$('#new').onclick=()=>openEditor();$('#refresh').onclick=()=>run(load);$('#previous').onclick=()=>run(async()=>{page=Math.max(0,page-1);await load();});$('#next').onclick=()=>run(async()=>{page++;await load();});
$('#locale').onchange=()=>run(async()=>{locale=$('#locale').value;page=0;await load();});
$('#nav').onclick=e=>{const b=e.target.closest('[data-kind]');if(!b)return;run(async()=>{kind=b.dataset.kind;page=0;document.querySelectorAll('#nav button').forEach(el=>el.classList.toggle('active',el===b));await load();});};
$('#close').onclick=()=>{if(!dirty||confirm('放弃未保存的修改？')){$('#editor').close();dirty=false;}};
$('#editor').addEventListener('cancel',e=>{if(dirty&&!confirm('放弃未保存的修改？'))e.preventDefault();});
for(const name of ['publish','unpublish','trash','restore'])$(`#${name}`).onclick=()=>run(()=>action(name));
$('#preview').onclick=()=>{if(!current||dirty)return note('请先保存草稿后再预览',true);window.open(`/admin/preview?id=${encodeURIComponent(current.id)}`,'_blank','noopener');};
document.querySelectorAll('[data-insert]').forEach(b=>b.onclick=()=>{const input=$('#body'),start=input.selectionStart;input.setRangeText(`\n\n${b.dataset.insert}`,start,input.selectionEnd,'end');input.focus();dirty=true;bodyPreview();});
$('#upload').onchange=()=>run(async()=>{const file=$('#upload').files[0];if(!file)return;if(file.size>5*1024*1024)throw new Error('图片不能超过 5MB');note('正在上传图片…');const data=await api('/media',{method:'POST',headers:{'Content-Type':file.type,'X-Filename':encodeURIComponent(file.name)},body:new Uint8Array(await file.arrayBuffer())});await load();note(`上传成功：${data.url}`);$('#upload').value='';});
$('#pickCover').onclick=()=>run(async()=>{const data=await api('/media');const box=$('#pickerImages');box.replaceChildren();for(const item of data.items){const b=button(item.name,()=>{form.elements.cover.value=`/media/${item.object_key}`;dirty=true;$('#mediaPicker').close();});const img=element('img');img.src=`/media/${item.object_key}`;img.alt=item.name;img.style='width:100%;height:120px;object-fit:contain';b.prepend(img);box.append(b);}$('#mediaPicker').showModal();});
$('#closePicker').onclick=()=>$('#mediaPicker').close();window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
run(async()=>{const session=await api('/session');$('#identity').textContent=session.email;await load();});
