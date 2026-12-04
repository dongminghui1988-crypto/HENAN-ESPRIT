import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const staticPaths = [
  '404.html', 'index.html', '_headers', '_redirects', '_astro', 'robots.txt',
  'sitemap.xml', 'sourcing.svg', 'assets', 'admin', 'ar', 'en', 'es', 'fr', 'pt', 'ru', 'zh',
];

await rm(output, { recursive: true, force: true });
await mkdir(output);
await Promise.all(staticPaths.map(path =>
  cp(new URL(path, root), new URL(path, output), { recursive: true })
));
