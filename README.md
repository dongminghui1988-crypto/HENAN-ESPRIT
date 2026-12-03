# ESPRITS TEC — restored Astro source and V2 upgrade

Existing repository and Cloudflare Worker `website`; no independent site is created. Production is `https://www.espritstec.com`. Alibaba Cloud, custom domains and mail DNS records must remain unchanged.

Run `npm ci`, `npm test`, `npm run build`. Deploy using the existing Cloudflare Git integration with build `npm run build`, deployment `npx wrangler deploy`, root `/`. The build includes backend tests and internal link checks. `wrangler.jsonc` serves `dist` and uses `worker/index.mjs` for OAuth/inquiries. Root-level compiled HTML is retained as the historical deployment snapshot and is not the V2 asset source.

Read [中文操作与部署手册](docs/中文操作与部署手册.md) for CMS, OAuth, runtime secrets, email setup, free-tier limits and launch tests. No secret is included. Inquiries fail closed until real provider and Turnstile configuration is supplied. Provider acknowledgment is not proof of inbox delivery; verify the business mailbox separately.

Decap CMS 3.18.0 is vendored in `public/admin/decap-cms.js`, sourced from the official npm distribution. License: MIT. Project: https://github.com/decaporg/decap-cms . Application styling and original illustration are preserved from the original Astro source retained in this chat. No customer/project photography is invented.
