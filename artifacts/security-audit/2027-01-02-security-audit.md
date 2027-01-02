# 安全审计报告 — 2027-01-02 发布前检查

- 审计日期：2027-01-02
- 审计范围：afdian-linker（审计基线远端 `0c0ccd2`；本地安全修复 `ff06ddf` 未 push）；公开页面/API/Webhook/OAuth/Auth0/管理员路由、认证与会话、权限、输入校验、数据写入、日志/审计脱敏、密钥与配置、依赖/告警、发布门禁口径
- 数据来源：2027-01-02（UTC）GitHub API、本地源码/测试/构建产物、`pnpm audit`（npmjs registry）；未读取或打印真实密钥/token/生产数据
- 审计等级：按 `standards/audit-cadence.md` 本仓为公网 Web + 登录会话 + 订单支付敏感数据，适用 **important（weekly + release）**；`AGENTS.md` 仍未声明审计策略（SEC-W02，未授权修改 AGENTS）
- 结论：**Pass（含 1 项本地上游修复与 3 项发布前需用户确认/豁免的 deferred 项；无 blocker）**

## 1. 审计覆盖面与结果

| 维度 | 检查内容与结果 | 证据 |
|:---|:---|:---|
| 依赖漏洞 | 修复前 `pnpm audit` full/prod：2 条 glob（moderate `GHSA-ph72-6qx5-m2gq`、low `GHSA-w4g8-mp59-hhc3`）；本轮 override `glob ^14.0.6 → ^15.0.14`（解析 `glob@15.0.21`、`path-scurry@4.1.8`、`minimatch@11.0.33`，修复提交 `ff06ddf`）；修复后 full/prod **0 vulnerabilities / 0 advisories** | `/tmp/opencode/pre-release-2027-01-02/audit-full-after.json`、`audit-prod-after.json`、Review Gate Pass |
| Dependabot | 远端 open 2 条：`#368` glob moderate、`#373` glob low（2026-12-31 创建）；dismissed 0；本地修复提交待 push 后由平台重新评估关闭；无 high/critical | `gh api dependabot/alerts` |
| Code Scanning | API 返回 404 `no analysis found`（gh 另提示需 `admin:repo_hook` scope）；按 gates fail-closed，不能判定为“无告警”（SEC-W03） | `gh api code-scanning/alerts` |
| Secret Scanning | open 0；仓库 secret scanning 与 push protection 已启用（validity checks 未启用）；跟踪文件私钥/AWS Key/GitHub token 模式均 0；跟踪 env 仅 `.env.example` | `gh api secret-scanning/alerts`、`git grep`/`git ls-files` |
| 鉴权与会话 | 本次自 v1.6.0 以来运行时代码未改认证/会话/权限/订单路由（仅新增安全头中间件与 en-US 文案/视觉基线）；198 例测试（含 auth-security/order-lifecycle/关键 E2E）通过；管理员接口 `requireAdmin`、数据库会话、同源与限流边界保持 | `git diff --name-status v1.6.0..HEAD`、`vitest` |
| 响应头 | 生产构建实测 `/login`、`/api/health`、`/api/auth/oauth-config` 200 均带 `x-content-type-options: nosniff`、`x-frame-options: DENY`、`referrer-policy: strict-origin-when-cross-origin`；`/api/orders` 401 保留更严格 `referrer-policy: no-referrer` 与 `content-security-policy: script-src 'none'; frame-ancestors 'none'` | 本地 curl 实测（`curl-headers.log`；`server/middleware/0-security-headers.ts`） |
| 输入/边界/脱敏 | 既有 same-origin、dot-segments、限流、Webhook token fail-closed/256KB、OAuth state、审计递归脱敏逻辑未变，相关单测/集成测试通过 | 源码与测试 |
| 配置/发布门禁 | `release.yml` 仍仅 `workflow_dispatch` + 每周六定时，无 push 触发；push master 仅触发 Test 与 Publish Docker Image；未手动触发 release/tag/workflow_dispatch；仓库规则集（ruleset `9002957`）启用 `deletion`/`non_fast_forward`（无经典 branch protection、无必需状态检查）、open PR 0 | workflow 文件、`gh` 查询 |
| 定时发布事件 | 2027-01-02 12:02:45 UTC 定时 Release workflow（schedule，非本任务触发）在远端 `0c0ccd2` 启动（run `53294591242`）；为遵守“本次不发布/正式发布需用户再次授权”，已于 12:03 UTC 取消该 run；未产生 tag/Release，最新仍为 v1.6.0 | `gh run view 53294591242`（cancelled）、`gh release list`、`git ls-remote --tags` |

## 2. Findings

### blocker

无（无 open high/critical 告警；无高危可确证漏洞）。

### warning / deferred

| ID | 严重级别 | 位置 | 期望 | 实际 | 处置/状态 |
|:---|:---|:---|:---|:---|:---|
| SEC-W02 | governance | `AGENTS.md` | 声明 tier/externalExposure/cadence/evidencePath | 项目 AGENTS 无审计策略章节；按本仓应按 important/weekly | **deferred**（需用户授权后同步 AGENTS；发布前需用户确认/豁免） |
| SEC-W03 | moderate / 发布门禁数据源 | GitHub Code Scanning | 可读取 open 告警纳入发布门禁 | API 404 `no analysis found`，fail-closed | **deferred**（启用 CodeQL/SARIF 或书面豁免；发布前必须确认） |
| SEC-W04 | moderate / 供应链可复现性（已部分修复） | `Dockerfile` | 基础镜像固定 digest、非 root、HEALTHCHECK | 已固定 `26.15.1-alpine3.23` 版本标签、`USER 1000:1000`、HEALTHCHECK，CI amd64/arm64 构建通过；尚未钉不可变 digest | **partially fixed / deferred**（digest 固定待 Docker Hub 可达；发布前需确认可接受 tag 固定） |
| SEC-W05 | moderate + low | `pnpm` glob 依赖链 | 清除 glob GHSA 告警 | 本轮已通过 override `glob ^15.0.14`（15.0.21）修复，audit 0；本地提交 `ff06ddf`，未 push 故远端 Dependabot `#368/#373` 仍显示 open | **verified locally**（push 后复核平台关闭；若远端仍 open 需再核实） |

### suggest（既有保持项）

| ID | 位置 | 建议 | 状态 |
|:---|:---|:---|:---|
| SEC-S02 | `scripts/testing/a11y-audit.mjs`、`visual-baseline.mjs` | 对齐 `perf-budget.mjs` 的最小环境 + 随机本地密钥 | open |
| SEC-S03 | Webhook token/WebhookLog | token 查询参数受上游协议限制；WebhookLog 含收件人 PII，建议后续做保留期或脱敏展示 | open |
| SEC-S04 | 部署/反代层 | HSTS/`Permissions-Policy` 在 HTTPS 终结层配置；CSP 结合 Nuxt inline/Auth0/OAuth 后再评估 | open |

已关闭/完成项：SEC-W01 安全响应头（`ad18ea3`，本轮 curl 复验通过）；SEC-S01 test workflow 权限与 SHA 钉定（N2-1 已完成）。

## 3. 发布前门禁判断

- 高/严重告警：0；`pnpm audit` full/prod 0（本地上游修复已通过 Review Gate）。
- 需用户确认/豁免的 deferred 项：SEC-W02（AGENTS 审计策略）、SEC-W03（Code Scanning 404 fail-closed）、SEC-W04（Docker digest 仍未钉定，tag/非 root/HEALTHCHECK 已落地）。
- 本地提交 `ff06ddf` 与审计文档尚未 push；push master 会触发 Test 与 Publish Docker Image（自动镜像发布），按本轮要求需先获得用户确认；正式 Release 需另行人工授权并完成 git log 审计。
- **尚未发布**：最新 tag/Release 仍为 v1.6.0（2026-12-26）；未打 tag、未触发 release/npm/Docker 发布 workflow_dispatch。
