# 安全审计报告 — 2026-12-26 周审计

- 审计日期：2026-12-26
- 审计范围：afdian-linker 当前 `master`（审计基线 `079f34f`，本地 `origin/master` 为 `7c02296`、ahead 1；低风险修复提交 `6b2e084`）；外部暴露面（公开页面/API/Webhook/OAuth/Auth0/管理员路由）、认证与会话、权限、输入校验、数据写入、日志/审计脱敏、密钥与配置、依赖/告警、发布门禁口径
- 数据来源与读取时间：2026-12-26（UTC）读取 GitHub API、本地源码/测试/构建产物与 `pnpm audit`；未读取或打印任何真实密钥/token/生产数据
- 审计等级：按 `standards/audit-cadence.md` 检测到公网 Web / 登录会话 / 订单支付敏感数据，默认应按 **important（weekly）** 处理；项目 `AGENTS.md` 尚未声明「审计策略」（本轮按约束不改 AGENTS，登记 SEC-W02）
- 结论：**Pass**（无 blocker；SEC-W01 已低风险修复并经 curl/单测/Review Gate 验证；其余 warning/deferred/suggest 已登记；正式发版前须先处理/确认 SEC-W02/SEC-W03/SEC-W04 并按发布门禁人工确认）

## 1. 审计覆盖面与证据

| 维度 | 检查内容与结果 | 证据 |
|:---|:---|:---|
| 依赖漏洞（npm audit） | `pnpm audit --json --registry=https://registry.npmjs.org`：advisories 0；info/low/moderate/high/critical 均 0；全量 1676 依赖（prod audit 同样 0）。注意：默认 npmmirror registry 无 audit endpoint（`ERR_PNPM_AUDIT_ENDPOINT_NOT_EXISTS`），必须显式 npmjs registry | `/tmp/opencode/weekly-2026-12-26/pnpm-audit.json`、`pnpm-audit-prod.json` |
| GitHub Dependabot / Code Scanning | Dependabot open 0、dismissed 0、fixed 首页 100（per_page=100 单页，未翻页确认更早历史）；**Code Scanning API 返回 404 `no analysis found`**（且 gh CLI 提示需要 `admin:repo_hook` scope），不能据此判定“无代码告警”，按 gates §2.5 属 fail-closed 缺口；open PR 4 个：#545 Sentry 11.28.0 与 #544 TypeORM 1.1.4、#417/#353 为与当前版本重复的冲突 PR | `/tmp/opencode/weekly-2026-12-26/gh-*.json` |
| 密钥/提交泄露扫描 | 仓库跟踪文件中私钥 0、AWS key 模式 0、GitHub token 模式 0；跟踪的 env 文件仅 `.env.example`（无真实密钥）；`.env`/`.env.*` 在 `.gitignore` | `git grep` 计数；`git ls-files` |
| 鉴权与会话 | `server/middleware/auth.ts` + `server/utils/auth.ts` + `server/utils/auth-session.ts`：数据库会话（better-auth）、封禁检查、管理员角色校验、API 401/页面重定向；`/api/admin/*` 全部 `requireAdmin`；`logout` 调用 better-auth `signOut` 并清理 Cookie；未发现未保护的管理写接口 | 源码只读、`tests/integration/auth-security.spec.ts` 等 198 例测试通过 |
| 权限/边界/输入 | 全局 `server/middleware/1-same-origin.ts` 对所有 `/api` 写方法做同源校验；`0-limit.ts` 按 IP+路径限流（Redis 或 LRU，仅信任 `TRUST_PROXY`/Vercel）；`0-dot-segments.ts` 拒绝点段；`server/api/orders/create.post.ts` 校验参数/方案并 `assertSameOrigin`；`public/orders` 使用安全比较 API Key；`cron` 使用 `CRON_SECRET` 安全比较；OAuth state 同时校验 Cookie+缓存；Webhook token fail-closed + 256KB body 限制 | 源码只读与测试 |
| 日志/审计脱敏 | `server/utils/audit.ts` 递归脱敏敏感键（password/passwd/passphrase/pwd/secret/token/cookie/authorization/authHeader/jwt/privateKey/apiKey/session/credential；排除 bypass/passed 等），限制字符串 512、数组 50、对象键 50、深度 4；管理员方案/订单/验证码/同步/角色/封禁均写入审计；`tests/unit/audit-log.spec.ts` 覆盖 | 源码 + 198 例测试（含 audit-log） |
| 配置/启动校验 | `server/utils/security.ts` 校验认证密钥缺失/过短/占位值、BASE_URL 协议、邮箱验证配置，并通过 `server/plugins/validate-config.ts` 启动时 fail-fast；生产告警 Redis/Webhook token 缺失仅 warning | 源码只读 |
| 安全响应头 | 审计前生产构建 `/login`、`/api/health` 的 200 响应缺少通用安全头；低风险修复 `6b2e084` 新增 `server/middleware/0-security-headers.ts`（nosniff / DENY / strict-origin-when-cross-origin），**不引入 CSP**；修复后 curl 验证 `/login`、`/api/health`、`/api/auth/oauth-config` 均带三头，`/api/orders` 401 保留并合并更严格错误头（`referrer-policy: no-referrer` + `content-security-policy: script-src 'none'; frame-ancestors 'none'`） | `server/middleware/0-security-headers.ts`、`tests/unit/security-headers-middleware.spec.ts`、`curl-headers-after.log`、JSON `headers.after` 与修复后 38 文件/198 例测试、四矩阵视觉/a11y 通过 |
| 发布门禁口径 | 本轮无 push/发布/触发 release/打 tag；`release.yml` 仅 `workflow_dispatch` + 定时，无水合 push 触发；正式 Release 仍必须用户人工确认并完成 git log 审计；Code Scanning 404 与 Docker latest 未钉定为发布前待处理项；未发现 open high/critical Dependabot 告警 | `release.yml`、`gh` 查询、2026-12-25/26 新规则 |

## 2. Findings

### blocker

| ID | 严重级别 | 位置 | 期望 | 实际 | 证据 | 修复/处置 | 状态 |
|:---|:---|:---|:---|:---|:---|:---|:---|
| — | — | — | — | 未发现 open high/critical 告警或可确证的高危漏洞 | — | — | — |

### warning

| ID | 严重级别/CWE | 位置 | 期望 | 实际 | 证据 | 修复方向 | 状态 |
|:---|:---|:---|:---|:---|:---|:---|:---|
| SEC-W01 | moderate / CWE-693（防护机制缺失） | 生产 200 响应头（页面/API） | 基础安全头齐全 | 审计前 200 响应缺少 nosniff/frame/referrer 头（错误响应已有更严格头） | curl 前后对照；修复 `6b2e084`；Review Gate Pass；修复后 curl 输出见 `/tmp/opencode/weekly-2026-12-26/curl-headers-after.log` 与 JSON `headers.after` | 新增基础安全头中间件（不含 CSP），保留错误响应更严格头；已 curl 验证 | **verified**（`6b2e084`，修复后 curl + 单测 + 四矩阵/a11y） |
| SEC-W02 | governance / 审计策略未声明 | `AGENTS.md` | 声明 tier、externalExposure、cadence、evidencePath | 项目 `AGENTS.md` 无「审计策略」章节；按 audit-cadence 本仓公网+认证+订单应按 important/weekly，不能默认 normal；本轮按用户约束未改 AGENTS | `audit-cadence.md` §4；`AGENTS.md` 不含审计策略 | 需用户确认授权后在 `AGENTS.md` 补 `tier: important`、`externalExposure: public-web`、`securityCadence/uiCadence: weekly + release`、`evidencePath: artifacts/ui-audit/ + artifacts/security-audit/`（不可 AI 自改） | **deferred**（载体：用户授权后的 AGENTS 同步批次；不阻塞本次审计结论，但发布前应补或明确豁免） |
| SEC-W03 | moderate / 发布门禁数据源缺口 | GitHub Code Scanning | 可读取 open/dismissed 告警并纳入发布门禁 | API 返回 404 `no analysis found`（无 CodeQL/分析结果），按 gates §2.5 为 fail-closed，不能判为“无告警” | `gh-codescanning-open.json` | 启用 CodeQL/第三方 SARIF 上传或建立人工替代门禁并明确 fail-closed 处理；本轮不新增 workflow（需授权与 CI 验证） | **deferred**（后续 CI/发布门禁批次；正式发版前必须解决或用户书面确认） |
| SEC-W04 | moderate / 供应链可复现性（T2 既有） | `Dockerfile` | 基础镜像固定 digest、非 root、HEALTHCHECK | `caomeiyouren/alpine-nodejs:latest` 与 `alpine-nodejs-minimize:latest` 未固定 digest，无显式 `USER`/`HEALTHCHECK` | `Dockerfile`、T2 方案既有记录 | 在有 registry 可达环境固定 digest 并验证 amd64/arm64 + 容器启动冒烟/非 root/healthcheck | **deferred**（T2 已登记低优先项，本轮不扩大范围） |

### suggest

| ID | 位置 | 建议 | 状态 |
|:---|:---|:---|:---|
| SEC-S01 | `.github/workflows/test.yml` | 该 workflow 未显式声明 `permissions:`，建议补 `permissions: contents: read`（docker/release 已有显式权限）；本轮不改 workflow（无法在本地验证且禁止 push） | open |
| SEC-S02 | `scripts/testing/a11y-audit.mjs`、`visual-baseline.mjs` | 本地测试脚本继承完整环境并使用硬编码本地 JWT 占位密钥（非生产密钥）；建议后续对齐 `perf-budget.mjs` 的最小环境 + 随机本地密钥 | open |
| SEC-S03 | `server/api/afdian/webhook.post.ts`、`server/api/admin/webhook-logs.get.ts` | Webhook token 仍走 query（爱发电协议限制，已有 fail-closed/限流）；原始 webhook payload 含收件人姓名/电话/地址，存入 `WebhookLog` 并由管理员查看；建议在运维/合规裁定后增加保留周期或脱敏展示 | open |
| SEC-S04 | 部署/反代层 | HSTS 与 `Permissions-Policy` 建议在 HTTPS 终结层/反代配置（本地 HTTP 不设置 HSTS）；CSP 需结合 Nuxt 内联脚本/Auth0/OAuth 设计后再评估 | open |

## 3. 修复验证（D 类）

- 修复提交：`6b2e084 fix(security): 增加基础安全响应头`（2 文件 +46 行；Review Gate Pass，无 blocker/warning）。
- 修复前验证：审计前 curl `/login`、`/api/health` 200 响应不含 nosniff/x-frame/referrer。
- 修复后验证：curl `/login`、`/api/health`、`/api/auth/oauth-config` 200 响应均包含 `x-content-type-options: nosniff`、`x-frame-options: DENY`、`referrer-policy: strict-origin-when-cross-origin`；`/api/orders` 401 保留 `x-content-type-options`/`x-frame-options` 且错误头将 referrer 收紧为 `no-referrer`、CSP `script-src 'none'; frame-ancestors 'none'`。
- 负向/兼容性检查：未引入 CSP（避免 Nuxt inline script/Auth0/OAuth 兼容回归）；无 iframe 使用方；单元测试断言精确 headers 且不含 CSP；38 文件/198 例测试、ESLint/Stylelint/typecheck/build、a11y 68 扫描、四矩阵视觉均通过。
- 同类入口扫描：安全头中间件位于 `server/middleware/`，覆盖全部页面/API/静态/错误响应；未发现其他响应头设置冲突（错误响应更严格头优先/合并）。

## 4. 未覆盖边界与残余风险

- 未做渗透测试/真实公网扫描/真实第三方 OAuth/Auth0 提供商对接/生产数据库与密钥验证（本轮禁止真实数据/token、禁止生产 DB）。
- Docker 镜像未实际构建/启动（registry 可达性与发布需用户授权）；Code Scanning 未启用；正式发版未触发。
- 已知业务残余：`WebhookLog` PII 保留策略、Webhook token 查询参数兼容、AGENTS 审计策略声明、CI least-privilege 与 SHA 钉定、本地浏览器脚本环境隔离。
- **发布状态**：本轮不涉及 push/发布/触发 release/打 tag；**尚未触发 release**，正式发版需用户人工确认并按发布门禁完成 git log 审计与 SEC-W03/SEC-W04 处置确认。
