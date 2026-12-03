import fs from 'node:fs';
const config=JSON.parse(fs.readFileSync('public/admin/config.yml'));
for(const file of config.collections[0].files){if(file.name==='company')continue;const content=JSON.parse(fs.readFileSync(file.file));const missing=file.fields.filter(field=>!(field.name in content));if(missing.length){for(const field of missing)content[field.name]=field.widget==='list'?[]:'';fs.writeFileSync(file.file,JSON.stringify(content,null,2)+'\n');}}
