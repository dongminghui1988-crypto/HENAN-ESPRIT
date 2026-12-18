export const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><title>ESPRITS TEC | 个人外贸工作台</title><link rel="stylesheet" href="/workspace/app.css"></head>
<body><aside id="sidebar"><div class="brand"><span class="logo">E</span><div><b>ESPRITS TEC</b><small>外贸工作台 · V1.0</small></div></div><nav id="nav"></nav><div class="sidebottom"><a href="https://www.espritstec.com/en/" target="_blank" rel="noopener noreferrer">访问官网 ↗</a><a href="/cdn-cgi/access/logout">退出登录</a></div></aside><main><header><div><div class="eyebrow">ESPRITS TEC / BUSINESS WORKSPACE</div><h1 id="heading">业务总览</h1></div><div class="account"><span class="dot"></span><span id="identity">验证登录中</span><button id="refresh" title="刷新">刷新</button></div></header><div id="notice" role="status" hidden></div><section id="content" aria-live="polite"></section></main>
<dialog id="dialog"><form id="edit"><div class="dialoghead"><h2 id="dialogTitle"></h2><button id="close" type="button" aria-label="关闭">×</button></div><div id="fields" class="fields"></div><div id="formError" role="alert"></div><div class="dialogfoot"><button type="button" id="cancel">取消</button><button type="submit" class="primary" id="save">保存</button></div></form></dialog><script src="/workspace/app.js" defer></script></body></html>`;
export const css=`*{box-sizing:border-box}body{margin:0;background:#f4f7fa;color:#17283b;font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif}a{color:#156a83;text-decoration:none}button,input,textarea,select{font:inherit}button,a,input,textarea,select{outline-offset:3px}button{cursor:pointer;background:#fff;color:#274257;border:1px solid #d9e1e9;border-radius:7px;padding:9px 14px;font-weight:600}button:hover{background:#edf5f7}button:disabled{opacity:.5;cursor:not-allowed}.primary{background:#087e83;color:white;border-color:#087e83}.primary:hover{background:#076b70}.danger{color:#b42318;border-color:#f5d1cb}.small{font-size:12px;padding:5px 9px}.muted{color:#657689;font-size:13px}.eyebrow{font-size:10px;letter-spacing:1.3px;color:#748599;font-weight:700}aside{width:228px;position:fixed;inset:0 auto 0 0;background:#11283c;color:#ecf4f8;padding:28px 16px;display:flex;flex-direction:column}.brand{display:flex;align-items:center;gap:11px;padding:0 9px 28px}.logo{display:grid;place-items:center;background:#1d9396;color:#fff;width:38px;height:38px;border-radius:10px;font-weight:800;font-size:22px}.brand b{font-size:15px;letter-spacing:.7px}.brand small{display:block;color:#a4bac9;font-size:11px}.sidebottom{margin-top:auto;display:grid;gap:9px;padding:12px}.sidebottom a{color:#adc5d4}nav{display:grid;gap:5px}nav button{background:transparent;border:0;color:#b2c6d5;text-align:left;font-weight:500;padding:12px 14px;display:flex;gap:12px;align-items:center}nav button:hover,nav button.active{background:#24465c;color:#fff}nav button.active{box-shadow:inset 3px 0 #41c6bc}nav .navicon{font-size:17px;width:22px;text-align:center}main{margin-left:228px;padding:30px 34px;max-width:1800px}header{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:25px}h1{font-size:28px;margin:3px 0;font-weight:700;letter-spacing:-.8px}h2{font-size:17px;margin:0 0 14px}h3{font-size:14px;margin:0 0 9px}.account{display:flex;align-items:center;gap:9px;color:#597083;flex-wrap:wrap;justify-content:flex-end}.dot{width:8px;height:8px;border-radius:50%;background:#169269}.kpis{display:grid;grid-template-columns:repeat(4,minmax(140px,1fr));gap:14px;margin-bottom:19px}.kpi,.panel{background:white;border:1px solid #e2e9ef;border-radius:11px;padding:20px;box-shadow:0 2px 5px #23384e06}.kpi strong{font-size:31px;display:block;margin-top:6px;line-height:1.3;font-variant-numeric:tabular-nums}.kpi span{color:#607589}.kpi.urgent strong{color:#b45d21}.panels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-bottom:16px}.panel.wide{grid-column:1/-1}.row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0}.row .barlabel{min-width:72px;max-width:48%;overflow-wrap:anywhere}.track{flex:1;height:8px;background:#edf2f5;border-radius:8px}.bar{height:8px;background:#15988f;border-radius:8px}.chart{display:flex;align-items:flex-end;gap:12px;height:160px;padding:12px 0;margin:5px 0}.chartcol{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%;font-size:11px;color:#607589}.chartbar{background:#168f92;width:65%;max-width:60px;border-radius:5px 5px 0 0}.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:15px}.toolbar input[type=search]{flex:1;min-width:150px;max-width:320px}.toolbar .spacer{flex:1}input:not([type=file]),select,textarea{border:1px solid #d8e1e9;border-radius:6px;background:white;color:#17283b;padding:10px 11px;min-width:0;width:100%}textarea{resize:vertical;min-height:90px}.tablewrap{overflow:auto;border:1px solid #e2e9ef;border-radius:10px;background:white}table{width:100%;border-collapse:collapse;min-width:620px;text-align:left}th{background:#f9fbfc;color:#657689;font-size:12px;font-weight:600;white-space:nowrap}td,th{border-bottom:1px solid #eaf0f4;padding:13px 14px;max-width:280px;overflow-wrap:anywhere}tr:last-child td{border-bottom:0}td.actions{white-space:nowrap}td.actions button{margin-right:5px}.pill{display:inline-block;background:#e1f3f2;color:#156d73;border-radius:15px;padding:3px 9px;white-space:nowrap;font-size:12px}.empty{padding:28px;text-align:center;color:#687d90}.pager{display:flex;gap:10px;align-items:center;justify-content:flex-end;margin-top:12px}#notice{padding:12px 15px;margin-bottom:14px;background:#e9f6f4;border:1px solid #bbdfdb;color:#24685f;border-radius:8px}#notice.error{background:#fff0ef;color:#a42f25;border-color:#f3c5bf}dialog{width:min(800px,96vw);max-height:92vh;border:0;box-shadow:0 15px 80px #0d233955;border-radius:13px;padding:0;color:inherit}dialog::backdrop{background:#10283e88}.dialoghead,.dialogfoot{padding:18px 24px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e2e9ef}.dialoghead h2{margin:0}.dialogfoot{justify-content:flex-end;gap:8px;border-top:1px solid #e2e9ef;border-bottom:0}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding:20px 24px;max-height:62vh;overflow:auto}.fields label{display:grid;gap:5px;color:#526578;font-size:12px;font-weight:600}.fields label.long{grid-column:1/-1}.fields input,.fields textarea,.fields select{font-weight:400;font-size:14px}#formError{color:#b42318;padding:0 24px}.external{display:flex;gap:14px;flex-wrap:wrap;margin:12px 0}.urgenttext{color:#b42318}.split{display:flex;gap:8px;align-items:center;flex-wrap:wrap}@media(max-width:1050px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}main{padding:24px 20px}}@media(max-width:700px){aside{position:static;width:100%;padding:12px;display:block}.brand{padding:0 0 10px}.sidebottom{display:none}nav{display:flex;overflow:auto}nav button{white-space:nowrap;padding:7px 10px}nav .navicon{display:none}main{margin:0;padding:18px 12px}header{align-items:flex-start}h1{font-size:22px}.account{font-size:11px}.panels{grid-template-columns:1fr}.kpi,.panel{padding:15px}.kpi strong{font-size:27px}.fields{grid-template-columns:1fr}.dialoghead,.dialogfoot,.fields{padding:14px}}`;
export function client(schemas){
 const $=id=>document.getElementById(id), content=$('content'), dialog=$('dialog');
 const tabs={dashboard:['◈','业务总览'],customers:['♙','客户 CRM'],inquiries:['▤','询盘管理'],followups:['↗','跟进记录'],tasks:['✓','待办提醒'],suppliers:['◇','供应商档案'],attachments:['▣','附件管理'],audit:['≡','操作日志']};
 let current='dashboard',page=1,query='',version=0,editing=null,recordList=[];
 const node=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=String(txt);if(cls)n.className=cls;return n;};
 const add=(parent,...children)=>{parent.append(...children);return parent;};
 const button=(txt,fn,cls)=>{const n=node('button',txt,cls);n.type='button';n.addEventListener('click',fn);return n;};
 const link=(txt,url)=>{const a=node('a',txt);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
 function notify(msg,error=false){$('notice').hidden=!msg;$('notice').textContent=msg;$('notice').className=error?'error':'';}
 async function api(path,opts={}){
   const headers=new Headers(opts.headers||{});if(opts.method&&opts.method!=='GET')headers.set('X-Workspace-Request','1');
   if(opts.json!==undefined){headers.set('Content-Type','application/json');opts.body=JSON.stringify(opts.json);}
   const res=await fetch('/workspace/api/'+path,{...opts,headers,credentials:'same-origin',cache:'no-store'});
   if(!res.ok){let msg='请求失败 ('+res.status+')';try{msg=(await res.json()).error||msg;}catch{}throw new Error(msg);}
   return res.json();
 }
 function panel(title,...children){return add(node('article',undefined,'panel'),node('h2',title),...children);}
 function empty(txt){return node('div',txt,'empty');}
 function buildNav(){const nav=$('nav');nav.replaceChildren();for(const [k,[ico,label]] of Object.entries(tabs)){const b=button('',()=>navigate(k),k===current?'active':'');add(b,node('span',ico,'navicon'),node('span',label));nav.append(b);}}
 function navigate(k){if(!Object.hasOwn(tabs,k))k='dashboard';current=k;page=1;query='';location.hash=k;buildNav();render();}
 window.addEventListener('hashchange',()=>{const k=location.hash.slice(1);if(k!==current)navigate(k);});
 $('refresh').onclick=()=>render();$('close').onclick=$('cancel').onclick=()=>dialog.close();
 function chartGroups(entries,key,value='views'){
   const wrapper=node('div');if(!entries.length)return empty('暂无记录');
   const max=Math.max(1,...entries.map(r=>Number(r[value])));
   for(const r of entries){
     const track=node('div',undefined,'track'),bar=node('div',undefined,'bar');bar.style.width=(Number(r[value])/max*100)+'%';track.append(bar);wrapper.append(add(node('div',undefined,'row'),node('span',r[key],'barlabel'),track,node('b',r[value])));
   }return wrapper;
 }
 function chartTrend(data,today){
   const wrap=node('div',undefined,'chart'), max=Math.max(1,...data.map(a=>a.views));
   for(let i=6;i>=0;i--){const d=new Date(Date.parse(today)-i*86400000).toISOString().slice(0,10),v=data.find(a=>a.day===d)?.views||0;
     const bar=node('div',undefined,'chartbar');bar.style.height=(v?Math.max(3,100*v/max):0)+'px';wrap.append(add(node('div',undefined,'chartcol'),node('b',v),bar,node('span',d.slice(5))));
   }return wrap;
 }
 function tableView(records,columns,actions){
   const table=node('table'),head=node('tr');for(const [,label] of columns)head.append(node('th',label));if(actions)head.append(node('th','操作'));table.append(add(node('thead'),head));
   const body=node('tbody');
   for(const r of records){const tr=node('tr');for(const [k] of columns){let v=r[k]??'—';if((k.endsWith('_id')||k==='id')&&v!=='—')v=String(v);const td=node('td');td.append(k==='status'?node('span',v,'pill'):node('span',String(v).slice(0,300)));tr.append(td);}if(actions)tr.append(add(node('td',undefined,'actions'),...actions(r)));body.append(tr);}
   table.append(body);return records.length?add(node('div',undefined,'tablewrap'),table):empty('暂无数据，请新增记录。');
 }
 async function renderDashboard(){
   const d=await api('dashboard');$('identity').textContent=d.email;
   const kpis=node('div',undefined,'kpis');
   for(const [label,key,target,urgent] of [['待回复新询盘','new_inquiries','inquiries'],['今日及逾期待办','due_tasks','tasks',true],['待跟进询盘','due_inquiries','inquiries',true],['报价 / 谈判中','active_quotes','inquiries'],['累计客户','customers','customers'],['已成交询盘','won','inquiries']]){
     const box=add(node('div',undefined,'kpi'+(urgent?' urgent':'')),node('span',label),node('strong',d.counts[key]),button('查看',()=>navigate(target),'small'));kpis.append(box);
   }
   const views=d.trend.reduce((s,x)=>s+x.views,0),metric=panel('近 7 天网站页面请求',node('p','累计 '+views+' 次 · UTC+8 · 启用后统计','muted'),chartTrend(d.trend,d.today),node('p','仅统计成功返回的公开语言页面请求，粗略过滤爬虫，不等于独立访客；不含启用前历史。','muted'));
   const panels=node('div',undefined,'panels');
   add(panels,metric,panel('询盘销售阶段',chartGroups(d.stage,'status','total')),panel('国家 / 地区（近 7 天）',chartGroups(d.countries,'country')),panel('来源（近 7 天）',chartGroups(d.sources,'source')),panel('热门页面（近 7 天）',chartGroups(d.pages,'path')),panel('推广与 SEO 数据',node('p','查看官方平台的历史搜索、索引和流量报告。V1.0 未同步 GA4 / Search Console API。','muted'),add(node('div',undefined,'external'),link('Google Search Console ↗','https://search.google.com/search-console/'),link('Google Analytics ↗','https://analytics.google.com/'),link('Cloudflare ↗','https://dash.cloudflare.com/'))));
   const todo=panel('待办计划',tableView(d.tasks,[['title','任务'],['due_date','截止日期'],['priority','优先级']],r=>[button('完成',async()=>{try{await api('tasks/'+r.id,{method:'PUT',json:{...r,status:'已完成'}});notify('任务已完成');render();}catch(e){notify(e.message,true);}},'small')]));
   const lead=panel('询盘跟进计划',tableView(d.inquiries,[['company','公司'],['product','产品'],['next_date','下次跟进']],r=>[button('查看',()=>openEditor('inquiries',r),'small')]));
   return add(node('div'),kpis,add(node('div',undefined,'panels'),todo,lead),panels);
 }
 function download(path){const a=node('a');a.href='/workspace/api/'+path;a.download='';document.body.append(a);a.click();a.remove();}
 async function referenceOptions(table,chosen){
   const records=[];for(let p=1;p<=10;p++){const d=await api(table+'?page='+p);records.push(...d.records);if(!d.more)break;}
   if(chosen&&!records.some(r=>r.id===chosen)){records.push(await api(table+'/'+chosen));}
   return records;
 }
 async function openEditor(table,record={}){
   editing={table,id:record.id};$('dialogTitle').textContent=(record.id?'编辑':'新增')+schemas[table].label;$('formError').textContent='';const fields=$('fields');fields.replaceChildren();$('save').disabled=true;
   if(!dialog.open)dialog.showModal();
   try{
     for(const [key,f] of Object.entries(schemas[table].fields)){
       const label=node('label',f.label+(f.required?' *':''),f.max>1000?'long':'');let input;
       if(f.options||f.ref){input=node('select');if(f.ref){input.append(new Option('— 不关联 —',''));for(const r of await referenceOptions(f.ref,record[key]))input.append(new Option((r.company||r.title||r.id)+(r.product?' · '+r.product:''),r.id));}else for(const v of f.options)input.append(new Option(v||'未指定',v));}
       else if(f.max>1000){input=node('textarea');input.rows=3;}
       else {input=node('input');input.type=f.date?'date':f.email?'email':'text';}
       input.name=key;input.required=!!f.required;if(!f.options&&!f.ref)input.maxLength=f.max;input.value=record[key]??f.default??'';label.append(input);fields.append(label);
     }$('save').disabled=false;
   }catch(e){$('formError').textContent=e.message;}
 }
 $('edit').onsubmit=async e=>{e.preventDefault();if(!editing||$('save').disabled)return;const {table,id}=editing;$('save').disabled=true;try{
   await api(table+(id?'/'+id:''),{method:id?'PUT':'POST',json:Object.fromEntries(new FormData($('edit')))});dialog.close();notify('已保存');render();
 }catch(e){$('formError').textContent=e.message;}finally{$('save').disabled=false;}};
 async function remove(table,id){if(!confirm('确认删除？此操作不可撤销。'))return;try{await api(table+'/'+id,{method:'DELETE'});notify('已删除');render();}catch(e){notify(e.message,true);}}
 async function renderRecords(table){
   const {records,more}=await api(table+'?page='+page+'&q='+encodeURIComponent(query));recordList=records;
   const wrap=node('div'),toolbar=node('div',undefined,'toolbar'),search=node('input');search.type='search';search.placeholder='搜索公司、产品、状态或备注…';search.value=query;
   const go=()=>{query=search.value;page=1;render();};search.onkeydown=e=>{if(e.key==='Enter')go();};
   const importer=node('input');importer.type='file';importer.accept='.csv,text/csv';importer.hidden=true;
   importer.onchange=async()=>{const file=importer.files[0];if(!file)return;if(!confirm('导入将批量新增记录，不覆盖现有数据。继续？')){importer.value='';return;}try{const d=await api(table+'/import',{method:'POST',body:file,headers:{'Content-Type':'text/csv'}});notify('已导入 '+d.count+' 条');render();}catch(e){notify(e.message,true);}finally{importer.value='';}};
   add(toolbar,search,button('搜索',go),node('div',undefined,'spacer'),button('CSV 模板',()=>download(table+'/template')),button('导入 Excel CSV',()=>importer.click()),button('导出 Excel CSV',()=>download(table+'/export')),button('＋ 新增',()=>openEditor(table),'primary'),importer);
   const cols={customers:['company','contact','country','category','status','email'],inquiries:['company','product','country','status','next_date','source'],followups:['channel','summary','next_date','created_at'],tasks:['title','due_date','priority','status'],suppliers:['company','category','contact','phone','status']}[table].map(k=>[k,schemas[table].fields[k]?.label||'记录时间']);
   const actions=r=>[button('查看 / 编辑',()=>openEditor(table,r),'small'),...(table==='inquiries'?[button('跟进',()=>openEditor('followups',{inquiry_id:r.id,customer_id:r.customer_id}),'small'),...(!r.customer_id?[button('转客户',async()=>{if(!confirm('将此询盘创建为客户并自动关联？'))return;try{await api('inquiries/'+r.id+'/convert',{method:'POST'});notify('客户已创建并关联');render();}catch(e){notify(e.message,true);}},'small')]:[])]:[]),button('删除',()=>remove(table,r.id),'small danger')];
   const prev=button('上一页',()=>{page--;render();}),next=button('下一页',()=>{page++;render();});prev.disabled=page<=1;next.disabled=!more;
   return add(wrap,toolbar,tableView(records,cols,actions),add(node('div',undefined,'pager'),prev,node('span','第 '+page+' 页'),next));
 }
 async function renderAttachments(){
   const d=await api('attachments'),wrap=node('div'),toolbar=node('div',undefined,'toolbar'),f=node('input');f.type='file';f.accept='.pdf,.png,.jpg,.jpeg,.xlsx,.docx,.zip';
   const select=node('select');select.append(new Option('— 不关联询盘 —',''));for(const r of await referenceOptions('inquiries'))select.append(new Option(r.company+' · '+r.product,r.id));
   const upload=button('上传附件',async()=>{const file=f.files[0];if(!file)return notify('请选择文件',true);upload.disabled=true;try{await api('attachments?name='+encodeURIComponent(file.name)+'&inquiry_id='+encodeURIComponent(select.value),{method:'POST',body:file,headers:{'Content-Type':'application/octet-stream'}});notify('上传成功');render();}catch(e){notify(e.message,true);}finally{upload.disabled=false;}},'primary');
   return add(wrap,add(toolbar,f,select,upload),node('p','PDF、PNG、JPG、XLSX、DOCX、ZIP；单个文件最大 10 MB，仅授权下载。显示最新 500 个附件。','muted'),tableView(d.records,[['name','文件名'],['size','字节数'],['inquiry_id','关联询盘 ID'],['created_at','上传时间']],r=>[button('下载',()=>download('attachments/'+r.id),'small'),button('删除',()=>remove('attachments',r.id),'small danger')]));
 }
 async function render(){
   const token=++version;$('heading').textContent=tabs[current][1];content.replaceChildren(empty('正在加载…'));
   try{let result;if(current==='dashboard')result=await renderDashboard();else if(current==='attachments')result=await renderAttachments();else if(current==='audit'){const d=await api('audit');result=tableView(d.records,[['created_at','时间 UTC'],['actor','操作账号'],['action','动作'],['entity','模块'],['entity_id','对象 ID']]);}else result=await renderRecords(current);
     if(token===version)content.replaceChildren(result);
   }catch(e){if(token===version)content.replaceChildren(empty(e.message));}
 }
 navigate(location.hash.slice(1)||'dashboard');
}
