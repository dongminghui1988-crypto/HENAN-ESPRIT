const locales=import.meta.glob('./locales/*.json',{eager:true,import:'default'}) as Record<string,any>;
export const translations=Object.fromEntries(Object.entries(locales).map(([path,value])=>[path.split('/').pop()!.replace('.json',''),value])) as Record<string,any>;
const products=Object.values(import.meta.glob('./products/*.json',{eager:true,import:'default'})) as any[];
const stories=Object.values(import.meta.glob('./stories/*.json',{eager:true,import:'default'})) as any[];
const posts=Object.values(import.meta.glob('./blog/*.md',{eager:true})) as any[];
export const productsFor=(lang:string)=>products.filter(p=>p.language===lang&&p.published===true).sort((a,b)=>a.slug.localeCompare(b.slug));
export const storiesFor=(lang:string)=>stories.filter(p=>p.language===lang&&p.published===true&&p.verified===true);
export const postsFor=(lang:string)=>posts.filter(p=>p.frontmatter.language===lang&&p.frontmatter.published===true&&Date.parse(p.frontmatter.date)<=Date.now()).sort((a,b)=>Date.parse(b.frontmatter.date)-Date.parse(a.frontmatter.date));
export const languages=Object.keys(translations);
