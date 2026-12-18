# ESPRITS TEC 个人外贸工作台 V1.0

## 1. 项目与登录

- 官网：https://www.espritstec.com/
- 私有入口：https://www.espritstec.com/workspace/
- 现有 Worker：website；生产分支：main。
- 工作台仅有一个管理员，独立于公开七语站点。任何后台页面、脚本、数据 API 和附件均需有效 Cloudflare Access token，且由 Worker 再次验证签名、受众、issuer、有效期和指定管理员邮箱。未启用时返回 503。禁止向任何人提供登录验证码、个人客户资料或 API 密钥。
- V1.0 不承担网站内容发布/CMS；不替换现有站点。

## 2. Cloudflare 安全初始化（合并前）

确认现有官网、Resend、DNS、证书及安全规则正常。不要修改原有域名绑定、限流、邮件密钥，或关闭 WAF。先备份已有仓库和已有数据。

### 创建私有数据库和附件存储

在 Cloudflare 控制面板中：
1. Workers & Pages / Storage & databases → D1 → 创建数据库：`esprits-workspace`。记录**实际** database ID。
2. 在 D1 控制台执行仓库 `migrations/0001_workspace.sql`，确认 8 张业务/统计/审计表已创建，且无 SQL 错误。不要把客户数据填入 GitHub。
3. R2 → 创建 bucket：`esprits-workspace-files`，不启用 r2.dev 公共访问或公开自定义域名。R2 可能要求先开通账单，查看账户当时的免费额度和超额费用再继续。

将实际资源写入现有 `wrangler.jsonc` 的顶层（以下仅为模板，不要使用占位 ID，不要替换原有配置）：

```json
"d1_databases": [
  {
    "binding": "WORKSPACE_DB",
    "database_name": "esprits-workspace",
    "database_id": "这里替换为实际D1数据库ID",
    "migrations_dir": "migrations"
  }
],
"r2_buckets": [
  {
    "binding": "WORKSPACE_FILES",
    "bucket_name": "esprits-workspace-files"
  }
]
```

也可以通过已经登录的 Wrangler 执行 D1 迁移（在真实 binding 配置之后，执行之前确认目标账号和数据库）：

```sh
npx wrangler d1 migrations apply esprits-workspace --remote
```

如果先在 D1 控制台手工执行，此脚本使用 IF NOT EXISTS，可以重复执行。后续迁移须按顺序应用。不要删除原有绑定或环境变量。GitHub 自动部署以仓库配置为准，所以 D1、R2 binding 应写入配置；不要依赖可能被后续部署覆盖的控制台临时绑定。

### 只保护工作台，而不是整个网站

1. Zero Trust → Access → Applications → Add an application → Self-hosted。
2. 仅配置同一个 Access 应用的两个路径：`www.espritstec.com/workspace` 与 `www.espritstec.com/workspace/*`（如控制台对路径继承自动覆盖，仍逐一验收）。**禁止保护整个域名**，否则公开网页、Googlebot 及客户询盘会受影响。
3. 策略仅 Allow 自己的管理员邮箱；登录方式可选择邮件一次性验证码或已配置的身份提供商；不要设 Everyone 或 Bypass。
4. 记录团队域名（例如 `https://your-team.cloudflareaccess.com`）和该应用的 Audience (AUD)。本文中的示例绝不可直接使用。
5. 在 Worker website Settings → Variables and Secrets 中增加以下变量，建议管理员邮箱用 Secret，不能进入公开 GitHub。选择适用于生产环境的变量：
   - `ACCESS_ISSUER`：真实团队 HTTPS 域名，不带末尾斜杠。
   - `ACCESS_AUD`：该 Access 应用的完整实际 AUD 字符串。
   - `WORKSPACE_ADMIN_EMAIL`：允许登录的个人邮箱，与 Access policy 完全一致。
   - `WORKSPACE_ENABLED`：先不设置/设为 false；完成配置并通过安全验收后设为 true。
6. 保持原有 `RESEND_API_KEY` Secret、QUOTE_LIMIT 和其余配置。当前配置 `keep_vars: true` 保留控制台变量。
7. 确认 R2 不公开、D1 已迁移、Access 应用覆盖 HTML、JS、CSS、API、下载等子路径，再合并 PR；按现有 Cloudflare 构建部署流程发布，核对日志。最后启用 `WORKSPACE_ENABLED=true` 并验证。
8. 无痕访问工作台应要求登录或返回 401/403；其他邮箱不可访问；直接访问 API/附件及 workers.dev 不可绕过；公开语言主页、产品页和 Googlebot 不应要求登录。

参考官方说明（以账户控制台实际标签为准）：
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/
- https://developers.cloudflare.com/d1/
- https://developers.cloudflare.com/r2/api/workers/workers-api-reference/

## 3. 每日操作

### 业务总览
每天先查看新询盘、今日/逾期任务、待跟进询盘和谈判中的项目。直接进入列表。日期按 UTC+8，审计时间为 UTC。七天的官网数据来自启用后实际公开页面请求，不含之前历史；按国家、来源、热门页面汇总。仅粗略过滤机器人，不视为唯一访客；也不做 IP、Cookie 或完整浏览来源存储。Google Search Console、Google Analytics 和 Cloudflare 分析提供快捷链接，V1.0 不自动读取这些服务的账户报告。

### 客户 CRM
新增客户，输入公司、联系人、国家、邮箱、WhatsApp、产品分类、来源、状态和备注。可以搜索、编辑、删除。删除前须解除已关联的询盘和跟进记录。询盘列表中的“转客户”可以创建并自动关联客户，避免重复点击生成多条同一询盘的客户。

### 询盘
原有网站表单通过验证、限流、反垃圾且向公司发出通知邮件后，将新增询盘写入 D1；相同 requestId 不会重复新增。客户确认邮件流程保持原样；如果 D1 暂时故障，邮件仍会发送，后台可能需要根据邮件补录。旧询盘不会自动导入。可以手工录入来自 WhatsApp、邮件、展会或 LinkedIn 的询盘，关联客户，录入产品、数量、技术参数、报价及币种，下次跟进时间。
建议阶段：新询盘 → 待确认 → 供应商询价 → 已报价 → 谈判中 → 已成交/已丢单。历史数据不应随意删除。

### 跟进与提醒
从询盘行点击“跟进”，写入实际沟通内容、渠道和日期；同时填写下次跟进日期时，会更新关联询盘计划。客户或询盘至少关联一个。待办模块新增明确的行动、截止日期和优先级，完成后改为“已完成”。首页显示今日到期和逾期数量、下一批待办任务和询盘。V1.0 采用登录后提醒，无邮件/手机推送。

### 供应商
记录工厂/供应商联系方式、产品分类、合作状态、优势、报价和补充资料。建议把制动器、电风扇 OEM 能力、起重备件品牌及交付周期写入备注。

### 附件
在附件模块选择询盘和文件并上传。允许 PDF、PNG、JPG、XLSX、DOCX、ZIP，最大 10 MB/文件，校验后缀和文件头。Office/ZIP 仅识别容器签名，不是病毒扫描或 Office 内容校验；仅上传可信文件。所有对象储存在私有 R2，下载须登录，以附件下载（不在官网内联执行）。列表显示最新 500 个。删除附件不可撤销。

### Excel 互通
各业务模块有 CSV 模板、导入和导出。Excel 打开 UTF-8 BOM CSV；填好模板，另存为 CSV UTF-8 后上传。每批最多 100 条、512 KiB，整批验证，不覆盖旧数据。导出最多 10000 条，包含 ID 和日期；导入请使用模板，导出文件不能直接无修改回灌。公式样文本导出时前置单引号防止 Excel 执行。原生 .xlsx 直接导入/生成尚未实现。

## 4. 验收与备份
- 构建和本地测试：Node 24，运行 `npm run test:workspace`。本地测试使用真实 SQLite、模拟 D1 API、模拟 R2 和 Resend、RSA 测试 JWT；不接触线上客户数据或真实邮件。
- 线上验收：自己的账号登录、添加一条测试客户/询盘、编辑、刷新、另开窗口检查持久化、跟进、待办、上传下载和删除一个测试附件，导入导出测试 CSV。删除测试数据。另用受控真实邮箱从七语页面提交询价，检查两封邮件和 D1 记录。
- 在 D1控制台导出数据库或使用 `npx wrangler d1 export esprits-workspace --remote --output=workspace-backup.sql`；导出是敏感资料，存放加密的本地磁盘或私密备份区域，不得进入 GitHub。
- R2 对象需另行通过控制台/S3 兼容工具备份；D1 文件元数据不包含附件二进制。定期核对恢复的一致性。优先在新数据库和新私有 bucket 演练恢复，不直接覆盖旧数据。
- 紧急停止：把 WORKSPACE_ENABLED 设为 false（停止工作台、统计和询盘自动入库，不影响邮件），必要时回滚 Worker 到此前安全版本；数据和附件不会因代码停用而删除。
- 每周检查 D1、R2、Workers 和 Access 的使用量、账单和配额；工作台页面聚合按成功的公开 HTML 请求写入 D1，站点访问量大时需规划保留周期、采样及额度。不承诺零费用。
- 未完成生产资源配置和上线测试前，不要将 PR 合并至 main。
