# 部署与认证配置

## 已确认的生产结构

基于生产提交 `72f8e69c9afd91917a3e976b853e1340d817fe69` 开发，实际为静态 HTML + Worker，并非 Astro。构建命令 `npm run build`，部署命令 `npx wrangler deploy`，Worker 为 `website`。不要添加第二次自定义 Wrangler build，以免重复构建。

上线前创建备份分支 `backup/pre-dynamic-cms-2026-12-04`。不要修改阿里云 DNS、Cloudflare 域名绑定或邮箱 DNS。不要覆盖现有 `RESEND_API_KEY`。

## Cloudflare 资源

在现有账户新建免费 D1 数据库 `esprits-cms`，绑定名 `CMS_DB`。创建仅 Standard 存储的私有 R2 bucket `esprits-cms-images`，绑定名 `CMS_IMAGES`；不启用 r2.dev、公网 bucket 或新自定义域名，图片仅通过现有 Worker 的 `/media/` 读取。若 R2 尚未订阅且要求支付方式、订阅条款或超额计费授权，应由所有者确认后操作，不能以“有免费额度”代替收费授权。

在真实 `wrangler.jsonc` 增加以下内容，数据库 ID 必须填实际创建结果，禁止使用示例占位符部署：

```json
"d1_databases": [{"binding":"CMS_DB","database_name":"esprits-cms","database_id":"实际数据库UUID","migrations_dir":"migrations"}],
"r2_buckets": [{"binding":"CMS_IMAGES","bucket_name":"esprits-cms-images"}]
```

保留现有 vars，增加 `ADMIN_EMAIL=info@espritstec.com`、`ACCESS_ISSUER=https://实际团队名.cloudflareaccess.com`、`ACCESS_AUD=实际应用AUD`。这三项不是密码；OAuth Secret 或 Resend Key 不应写入源码。保持 `keep_vars=true` 和现有 Secrets。

数据库迁移在部署前执行：

```powershell
npx wrangler d1 migrations apply esprits-cms --remote
npm run build
npx wrangler deploy
```

迁移 0001 创建表，0002 导入现有站点内容，`INSERT OR IGNORE` 不覆盖 CMS 保存的内容。不要在已经编辑内容后删除数据库重新导入。

## Access 设置

在 Cloudflare Zero Trust 使用 Free 计划，启用 One-time PIN 登录方式。创建一个 Self-hosted Access 应用，名称 `ESPRITS TEC CMS`，单个应用同时覆盖以下路径，使页面和 API 使用同一 AUD：

- `www.espritstec.com/admin` 和 `www.espritstec.com/admin/*`
- `www.espritstec.com/api/admin` 和 `www.espritstec.com/api/admin/*`

会话建议 8 小时。Allow 策略只允许 Emails 精确匹配 `info@espritstec.com`，不允许 Everyone、不使用 Bypass、不按整个邮箱域放行。记录团队域名和该应用 AUD，填入 Worker vars。验证码由 Access 自己发送。

Worker 对每个管理请求验证 RS256 签名、JWKS key、issuer、audience、过期时间、签发时间、token 类型和邮箱。请求必须来自 `https://www.espritstec.com`，备用域名和 workers.dev 的后台请求拒绝。写操作还要求同源 Origin 与自定义请求头。缺少任何身份配置时默认拒绝访问，不会开放后台。

`run_worker_first=true` 确保静态后台资源也经过认证；不能恢复为只有 `/api/*`。后台使用 `no-store` 和 `noindex`，robots 禁止后台抓取；robots 不能替代认证。

管理员邮箱变更属于权限变更，需要同步修改 Access 精确策略及 Worker 服务端校验，不能通过普通 CMS 联系方式字段变更。

## 免费额度与收费边界（2026-12-04 核实）

Cloudflare D1 Free：每日读取 500 万行，写入 10 万行，总存储 5GB，10 个数据库；超免费限额会拒绝操作，不自动变成付费计划。R2 Standard：每月 10GB-month、100 万 Class A、1000 万 Class B 操作免费，超出会按量收费，因此不能承诺永远零费用。Workers Free 每日请求和 CPU 限制仍适用，动态页面也消耗 Worker/D1 额度。

官方依据：

- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/r2/pricing/
- https://developers.cloudflare.com/r2/get-started/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

保留现有 Resend 账户和套餐；本次没有开通新的付费邮件服务。邮件收件箱最终到达仍须实际提交并由所有者核对。

## 上线验收与回滚

应逐项实际测试 Access 邮箱验证码、管理员进入后台、非管理员拒绝、备用域名拒绝、上传图片、四语言产品修改、文章草稿预览及发布、主页产品列表、询盘产品预填、邮件通知、询盘后台状态、退出登录和 sitemap/RSS。

本地 Miniflare 测试使用临时 RSA 测试身份及模拟 Resend，不代表真实 Cloudflare Access 或真实邮件验收。不得仅以构建成功验收。

回滚时通过 Cloudflare 的旧 Worker 版本回退程序；D1/R2 保留，不删除现有 CMS 数据。旧程序将使用原静态页面，不会读取新内容。部署配置绑定和 Access 策略需要保留以便再次上线。
