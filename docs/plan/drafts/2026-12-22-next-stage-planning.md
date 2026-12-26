# afdian-linker 下一阶段规划候选（草案，历史快照）

> 日期：2026-12-22
> 说明：T1–T4 均已收口；本文为 2026-12-22 历史盘点快照，不再代表最新现状。新的下一阶段规划评估见 [2026-12-26-next-stage-planning.md](./2026-12-26-next-stage-planning.md)（docs-only，待用户裁定）。
> 状态（原文保留）：**下一阶段规划候选草案（2026-12-22/23 用户已裁定：按 T1→T2→T3→T4 顺序推进；T1 安全加固与账号治理（含 better-auth 实际引入）与 T2 工程与发布治理已完成，T3/T4 待后续推进）**；2026-12-26 注：T3/T4 均已收口；见 [T1 方案](../2026-12-22-t1-security-better-auth-plan.md) 与 [T2 方案](../2026-12-23-t2-engineering-release-plan.md)
> 基线：`master` HEAD `f69b8c7`（与 `origin/master` 同步，工具链升级试点已推送；工作区干净）
> 近期已交付基线：caomei-ui 迁移 S0–S6 已推送（`3c0d6e7`）；Docker 原生多架构已推送（`2f356cc`）；工具链升级试点已推送（`f69b8c7`）
> 关联：[backlog](../backlog.md)、[todo](../todo.md)、[规划索引](../README.md)、[better-auth 评估](./2026-12-20-better-auth-migration-assessment.md)、[caomei-ui 迁移方案](../2026-12-20-caomei-ui-migration-plan.md)
> 说明：仓库当前无独立 `docs/plan/roadmap.md`，规划由 `todo.md`/`backlog.md`/`drafts/` 与索引构成；本文不新增 roadmap 文件，避免越权。
> 注：§2 现状盘点（含 `AGENTS.md` 旧版本/旧 UI 栈、CI 未跑单测、待授权等）为 `f69b8c7`（2026-12-22）历史快照；T1/T2 已完成，AGENTS/docs 同步、CI `pnpm test`、release 治理等均已落地，详见 T1/T2 方案。

## 1. 结论摘要

- **现状**：caomei-ui 迁移与旧 UI 栈移除已完成并验证；Docker 原生多架构构建已落地并在 CI 跑通；工具链首批升级已完成（Vitest 5 配对、TS 6.0.3、ESLint 10、Stylelint 18、overrides 清理），质量门与 18/18 视觉基线通过。当前主要债务集中在**认证/订单安全边界、CI 测试门禁缺失、发布与容器治理、AGENTS/docs 漂移、暗色/i18n 尚未启动**。
- **推荐下一阶段主线**：**T1 安全加固与账号治理（先做 T1a 不改架构/数据模型的 P0/P1 修复）**，并以 **T2 工程与发布治理（轻量并行）** 补齐 CI 测试、Docker 固定/发布流程与文档同步；**T4 数据迁移/认证集成测试/可访问性基线纳入 T1/T2 的验收前置**。
- **账号体系**：不在未裁定前直接启动 better-auth 全量迁移。先完成 T1a 局部安全修复；若业务需要 2FA/RBAC/多管理员/OAuth 多身份，再批准 better-auth 方案 A 隔离 PoC（3–6 人日），PoC 通过后再裁定是否进入方案 B（13–21 人日，见既有评估）。
- **暗色/i18n**：建议**后置**到安全与发布治理之后再排期；若业务明确以体验/国际化为优先，可改为 T2 + T3 组合，但需接受当前安全边界的已知风险。
- **待用户裁定**：主线取舍、订单服务端校验与邮箱验证/枚举策略、会话吊销/账号架构、是否允许数据模型变更/引入 better-auth PoC、暗色/国际化范围、Docker 发布策略、`AGENTS.md` 更新授权（见 §5）。

## 2. 现状盘点（已完成 / 遗留 / 待办）

### 2.1 已完成并已推送

| 事项 | 证据 | 状态/备注 |
|:---|:---|:---|
| caomei-ui 方案 B S0–S6 | [迁移方案](../2026-12-20-caomei-ui-migration-plan.md) §8–§14、[todo](../todo.md) S0–S6、`f69b8c7` 前提交 `3c0d6e7` | 全页面/布局迁至 caomei-ui；Vuetify/PrimeVue/`@mdi/font`/`primeicons` 引用清零；视觉 18/18 PASS |
| 视觉基线体系 | [tests/visual/README.md](../../../tests/visual/README.md)、`scripts/testing/visual-baseline.mjs` | 18 张基线（浅色桌面 17 + `login-mobile` 1）；已接入本地质量门，不在 CI 自动执行 |
| Docker 原生多架构 | `.github/workflows/docker.yml`、`.github/workflows/release.yml`、迁移方案 §14 | `ubuntu-latest`（amd64）/`ubuntu-24.04-arm`（arm64）原生构建；push-by-digest + artifact + `imagetools create` 合并；CI run `51058705945` 三仓库 9 tags 成功 |
| 工具链首批升级 | `package.json`、`pnpm-workspace.yaml`、`tsconfig.json`、提交 `9ca2f0d..f69b8c7` | Vitest 5.1.2 + `@vitest/coverage-v8` 5.1.2；TS 6.0.3（TS7 暂缓）；ESLint 10.17.0 + `eslint-config-cmyr` 3.0.0 + `@nuxt/eslint` 1.17.0 + `eslint-plugin-vue` 10.14.0；Stylelint 18.2.0；Node engines `^22.22.2 || ^24.15.0 || >=26.0.0` |
| 质量与 CI 当前状态 | `pnpm test`（10 文件/54 例）、`pnpm test:coverage`、`pnpm build`、`pnpm test:visual`；GitHub Actions 最近 push 全绿 | 本地质量门全通过；CI `Test`/`Publish Docker Image`/`Run TODO to Issue` 均成功 |

### 2.2 遗留与待办（带证据、优先级、风险）

> 优先级：P0 = 发布/安全阻断；P1 = 下一阶段高优先；P2 = 规划级改进；P3 = 后置/低优先。工作量为规划级估算，实施前需另立切片核实。

| 领域 | 事项与证据 | 优先级/风险 | 说明 |
|:---|:---|:---|:---|
| 文档/治理 | `AGENTS.md:7-9` 仍写 Nuxt 4.6.4 + Vue 3.5.46 + Vuetify/PrimeVue“迁移中”；实际已 Nuxt 4.7.1、Vue 3.5.48、caomei-ui 1.9.0 且 S6 已移除旧栈；`docs/plan/todo.md` 的“跳过/待确认”仍含“push、发布未获授权”等历史措辞 | P1（认知/协作风险） | 修改 `AGENTS.md` 需用户明确授权；同步 docs 指针不改变运行行为 |
| 安全/订单 | `server/api/orders/create.post.ts:11-20,28-58`：`amount`、`planId`、`channelPlanId`、`month`、`productType`、`channel` 均来自客户端；未读取/校验 `Plan`；先保存订单再校验支付渠道（不支持的 channel 会留下 pending 订单）；`planId` 未校验 UUID/存在性 | **P0（支付/数据完整性）**：可篡改订单金额/方案参数、产生无效订单 | 应由服务端按 `planId` 读取启用方案并派生金额/渠道/月数/商品类型；先校验渠道再落库；需兼容历史方案与未启用方案策略 |
| 安全/认证 | `server/api/auth/login.post.ts:28-40`：用户不存在返回 401 无 message，密码错误返回 401 `message: '密码错误'`；`register.post.ts:25-28` 直接返回“用户名或邮箱已被占用”；`forgot-password.post.ts:20-26` 文案统一但 `sendResetPasswordEmail` 同步执行（`server/utils/email.ts:34-49` SMTP verify/发信耗时） | P1（用户名/邮箱枚举与时序侧信道） | 登录/注册响应与时序统一；忘记密码可异步/统一延迟与返回 |
| 安全/邮箱验证 | `login.post.ts:57-61`、`auth0-login.post.ts:151-155` 返回 `requireEmailVerification: user.emailVerified`（语义反向）；`pages/login.vue:247-274` 只检查 `initialPassword`，忽略该字段；`forgot-password.post.ts:21` 仅已验证邮箱可重置；`auth0-login.post.ts:88-144`、`oauth-callback.get.ts:74-126` 已对未验证邮箱绑定做防护 | P1（未验证邮箱账号仍可正常登录/使用；字段语义误导） | 需裁定是否强制邮箱验证后才能登录/下单；修正返回语义与前端提示；保留第三方已验证邮箱绑定保护 |
| 安全/会话 | `server/api/auth/logout.post.ts:4-13` 仅删除 Cookie；`server/utils/session.ts:21-32,45-56,62-74` JWT 24h，仅改密/重置写 `session_revoked_at`；无服务端会话表、无 `jti`/全端会话管理 | P1（登出后旧 JWT 在 24h 内仍有效；盗取 token 无法立即失效） | 需先裁定会话吊销方案（Redis denylist/用户 tokenVersion/会话表；无 Redis 的实例内降级影响） |
| 安全/权限 | `server/middleware/auth.ts:48-55`、`server/utils/auth.ts:20-28` 只信任 JWT 内 `role`；`server/entities/user.ts:19-71` 无封禁/禁用/角色变更管理；`server/api/admin/*` 只有查询/改方案/清理/同步等，无改角色/封禁/删除/审计 API；无 2FA/多管理员 | P1/P2（角色/状态变更不生效；缺少账号生命周期与审计） | 局部修复可先每次鉴权校验用户存在/角色/状态；完整 RBAC/封禁/审计/2FA 属账号治理范围，需决定自研或 better-auth |
| 安全/CSRF | `assertSameOrigin` 仅在 6 个认证写接口调用（`server/api/auth/{login,register,forgot-password,reset-password,change-password,auth0-login}.post.ts`）；`orders/create`、`user/nickname`、`user/email`、`admin/plans/*`、`afdian/sync`、`admin/orders/expire`、`admin/verification-codes/cleanup`、`logout` 等写接口未调用；登录 Cookie `sameSite=strict`（`session.ts:36-41`）提供基础缓解 | P2（纵深防御不足/非浏览器 API 语义不明） | 对全部状态变更接口统一同源策略；注意兼容外部 API 客户端（无 Origin/Sec-Fetch-Site）与 CORS |
| 安全/限流与口令 | `server/middleware/0-limit.ts:6-43`：认证接口 10 次/分钟/IP/path（注释写 5）；无按账号锁定/退避；`server/utils/rate-limit.ts:47-56` 无 `REDIS_URL` 时仅进程内 LRU（多实例失效）；注册/改密/重置最小密码 6 位（`register.post.ts:13`、`change-password.post.ts:11`、`reset-password.post.ts:14`）；bcrypt cost 10；无 2FA | P1/P2（暴力破解/撞库/多实例绕过） | 需统一认证限流、按账号+IP、Redis 部署要求，评估密码策略；不滥用登录阻断体验 |
| 安全/Webhook/密钥 | `server/api/afdian/webhook.post.ts:44-53` 只校验 query `webhookToken`（常量时间比较，fail-closed）；`server/utils/channels/afdian.ts:49-61` 的 Afdian `sign` 校验无调用方；`verifyApiKey` 简单等值（`server/utils/auth.ts:41-49`）、cron `!==`（`server/api/cron/index.ts:7-13`）；`JWT_SECRET` 无启动 fail-fast 校验 | P2/P3（token 经 URL 泄露风险、网关日志；API Key/cron 非恒定时间） | 评估改 header/签名校验与配置启动校验；保留当前 token fail-closed 行为 |
| 安全/第三方登录 | Auth0 JWT 校验（`auth0-login.post.ts:38-61`：RS256/audience/issuer/JWKS）与已验证邮箱绑定保护、OAuth state cookie+缓存校验（`oauth-callback.get.ts:28-44`）实现良好；但 `auth0Id`/`oauthId` 单列（`user.ts:67-71`），无多身份/解绑/合并；`docker-compose.yml` 未映射 Auth0 服务端/第三方环境变量 | P2/P3（账号多身份能力/部署配置一致性） | 如需多身份/解绑或改 IdP，纳入账号治理裁定 |
| 数据/迁移 | `server/utils/database.ts:18-34` 仅非生产 `synchronize`；生产无迁移目录/版本化 schema；`entityPrefix` 默认 `afdian_`；订单/用户/验证码表关系变更需人工 SQL | P1（任何账号/审计/会话数据模型变更的回滚与演练风险） | T1/T2 前置或并行补最小迁移流程（备份、dry-run、回滚）；不在本轮改代码 |
| 测试/CI | 单测 10 文件/54 例（`tests/unit/*`、`tests/e2e/api-index.spec.ts`）；覆盖报告仅 232 statements/74.56%（被测试加载的 server 子集，不代表全仓）；`tests/` 无 login/logout/register/orders-create/admin 集成测试；`.github/workflows/test.yml` 仅 `pnpm i`、typecheck、lint、build，**未运行 `pnpm test`**；Docker workflow 的 Test job 同样未跑单测；视觉脚本不在 CI | **P1（回归风险/门禁缺口）** | 优先把 `pnpm test` 加入 CI；再评估视觉/集成测试接入；补认证/订单 API 回归 |
| 体验/暗色 i18n | `nuxt.config.ts:100-104` `caomeiUI.darkMode=false`；`app.vue:3` 固定 `locale="zh-CN"`；页面/组件/布局大量硬编码中文（无 i18n 依赖/语言切换）；视觉基线仅浅色 1440×900 + `login-mobile`；`tests/visual/README.md` 明确未覆盖暗色/i18n/移动端全量/弹窗展开态等，另无 axe/WCAG 自动化 | P2/P3（体验/未来需求；当前无阻塞） | 用户已裁定后置；若启动建议拆分暗色与 i18n 两批，并扩展视觉/axe/a11y 验收 |
| 可访问性/移动/性能 | 现有 S3–S5 浏览器探针覆盖认证/表单/响应式无溢出，但无 axe/WCAG 自动化、无全量移动端/平板交互、无性能预算；仅 `login-mobile` 固定视觉移动基线 | P2/P3（质量基线不完整） | 纳入 T4 横切验收或 T3 前置；先建立基线审计再改 UI |
| Docker/发布治理 | `Dockerfile:1-2` 基础镜像 `caomeiyouren/alpine-nodejs:latest` / `alpine-nodejs-minimize:latest` 未固定版本/digest，无显式 `USER`/`HEALTHCHECK`（需构建验证实际运行用户）；`release.yml` 定时运行无新 tag 时可能按旧 HEAD tag 重建 `latest`（既有行为）；Docker Hub README 同步仅在 `docker.yml`；`.github/workflows/test.yml`/`todo.yml` 的 Actions 仍使用 `@v7`/`@v6` 版本钉定（符合全局规范，钉完整 SHA 属可选加固建议） | P2（可复现性/发布误触/供应链）；发布策略需裁定 | 原生多架构本身已验证成功；Dockerfile/发布策略为治理项，不阻塞当前运行 |
| 依赖/工具链遗留 | `minimumReleaseAgeExclude` 现含 `caomei-ui@1.9.0` 与 pnpm 自动写入的 `eslint-plugin-vue@10.14.0`（后者待 24h 窗口后复查移除）；lock 重解析引入约 203 个传递包变化；`@typescript-eslint 8.69/8.76`、`@stylistic 5.10/6.1` 双实例；TS 7/`@sentry/nuxt 11`/`ioredis 6`/`sass 2`/`typeorm 1`/`commitlint-config-cmyr 2` 暂缓 | P3（工具链后续批次） | 见工具链试点汇报；不扩大本阶段范围 |
| caomei-ui 上游/本地缺口 | 1.9.0 已交付 Select/AutoComplete `required`、Dialog `maximizable`、`registerLocale` 等；残余 N2 `Switch loading`（本地 `plans.vue:109-120` disabled+spinner 绕过）、N3 `Textarea counter`（本地 `checkout.vue:102-115` 自带计数）、N4 `ProgressSpinner` 任意 size（本地 CSS 变量，`auth0-callback.vue:127-131` 等）、N10 Dialog busy / N11 Toast 去重（文档 recipe/本地处理）；N13 reduced-motion 与 N7 DataTable 修复在 1.9.0 之后提交、待后续版本发布（上游证据：`caomei-ui/docs/plan/backlog.md`、`caomei-ui/docs/design/governance/2026-12-21-phase67-m3-2-downstream-1.9.0-feedback.md`；本仓只读引用）；未接入 caomei-ui Downstream Compat 矩阵 | P3（无阻塞缺陷） | 本仓无长期桥接层；后续随 caomei-ui 补丁版本复测即可 |

### 2.3 本轮只读盘点边界

- 未执行依赖安装、构建、浏览器回归或运行时代码修改；上述证据来自源码/文档/已有日志核对。
- 源码行号以 `f69b8c7` 为准，实施前需重新核对；工作量估算为规划级，不含评审/等待/发布窗口。

## 3. 候选主题与组合

### 3.1 候选主题

| 主题 | 范围（候选） | 验收口径 | 依赖/前置 | 估算 | 风险与回滚 |
|:---|:---|:---|:---|:---|:---|
| **T1 安全加固与账号治理**（推荐主线） | **T1a（先做）**：订单服务端方案/金额/渠道校验；统一登录/注册/忘记密码响应与枚举/时序；修正邮箱验证语义并明确是否强制验证；登出/改密/重置会话吊销一致性；JWT role/用户存在与状态校验；全写接口 SameOrigin 覆盖；认证限流/账号退避/密码/Webhook token 与配置 fail-fast；补认证/订单集成测试。**T1b（待裁定）**：RBAC/审计/2FA/封禁/多管理员；better-auth 方案 A PoC（3–6 人日）或局部自研扩展 | T1a：上述问题有回归测试；篡改订单/未验证/跨站/登出旧会话等恶意用例按预期拒绝；现有用户与订单流程不回归；质量门/视觉通过。T1b：先 PoC 报告/明确权限矩阵与数据迁移回滚演练 | T1a 尽量不改数据模型（会话吊销若采用 Redis denylist 可零 schema 变更；tokenVersion/会话表需先裁定）；T1b 需裁定是否允许数据模型变更/新依赖/迁移体系 | T1a 4–7 人日（S/M）；T1b 自研局部扩展 5–10 人日，better-auth A 3–6、B 13–21 人日 | 风险：校验过严影响历史订单/渠道、强制邮箱验证影响存量用户、会话吊销影响多实例/未配 Redis、接口变化影响第三方脚本。回滚：按修复批次独立提交/可回滚；保留旧订单兼容读取；吊销开关/Redis 配置可降级并记录影响 |
| **T2 工程与发布治理**（轻量并行） | 补充 CI `pnpm test`（并评估 coverage/视觉门禁）；同步 AGENTS 现状（需授权）与 docs 指针；Docker 基础镜像固定/非 root/healthcheck 验证；release 定时无新 tag 不重建/不覆盖 `latest`；统一 README 同步策略；test/todo workflow Actions 钉 SHA；清理 `minimumReleaseAgeExclude`/双实例/依赖后续批次 | 新 CI 在 PR/push 跑测试并可见结果；AGENTS/README/docs 与代码/版本一致；Docker 镜像可复现、非 root（如采用）并完成一次实际容器启动冒烟；发布 workflow 不含空发布误构建 | 需要明确 `AGENTS.md` 修改授权；Docker 基础镜像选择/registry 可达性；视觉/集成测试纳入 CI 的成本评估 | 3–6 人日（M） | 风险：CI 增加耗时/浏览器依赖失败、Docker base 固定需验证 arm64/amd64、发布行为调整影响运维习惯。回滚：workflow/镜像配置按提交回退；镜像保留既有 tag/多架构 digest；CI 子步骤可独立停用 |
| **T3 暗色模式与 i18n**（体验线，建议后置） | 暗色主题 provider/token/系统偏好/SSR 无闪烁/对比度检查；i18n 架构、文案抽取、日期/货币/邮件/API 错误、语言切换与路由持久化、测试与视觉基线扩展（浅/暗） | 明暗主题可切换且无闪烁/溢出；至少支持用户裁定的语言集；文案/日期/货币/邮件本地化；axe/对比度与视觉基线（含暗色）通过；默认语言与 SEO 可回退 | 依赖 caomei-ui 主题/`registerLocale` 能力（1.9.0 已支持）；需先确定语言范围/路由方案；建议在 T1/T2 稳定后 | 暗色 4–6 人日；i18n 8–14 人日；含视觉/axe 回归合计约 12–20 人日（L） | 风险：全站文案改动面大、SSR/水合与日期/货币细节、视觉基线大量更新、翻译质量；回滚：保持 zh-CN 默认与暗色关闭开关，按页面分批提取，可回退语言包/主题 CSS |
| **T4 数据与测试/可访问性基线**（横切） | 最小编号式数据库迁移流程与备份/回滚演练；认证/订单 API 集成测试与关键 E2E；axe/WCAG 自动化、移动端/平板交互与暗色基线；性能预算与观测/审计日志基线 | 生产 schema 变更可通过版本化迁移演练回滚；认证/订单恶意与正常路径测试入 CI；a11y/移动端/暗色检查有可复现日志与阈值 | 与 T1/T2 并行；T3 启动前需先有暗色/多语言基线；数据库迁移需先裁定生产备份/变更窗口 | 5–10 人日（M），后续持续维护 | 风险：迁移脚本与现有同步/手工 schema 冲突、CI 浏览器资源开销、测试维护成本。回滚：迁移先 dry-run/备份；测试/检查先 warning 后阻断；独立提交可回退 |

### 3.2 可选组合

| 组合 | 内容 | 估算 | 适用场景/评价 |
|:---|:---|:---|:---|
| **组合 A（推荐）** | T1a 安全加固为主 + T2 工程/发布治理并行 + T4 中与 T1/T2 直接相关的最小测试/迁移前置；T3 后置；T1b 在 T1a 后按需求裁定 | 约 10–18 人日（不含 T1b） | 先止损安全与门禁缺口，保持迁移/工具链稳定；风险最低、可分批交付 |
| 组合 B | 仅 T2（工程/发布治理）先做，安全修复排后 | 3–6 人日 | 适合优先处理 CI/AGENTS/Docker；但订单信任、登出、邮箱验证、枚举等 P0/P1 仍暴露，不作为推荐默认 |
| 组合 C | T1a + T2 + T4 扩展 + T1b（局部 RBAC/审计/2FA 或 better-auth A/B） | 约 20–35 人日（视 T1b 选择） | 适合确认需要账号体系升级/多管理员/2FA/审计；先在 T1a 后做 PoC/权限矩阵再确认 B |
| 组合 D | T2 + T3（暗色/i18n 体验优先） | 约 15–26 人日 | 适合业务明确以国际化/暗色为近期目标；需接受安全加固延后，建议至少先做 T1a 的订单与认证快速修复 |

## 4. 推荐方案与推进顺序

### 4.1 推荐：组合 A（安全主线 + 工程治理并行）

1. **T1a-1 订单信任边界**：`orders/create` 服务端按 `planId` 读取启用方案与服务端派生金额/渠道/月数/商品类型；先校验支付渠道与方案再落库；补订单创建/篡改回归测试（最高优先，P0）。
2. **T1a-2 认证语义与枚举**：统一登录/注册/忘记密码的失败文案/状态/时序；修正 `requireEmailVerification` 语义并明确未验证邮箱登录/下单策略；补 auth 集成测试。
3. **T1a-3 会话与权限**：落地登出吊销与改密/重置一致化（先裁定 Redis/denylist/tokenVersion 方案）；鉴权时校验用户存在/角色/状态；补多实例/无 Redis 降级测试。
4. **T1a-4 边界加固**：所有状态变更接口统一 SameOrigin；认证限流按账号/IP 与密码策略评估；Webhook 配置/签名与密钥启动校验；记录部署前置。
5. **T2-1 工程门禁**：CI 运行 `pnpm test`（并评估视觉/集成）；同步 `AGENTS.md`（需授权）与 docs；清理工具链遗留与 Docker/release 治理项。
6. **决策门 T1b**：T1a 通过后按是否出现 2FA/RBAC/多管理员/OAuth 多身份需求，决定局部自研扩展或 better-auth A PoC；不在 T1a 前启动 B。
7. **T3 后置**：暗色/i18n 在 T1/T2 稳定后按组合 C/D 裁定排期；启动前先补 T4 的暗色/多语言测试基线。

### 4.2 为什么安全作为下一阶段主线

- 当前存在 P0/P1 可被利用或直接影响支付/账号安全的问题（客户端订单金额/方案信任、未验证邮箱可登录且语义反向、登出旧 JWT 仍有效、登录枚举、无账号状态校验），修复周期短于账号体系重构且不需要先做数据迁移。
- better-auth 全量迁移（13–21 人日）成本高、无官方 TypeORM 适配、需替换认证/前端/邮件/Auth0 与数据迁移；应先以低风险局部修复消除当前安全缺口，再用 PoC 验证长期架构收益。
- 暗色/i18n 属于体验增强，当前无明确阻塞；Docker 原生多架构已解决主要构建痛点，剩余为发布治理，适合轻量并行。

## 5. 待用户裁定

1. **下一阶段主线**：是否采用组合 A（T1a 安全加固 + T2 工程治理并行、T3 后置）？或选择组合 B/C/D。
2. **T1a 范围与兼容策略**：是否批准服务端订单金额/方案校验、统一登录枚举响应、按裁定策略强制邮箱验证（是否给存量未验证用户过渡期）、全写接口同源校验？
3. **会话吊销与账号架构**：登出吊销采用 Redis denylist / tokenVersion / 自研会话表中的哪种（是否接受新增字段/表）？是否启动 better-auth 方案 A PoC（3–6 人日）或仅做 T1b 局部 RBAC/审计/2FA/封禁？
4. **安全治理能力范围**：2FA、RBAC 细粒度权限、多管理员、封禁/删除、审计日志、OAuth 多身份/解绑/合并，哪些是近期必须项、哪些继续候选？
5. **暗色/i18n 范围**：是否确认后置到 T1/T2 之后？若启动，首批语言（如 zh-CN + en-US）、路由/SEO 策略、暗色与 i18n 是否同批；
6. **Docker 发布策略**：基础镜像固定到何种 tag/digest、是否采用非 root/healthcheck、release 定时无新 tag 时是否禁止重建、Docker Hub README 同步是否统一到两类镜像构建；
7. **AGENTS.md 更新授权**：是否授权同步项目现状（Nuxt 4.7.1/Vue 3.5.48/caomei-ui 1.9.0、工具链版本、S6 已移除旧栈、已完成推送状态、Node engines）与 docs/plan 指针；
8. **推进方式与预算**：先按 T1a+T2 分批实施（每批独立 Review Gate/质量门/提交），还是先做 PoC/预算评估；本轮仅规划，待确认后另行立项。

## 6. 可推广经验与阻塞

- **可推广经验**：迁移/升级类工作应先固化视觉基线、CI 质量门与候选池边界；ESLint 10/config 3 升级需同步 Node engines、ESM 配置与父级定向 overrides；TS 6 需处理 `moduleResolution=node10`；Vitest 5 需配对 coverage 并接入 CI；安全盘点应按“信任边界（客户端输入→服务端事实源）+ 会话生命周期 + 配置/部署一致性”留源码证据。
- **当前阻塞**：`AGENTS.md` 更新需授权；生产无迁移体系使账号/审计类数据模型变更风险高；better-auth 无官方 TypeORM 适配且 Auth0/旧 bcrypt/订单 userId 兼容需 PoC；`minimumReleaseAgeExclude` 待窗口解除；CI 未跑单测/视觉；视觉基线未覆盖暗色/i18n/全量移动端/a11y。
- **未覆盖/边界**：本轮仅文档盘点，未执行代码修改、依赖安装、构建或运行扫描；文中“page 行号/接口行为”为 `f69b8c7` 只读快照，实施前需复核；工作量人日为规划级估算，非承诺排期。

## 7. 相关链接

- [规划索引](../README.md)
- [当前待办（S0–S6 已完成）](../todo.md)
- [候选池](../backlog.md)
- [better-auth 迁移可行性评估](./2026-12-20-better-auth-migration-assessment.md)
- [caomei-ui 迁移实施方案](../2026-12-20-caomei-ui-migration-plan.md)
- [视觉基线与脚本说明](../../../tests/visual/README.md)
