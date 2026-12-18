// All SQL identifiers are selected from this fixed allowlist, never from user input.
const category = ['EPS 模块房','起重设备备件','工业制动器','风电制动器','落地扇和墙扇','塔扇无叶扇','定制采购','其他'];
const text = (label,max=300,required=false) => ({label,max,required});
const select = (label,options) => ({label,options,max:100,default:options[0]});
const ref = (label,table) => ({label,ref:table,max:36,nullable:true});
const date = (label,required=false) => ({label,date:true,max:10,required});
const people = {company:text('公司',300,true),contact:text('联系人'),country:text('国家 / 地区'),email:{...text('邮箱',254),email:true},phone:text('电话 / WhatsApp')};
export const schemas = {
 customers:{label:'客户 CRM',fields:{...people,source:text('来源'),category:select('产品分类',category),status:select('客户阶段',['潜在客户','已联系','重点客户','成交客户','暂缓']),notes:text('备注',6000)}},
 inquiries:{label:'询盘管理',fields:{customer_id:ref('关联客户','customers'),...people,product:text('产品 / 型号',300,true),quantity:text('数量'),details:text('需求 / 技术参数',8000),source:text('来源'),locale:select('语言',['','en','zh','fr','es','pt','ru','ar']),status:select('询盘阶段',['新询盘','待确认','供应商询价','已报价','谈判中','已成交','已丢单','暂缓']),quotation:text('报价金额及币种'),next_date:date('下次跟进'),notes:text('备注',6000)}},
 followups:{label:'跟进记录',fields:{customer_id:ref('关联客户','customers'),inquiry_id:ref('关联询盘','inquiries'),channel:select('沟通方式',['邮件','WhatsApp','电话','LinkedIn','视频会议','其他']),summary:text('沟通内容',8000,true),next_date:date('下次跟进')}},
 tasks:{label:'待办提醒',fields:{inquiry_id:ref('关联询盘','inquiries'),title:text('任务',300,true),due_date:date('截止日期',true),priority:select('优先级',['普通','紧急']),status:select('状态',['待办','已完成']),notes:text('备注',6000)}},
 suppliers:{label:'供应商档案',fields:{...people,category:select('产品分类',category),website:text('网站'),status:select('合作状态',['待核实','已核实','合作中','暂停']),notes:text('优势 / 报价 / 备注',6000)}}
};
export function cleanRecord(table,input) {
 if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('数据格式错误');
 const out={};
 for(const [key,f] of Object.entries(schemas[table].fields)) {
   let v=input[key] ?? f.default ?? '';
   if(typeof v!=='string') throw new Error(f.label+'格式错误');
   v=v.trim();
   if(v.length>f.max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v) || (f.required&&!v)) throw new Error(f.label+'无效或过长');
   if(f.options&&!f.options.includes(v)) throw new Error(f.label+'选项错误');
   if(f.email&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error('邮箱格式错误');
   if(f.date&&v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)) throw new Error('日期错误');
   if(f.ref&&v&&!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v)) throw new Error('关联编号错误');
   out[key]=f.nullable&&!v?null:v;
 }
 if(table==='followups'&&!out.customer_id&&!out.inquiry_id) throw new Error('请至少关联一个客户或询盘');
 return out;
}
