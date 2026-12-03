import {defineCollection,z} from 'astro:content';
import {glob} from 'astro/loaders';
const language=z.enum(['en','es','ru','ar','fr','pt','zh']);
const image=z.string().optional().refine(s=>!s||s.startsWith('/uploads/')||/^https:\/\//.test(s),'Use /uploads/ or HTTPS image URLs');
const common={language,slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),title:z.string().min(1),published:z.boolean().default(false),image,imageAlt:z.string().optional(),seoTitle:z.string().optional(),seoDescription:z.string().optional(),keywords:z.array(z.string()).optional()};
export const collections={
 products:defineCollection({loader:glob({pattern:'*.json',base:'./src/content/products'}),schema:z.object({...common,description:z.string(),category:z.string(),specifications:z.string().optional(),applications:z.string().optional(),experience:z.string().optional()})}),
 blog:defineCollection({loader:glob({pattern:'*.md',base:'./src/content/blog'}),schema:z.object({...common,date:z.coerce.date(),author:z.string().min(1),description:z.string(),category:z.string(),tags:z.array(z.string()).optional(),translationKey:z.string().optional()})}),
 stories:defineCollection({loader:glob({pattern:'*.json',base:'./src/content/stories'}),schema:z.object({...common,verified:z.boolean().default(false)}).passthrough()}),
 locales:defineCollection({loader:glob({pattern:'*.json',base:'./src/content/locales'}),schema:z.object({nav:z.array(z.string()).length(11),services:z.array(z.string()).length(7),desc:z.array(z.string()).length(7)}).passthrough()})
};
