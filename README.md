# HENAN-ESPRIT

## Build locally

```sh
npm ci
npm run build
npx wrangler dev
npx wrangler deploy --dry-run
```

The production branch contains the compiled site. The build stages its existing pages and public assets in `dist/`. Wrangler runs the build automatically and serves `dist/` through the `ASSETS` binding. Only `/api/*` runs the Worker first.

## Deploy the quote backend

1. In Resend, verify the sending domain `espritstec.com` and create a sending API key. The configured sender is `quotes@espritstec.com` and the default notification recipient is the site's existing business address, `info@espritstec.com`. Set `MAIL_FROM` and `INQUIRY_TO` in `wrangler.jsonc` if these addresses should differ. The sender must be on the verified domain.
2. In Cloudflare, open the existing Worker **website**, then **Settings → Variables and Secrets**. Add `RESEND_API_KEY` as a **Secret** on that Worker. Wrangler requires the secret before publishing the new version. For local testing, leave it unset to exercise the unavailable response, or use an ignored `.dev.vars` file for a real sending test.
3. Merge into the existing Cloudflare production branch, `main`. Keep the Workers Builds root at the repository root and the deploy command as `npx wrangler deploy`. The Wrangler custom build handles asset staging. Keep the current domain assignments for both `www.espritstec.com` and `espritstec.com`.
4. Check the Cloudflare deployment log, then open both domains and submit a quote using a controlled customer inbox. Confirm receipt in both the business inbox and the customer inbox.

The endpoint validates the submitted fields and consent, caps JSON bodies at 32 KiB, checks a honeypot, and applies the Workers Rate Limiting binding by client IP and customer email. The limiter is per Cloudflare location. Resend receives separate idempotency keys for the business notification and customer confirmation, so an unchanged retry from the same open form can recover from a partial send during Resend's idempotency window.

## Personal business workspace

The optional private workspace at `/workspace/` is disabled unless explicitly configured. See [中文工作台配置与操作手册](docs/WORKSPACE_CN.md). Run `npm run test:workspace` with Node 24.
