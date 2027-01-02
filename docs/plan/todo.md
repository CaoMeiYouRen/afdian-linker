# afdian-linker 规划待办（当前阶段与切片）

> 本文件登记用户已批准启动的迁移阶段；阶段 0、S1、S2、S3、S4、S5 与 S6 均已完成，**caomei-ui 迁移已收口**；Docker 原生多架构与工具链首批升级已推送。
> **T1 安全加固与账号治理（2026-12-22 用户裁定）与 T2 工程与发布治理（2026-12-23 用户裁定）已完成**；用户裁定顺序为 T1→T2→T3→T4，**T3 暗色/i18n 方案用户 2026-12-23 已确认（先暗色后 i18n，其余 10 项按推荐执行）；T3 Phase D 暗色模式（D1–D4）与 i18n I1–I8b 已全部完成（T3 收口；en 人工审校已登记）；**T4 已于 2026-12-24 获用户授权启动并完成全部切片（T4a/T4b/T4c/T4d 已完成，T4 收口；生产 DB 窗口/发版/外部观测服务等人工项保留）；2026-12-25 完成认证页 UI 补丁；2026-12-26 用户选择组合 A（N2+N4）并立项，当前阶段见 [N2+N4 实施方案](./2026-12-26-n2-engineering-n4-i18n-plan.md)****。
> 详情见 [T1 方案](./2026-12-22-t1-security-better-auth-plan.md)、[T2 方案](./2026-12-23-t2-engineering-release-plan.md)、[技术栈文档](../tech-stack.md)。
> 当前用户裁定：按方案 B 渐进迁移到 caomei-ui，最终移除 Vuetify 与 PrimeVue（已完成收口）；暗色/i18n 后置。
> 下一阶段规划草案见 [2026-12-22-next-stage-planning.md](./drafts/2026-12-22-next-stage-planning.md)；T1/T2 已实施，T3 方案 [2026-12-23-t3-dark-i18n-plan.md](./drafts/2026-12-23-t3-dark-i18n-plan.md) 已确认，Phase D 暗色模式与 i18n I1–I8b 已全部完成（T3 收口）；T4 已于 2026-12-24 获用户授权启动并完成 T4a–T4d（T4 收口），方案见 [T4 实施方案](./2026-12-24-t4-testing-a11y-baseline-plan.md)。

## 已完成切片

### 阶段 0 — 方案落地 + 迁移前视觉基线 + 必要 AI 基建

状态：**已完成**；范围仅文档/视觉基线/AI 基建，未改运行代码/配置/依赖。

- [x] 核对 git 状态/基线：`master` HEAD `b5c0a80`（阶段 0 开始前；本地 `origin/master` 引用 `ede9959`，远端 `ls-remote` HEAD 为 `8281b3a`；未 push/fetch/pull）
- [x] 落档方案 B 详细实施方案（依赖升级、Nuxt 模块/主题、PrimeVue Toast 路线、逐页迁移顺序、桥接移除条件、验收/测试/视觉策略、风险与回滚）
- [x] 建立迁移前视觉基线：`tests/visual/` 脚本 + 18 张基线图 + 说明；真实 Chromium 截图；update 后连续两次 compare 全 PASS（diffPixels=0）
- [x] 最小 AI 基建：项目 `AGENTS.md`（仅项目差异/迁移约束/验证与证据路径）；不复制全局规范正文、不新建冗余 `docs/standards` 副本
- [x] 文档索引/Backlog 同步：`docs/plan/README.md`、`docs/plan/backlog.md`、`docs/README.md`
- [x] 文档门禁/质量门（lint-md、相对链接、test、lint）+ 独立 Review Gate Pass + 本地中文提交（未 push）

### S1 — 依赖与 caomei-ui 1.9.0 基座接入（2026-12-21）

状态：**已完成**；未迁移页面，未移除 Vuetify/PrimeVue；详情见方案 §8。

- [x] `package.json` 升级 `engines.node >=22`；新增 `caomei-ui@^1.9.0`、`@lucide/vue@^1.94.0`，更新 lockfile 与 `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude`
- [x] 接入 `caomei-ui/nuxt`（`prefix: 'Caomei'`、`darkMode: false`、`injectStyles: true`）与 `app.vue` 的 `CaomeiConfigProvider`/`CaomeiToastProvider`，保留现有 PrimeVue `<Toast />`
- [x] 主题 token 落在 `assets/caomei-theme.css`（主色/语义色/圆角/字体）；不使用 `caomeiUI.theme` 生成虚拟 CSS（dev 下 404），见方案 §8
- [x] PrimeVue 共存隔离：`modules/caomei-ui-coexistence.ts` 过滤 caomei-ui 自动导入的 `useToast`/`useConfirm`，保留 PrimeVue 自动导入；单测 5 例；S6 移除 PrimeVue 后删除该模块
- [x] 验证：typecheck、lint、test（11 文件/59 例）、build、stylelint；视觉基线重跑 18/18 PASS、diffPixels=0（未更新基线）；生产构建与 dev server 真实浏览器无报错，PrimeVue Toast 仍可用
- [x] 文档同步、独立 Review Gate Pass、本地中文提交（未 push）

### S2 — 登录页试点迁移（2026-12-21）

状态：**已完成**；仅迁移登录页与 blank 布局，未迁移其他页面、未移除 Vuetify/PrimeVue；详情见方案 §9。

- [x] `pages/login.vue` 迁移为 caomei-ui `Card/Form/FormItem/Input/Password/Button` + 显式 `useToast`（caomei）+ `@lucide/vue` 图标；保留登录/鉴权 API、Auth0/OAuth 配置读取与跳转逻辑；清理本页 Vuetify/PrimeVue 引用与 `responsive.scss`
- [x] `layouts/blank.vue` 迁移为 `CaomeiProgressSpinner` + 语义布局容器；保留 `useUserStore().fetchUserInfo()`；移除未使用的 PrimeVue `useToast` 与 Vuetify 布局/进度组件
- [x] 核对 `app.vue`：S1 已挂载 `CaomeiConfigProvider`/`CaomeiToastProvider` 并保留 PrimeVue `<Toast />`，S2 无需追加改动
- [x] 视觉脚本同步：登录流程改用 `input[name="username"/"password"]` 与 `.caomei-toast` 等待；不再依赖登录页已移除的 Vuetify/PrimeVue DOM；其他未迁移页面的选择器保持不变
- [x] 视觉基线归因更新：仅更新 `login.png`、`login-mobile.png`；其他 16 张未更新；全量比对连续两次 18/18 PASS（`orders-dialog` 96px 在阈值 100px 内，归因见方案 §9.2）
- [x] 真实浏览器交互验证（Chromium 1259，生产 `.output`）：必填校验/错误清除、密码显隐、回车提交、loading（`aria-busy`/禁用/ spinner）、caomei Toast success/warning/danger、跳转 `/` 与 `/change-password`、401 失败停留、OAuth 条件按钮；1280×720/768×1024/390×844/320×640 无横向溢出；各流程无 `pageerror`，成功流程/探针无 `console.error`（失败流程保留既有 `console.error` 日志）
- [x] 工程前置核验：`engines.node >=22`、CI `node-version: lts/*`、caomei-ui 要求 Node>=22；本地 Docker 缓存基础镜像 `caomeiyouren/alpine-nodejs:latest` Node `v24.18.1`；arm64/QEMU 构建超时风险仅记录，不扩范围优化
- [x] 质量门、文档同步、独立 Review Gate Pass（无 blocker）、本地中文提交（未 push；批 1 `6ae6de0` + 文档批次）

### S3 — 认证页面迁移（2026-12-21）

状态：**已完成**；迁移 7 个认证页面与新增项目级 `AuthPageCard` 布局组件；未迁移用户/后台页面，未移除 Vuetify/PrimeVue；详情见方案 §10。

- [x] 新增 `components/auth-page-card.vue`（项目自有渐变容器/卡片/标题布局，基于 caomei-ui，不是 Vuetify→caomei 桥接层）；`app.vue` 补充 `CaomeiTooltipProvider`（tooltip 共享配置；无额外 DOM）
- [x] `pages/register.vue`：迁移为 `AuthPageCard` + `CaomeiForm/FormItem/Input/Password/Button/Tooltip`；保留用户名/昵称/邮箱/密码/确认密码校验与 `/api/auth/register` 请求体；Tooltip 使用 caomei；Toast 使用显式 caomei `useToast`
- [x] `pages/forgot-password.vue`、`pages/reset-password.vue`：迁移为 caomei 表单/密码/按钮/Toast；保留 `/api/auth/forgot-password`、`/api/auth/reset-password` 请求与跳转；清理 Vuetify/PrimeVue/`responsive.scss`
- [x] `pages/change-password.vue`：迁移为 `CaomeiCard/Divider/Form/Password/Button/Tooltip` + caomei Toast；保留默认布局（S4 再迁移）与 `/api/auth/change-password` 逻辑
- [x] `pages/email-verify.vue`、`pages/oauth-callback.vue`、`pages/auth0-callback.vue`：迁移为 `CaomeiResult`/`CaomeiProgressSpinner` + caomei Toast；保留邮箱验证状态、OAuth/Auth0 回调与定时跳转逻辑（OAuth 回调 route 读取移至 setup 顶层以稳定注入）
- [x] 视觉基线：更新前仅 `register`/`forgot-password`/`reset-password` 超出阈值，其余 15 张通过；仅更新这 3 张并记录归因（见方案 §10.2/视觉 README）；全量连续两次 18/18 PASS（`orders-dialog` 96px ≤100px 阈值未更新）
- [x] 真实浏览器交互验证（Chromium 1259，生产 `.output`，日志 `/tmp/opencode/s3-auth-interaction2.log`）：7 个页面校验/错误/loading/Toast/跳转/API 请求体、注册 tooltip、修改密码路由、邮箱验证/OAuth/Auth0 回调成功与失败分支、4 个视口公开认证页无溢出 + 390 宽度修改密码/回调页无溢出；无 pageerror（register 失败分支沿用既有 console.error 日志）
- [x] 质量门、文档同步、独立 Review Gate Pass（无 blocker）、本地中文提交（未 push；批 1 `68b2e74`、批 2 `98874ee`、批 3 `4212c3f` + 文档批次）

### S4 — 应用壳与用户页迁移（2026-12-21）

状态：**已完成**；迁移默认布局与 6 个用户页，未迁移 5 个 admin 页，未移除 Vuetify/PrimeVue；详情见方案 §11。

- [x] `layouts/default.vue` 迁移为自建 AppShell（侧栏导航/顶部栏/移动端遮罩抽屉/shield 路由高亮）+ `@lucide/vue` 图标 + caomei Toast 登出；loading 用 `CaomeiProgressSpinner`；保留 `fetchUserInfo`/登出逻辑与导航路径
- [x] `pages/index.vue`、`pages/about.vue`、`pages/checkout.vue`、`pages/orders/index.vue`、`pages/orders/[id].vue`、`pages/profile.vue` 迁移为 caomei Card/Button/Form/Input/Textarea/DataTable/Tag/Tooltip/Dialog/Alert/Skeleton/ProgressSpinner + caomei Toast；移除这 6 页与默认布局的 Vuetify/PrimeVue/`responsive.scss`/`mdi-*` 引用
- [x] 新增 `utils/ui-tone.ts` 展示层色调映射（订单状态颜色名 → caomei ComponentTone）；保留所有订单/方案/用户 API 请求体、分页/排序参数、跳转与弹窗逻辑
- [x] 视觉脚本同步：默认布局选择器改为 `.app-nav-toggle`/`.app-sidebar.is-open`；订单详情/详情页改用可访问按钮名，弹窗关闭兼容部分 `--grep` 场景；无旧 `.v-*` 布局/订单按钮选择器依赖
- [x] 视觉基线：布局迁移使 13 张默认布局基线更新（8 张用户/布局页 + 5 张 admin 页；后者仅布局变化），5 张空白布局认证页保持 0 diff；连续两次全量 18/18 PASS（归因见 §11.2/视觉 README）
- [x] 真实浏览器交互验证（生产 `.output` + Chromium 1259，`/tmp/opencode/s4-app-interaction.log`）：AppShell/侧栏/管理员导航、首页、关于、赞助方案选择/留言计数/创建订单/window.open/订单详情跳转、订单表格渲染/排序请求/弹窗/跳转、个人资料/昵称与邮箱弹窗/验证邮件/修改密码跳转、退出登录 Toast/跳转、公共 about/登录入口、390×844 无横向溢出；无 pageerror/console error
- [x] 质量门、文档同步、独立 Review Gate Pass（无 blocker）、本地中文提交（未 push；批 1 `8f02f80`、批 2 `d972660`、批 3 `10822c2`、批 4 `e7cd0bf`、批 5 `e996ff1` + 文档批次）

### S5 — 后台页面迁移（2026-12-21）

状态：**已完成**；迁移 5 个 admin 页面并移除其 Vuetify/PrimeVue 引用；详情见方案 §12。

- [x] `pages/admin/orders.vue`、`pages/admin/plans.vue`、`pages/admin/users.vue`、`pages/admin/verification-codes.vue`、`pages/admin/webhook-logs.vue` 迁移为 `CaomeiCard/DataTable/Dialog/Form/FormItem/Input/Textarea/Select/Switch/Button/Tag/Tooltip/ProgressSpinner` + caomei Toast；清理这 5 页 Vuetify/PrimeVue/`responsive.scss`/`mdi-*`
- [x] 保留服务端 DataTable 分页/排序（`lazy`/`manual-sorting`/受控 page/rows/total-records/@page/@sort）、同步爱发电订单（POST `/api/afdian/sync`）、处理超时订单（POST `/api/admin/orders/expire`）、清理无效验证码（POST `/api/admin/verification-codes/cleanup`）、方案新增/编辑/删除/启用切换（POST create/PUT/DELETE）及 Webhook payload 弹窗
- [x] 补 S4 未覆盖回归：admin/users DataTable 第 2 页翻页请求 `page=2`、390×844 订单详情无溢出、个人中心修改昵称/邮箱后 UI 立即刷新（在既有 `fetchUserInfo` 后合并本地提交字段，保留 API 调用）
- [x] 视觉脚本保持语义导航/截图，无需旧 admin 页面 DOM 选择器；仅归因更新 5 张 admin 基线，其余 13 张保持 0 diff；连续两次全量 18/18 PASS
- [x] 真实浏览器交互验证（生产 `.output` + Chromium 1259，`/tmp/opencode/s5-admin-interaction.log`）：admin orders 操作/弹窗/跳转、admin plans 开关/新增 Select/编辑/删除、admin users 多页翻页、verification-codes 清理、webhook-logs payload 弹窗、390 订单详情、无 pageerror/console error；profile 刷新由更新后的 `/tmp/opencode/s4-app-interaction.log` 验证
- [x] 质量门、文档同步、独立 Review Gate Pass（无 blocker）、本地中文提交（未 push；批 1 `5d98a38`、批 2 `58c70e5`、批 3 `3c77547`、批 4 `97bb952` + 文档批次），随后执行 S6

### S6 — 旧栈移除与收口（2026-12-21）

状态：**已完成**；Vuetify/PrimeVue/`@mdi/font`/`primeicons` 依赖与全部配置/引用已移除，迁移收口；详情见方案 §13。

- [x] 卸载 `vuetify`、`vite-plugin-vuetify`、`primevue`、`@primevue/themes`、`@primevue/nuxt-module`、`@mdi/font`、`primeicons`；移除 `pnpm-workspace.yaml` 的 `@primevue/core` packageExtensions 与 `.github/dependabot.yml` 的 PrimeVue ignore；`pnpm install --frozen-lockfile` 通过
- [x] 移除 `plugins/vuetify.ts`、`modules/caomei-ui-coexistence.ts`、`tests/unit/caomei-ui-coexistence.spec.ts`、`assets/responsive.scss`；`nuxt.config.ts` 移除 Vuetify/PrimeVue 模块与配置并加入 `assets/base.css` 基础重置；`app.vue` 移除 `<v-app>` 与 PrimeVue `<Toast />`，仅保留 caomei Provider/Layout/Page；恢复 caomei-ui `useToast`/`useConfirm` 自动导入
- [x] 视觉脚本移除 `.p-toast-message` 兼容等待；全仓代码/配置/lockfile 无 `vuetify`/`primevue`/`@primevue`/`@mdi/font`/`primeicons`/`mdi-`/`responsive.scss` 旧引用（`AGENTS.md` 历史状态已在 T2 同步）
- [x] 视觉基线：更新前 5 张认证基线 0 diff，13 张默认布局基线因移除嵌套 `<v-app>` 高度 1440×964→1440×900（`orders-dialog` 另 6,640px 弹窗区域差异）归因更新；连续两次全量 18/18 PASS
- [x] 真实浏览器回归：S3/S4/S5 三个探针全部 PASS（`/tmp/opencode/s6-final-*.log`），含 admin 分页/CRUD、390×844 订单详情与 S4 页面、认证全流程；S4/S5 断言 `pageErrors=[]`、`consoleErrors=[]`，S3 无 pageerror
- [x] 质量门、文档同步、独立 Review Gate Pass（无 blocker；复审提出的 lockfile 行数、旧栈引用措辞与视觉更新说明已整改）、本地中文提交（未 push；批 1 `9c023dd`、批 2 `a173e07`、批 3 `a1ef09a`、批 4 `9b2e7a0` + 文档批次）


## 当前阶段 — T1 安全加固与账号治理（2026-12-22 用户裁定）

状态：**已完成**（仅 T1；T2 已完成，T3 Phase D 与 i18n I1–I8b 已完成，T4 已完成）；范围 T1a 安全加固 + T1b better-auth 实际引入与账号治理；详见 [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md)。

- [x] T1a-1 订单信任边界：`orders/create` 以 `planId` 为事实源服务端校验启用方案/渠道并派生金额、币种、月数、商品类型；先校验再落库；补订单篡改/停用方案/无效渠道/非法 ID 回归测试
- [x] T1a-2 认证语义与枚举：统一登录/注册/忘记密码失败响应与时序；修正 `requireEmailVerification` 与前端提示；邮箱验证默认 true 可通过 `AUTH_REQUIRE_EMAIL_VERIFICATION=false` 过渡；保留第三方已验证邮箱绑定；密码最小长度 8；补认证路由测试
- [x] T1a-3 会话与权限：接入 better-auth DB 会话；登出/改密/重置吊销一致；鉴权读取当前用户存在/角色/封禁状态；补登出/改密/重置/角色/封禁测试
- [x] T1a-4 边界加固：全 API 写请求同源校验中间件（无 Origin 外部客户端保持兼容）；账号+IP 限流；API Key/Webhook/cron 恒定时间比较；关键密钥/配置启动校验；补对应测试
- [x] T1b better-auth：实际引入 `better-auth@1.7.31`（username 插件、bcrypt、邮箱验证/重置邮件、DB session/account/verification、UUID、自定义表字段映射）；保留现有 Auth0/OAuth 流程并同步 account；新增幂等迁移/回滚脚本与部署说明
- [x] T1b 账号治理：管理员角色/封禁 API（禁止自改/最后管理员/自封禁，封禁吊销会话）、`audit_log` 表与管理员审计查询、关键操作审计
- [x] T1 遗留记录：2FA、细粒度 RBAC、OAuth 多身份/解绑/合并、用户删除保留为后续候选；`AGENTS.md` 同步已在 T2 完成（用户 2026-12-23 授权）

## 当前阶段 — T2 工程与发布治理（2026-12-23 用户裁定，轻量并行）

状态：**已完成**（仅 T2；T3 Phase D 与 i18n I1–I8b 已完成，T4 已完成）；范围 CI 测试门禁、AGENTS/docs 同步、release 定时无新 tag 治理、Docker Hub README 同步策略、Dockerfile 检查、依赖清理；详见 [T2 方案](./2026-12-23-t2-engineering-release-plan.md)。

- [x] CI 质量门：`pnpm test` 接入 `.github/workflows/test.yml`、`docker.yml` Test job 与 `release.yml` Release job；核对 CI `lts/*` 与 `engines.node` 一致；评估 coverage/视觉基线入 CI 成本与稳定性并记录结论（不强行引入浏览器依赖）
- [x] 文档/AGENTS 同步：`AGENTS.md` 仅保留大版本/链接并删除旧栈“迁移中”与过期 patch 版本号；新增 `docs/tech-stack.md` 记录详细技术栈版本；同步 `docs/plan/todo.md`、`docs/plan/README.md`、`docs/plan/backlog.md`、`docs/README.md` 与规划草案状态/历史授权措辞
- [x] Docker/发布治理：`release.yml` 定时触发无新 tag 时跳过镜像构建，不再按旧 HEAD 重建/覆盖 `latest`；统一 Docker Hub README 同步策略（仅 `docker.yml` master push 同步，Release 不重复同步）；检查 Dockerfile/镜像配置并记录
- [x] 依赖/工具链清理：移除已过窗口的 `minimumReleaseAgeExclude` 条目；`@typescript-eslint` 双实例统一到 8.76.0；`@stylistic` 5/6 上游约束记录；TS 7 等大版本继续暂缓
- [x] 可选加固取舍（未实施并记录理由）：基础镜像固定 tag/digest（本轮 Docker Hub Registry 不可达）、非 root USER、HEALTHCHECK、test/todo workflow Actions 完整 SHA 钉定
- [x] 本地验证：actionlint、release tag 逻辑模拟、lint-md/链接、质量门与本地容器冒烟；V 跳过：无 UI 影响
- [x] Review Gate 复审通过后推送，并监控本次 push 触发的 Test / Publish Docker Image / Run TODO to Issue 至终态：Test run `51144436419` success、Publish Docker Image run `51144422553` success（Test job 运行 `pnpm test` 16 文件/83 例通过）、Run TODO to Issue run `51144422565` success

## 当前阶段 — T3 暗色模式与 i18n（Phase D 暗色模式 + Phase I i18n，2026-12-23 用户确认方案）

状态：**Phase D 暗色模式已完成**（D1–D4）；**Phase I i18n I1–I8b 已完成**（T3 收口，残余人工审校与 T4 项见下）；方案见 [T3 暗色/i18n 草案](./drafts/2026-12-23-t3-dark-i18n-plan.md)。范围/验收（仅暗色）：
- 默认暗色 `auto` 跟随系统；手动三态 `auto/light/dark` 全局切换（顶栏/认证页）；cookie `afdian_theme`（SameSite=Lax、Path=/、Max-Age 1 年）；`caomeiUI.darkMode: 'class'`；`runtimeConfig.public.themeMode` 默认 `auto`，`NUXT_PUBLIC_THEME_MODE=light` 可强制浅色回退；SSR 无闪烁。
- 修正 `assets/caomei-theme.css` 浅色/auto/暗色 token 作用域与暗色品牌 token；`assets/base.css` 使用语义 token 与按模式 `color-scheme`；清理 §2.4 硬编码颜色（含 `utils/color.ts` 对比校验）。
- 视觉基线：18 张浅色基线归因更新（D2b，分 ≤10 文件子提交）+ 18 张 zh-CN 暗色基线（D4b/D4c，9+9）；连续两次全量 PASS；真实浏览器验证首屏无闪烁/无 hydration mismatch、系统偏好/手动切换/持久化/刷新、认证与后台/弹窗/Toast/DataTable/表单、移动/桌面、亮暗；ui-validator 证据留存 `artifacts/ui-audit/`。
- Phase D 不改 `AGENTS.md`、不改 API/认证/数据模型、不自动发布；逐批 ≤10 文件/新增 <800 行、独立 Review Gate、中文 Conventional Commits。
- Phase I i18n：每批质量门（lint:css/typecheck/lint/test/build，UI 批加视觉/真实浏览器审计）、独立 Review Gate、中文 Conventional Commits 推送并监控 CI；英文翻译初稿由 agent 产出并登记待人工审校。

- [x] D1 主题基础设施（`nuxt.config.ts` darkMode class/public themeMode/首屏脚本、`app.vue`、`composables/use-app-theme.ts`、`components/theme-toggle.vue`、`assets/caomei-theme.css`、`assets/base.css`、`tests/unit/theme.spec.ts`；含 auto+系统浅色/深色 computed token 断言）
- [x] D2a 布局与认证页暗色（layouts/default、layouts/blank、auth-page-card、login、change-password）
- [x] D2b 18 张浅色基线归因更新（默认布局 7+6、认证页 5，每子提交 ≤10 文件；连续两次全量 PASS）
- [x] D3 用户/后台页暗色（admin/orders、admin/plans、admin/webhook-logs、checkout、index、orders/index、utils/color.ts；浅色基线 0 diff）
- [x] D4a 视觉脚本与 README（`--theme=dark`/通用 `--locale` 参数解析、auto light/dark token 断言）
- [x] D4b/D4c 18 张 zh-CN 暗色基线（9+9，连续两次 PASS）
- [x] 对比度抽查、真实浏览器验证（亮/暗/移动/桌面/键盘/持久化/无闪烁、320×640 窄屏）、ui-validator 证据 `artifacts/ui-audit/`（浅色渠道/浅色 accent 对比度残余登记 T4）
- [x] 质量门、独立 Review Gate、中文提交、推送并监控 CI 至终态：实现提交 `2a2de8b`（CI runs success）；Test run `51293341397` success、Publish Docker Image run `51293341288` success、Run TODO to Issue run `51293341160` success

### Phase I i18n 实施记录（2026-12-23 至 2026-12-24）

状态：**I1–I8b 已全部完成**（T3 i18n 收口；前序批次已推送并经 CI success，I8a 为 `458f0c7`/`dffef46`，I8b 提交随本批推送并监控 CI），各批 Reviewer Gate 均 Pass；**en 人工审校（清单见 docs/i18n-translation-review.md）、`en` × 暗色/完整 en 矩阵与对比度（T4）作为残余/后续项登记**。已完成提交：I1/I2 基础 `c4b4030`、I2b/I3/I3b `9cca72a`、I4/I4b `4b1d611`、I5 `04cec83`、I6a `f00d549`、I6b `934a8ed`、I6c `1165fdb`、I6d `9fa2028`、I6e `9b046d5`、I6f `d4a9068`、I7 `ada0613`、I8a `458f0c7`/`dffef46`。

- [x] I1/I2 基础设施与前端门禁：`@nuxtjs/i18n@10.8.0`（zh-CN 默认无前缀 + `/en`，cookie `afdian_locale`，`NUXT_PUBLIC_I18N_ENABLED=false` 回退）、localeDetector、服务端 `translateServer`/`getRequestLocale`/`getWebRequestLocale`、SEO/hreflang、`error.vue`、门禁 locale 前缀、基线/视觉脚本更新
- [x] I2b/I3/I3b 回调与服务端门禁本地化、认证/公共页 8 页文案抽取、语言切换器挂载与持久化、认证页 zh 浅/暗基线重采、真实浏览器审计
- [x] I4/I4b 用户页与布局本地化（首页/关于/赞助/订单/订单详情/个人中心）、`useAppFormat`（Intl 日期/货币/时区默认 `Asia/Shanghai`、`NUXT_PUBLIC_TIMEZONE` 可配、渠道/状态文案）、`usePageSeo`、checkout 金额本地化基线归因、浏览器审计
- [x] I5 后台 5 页（admin/orders、plans、users、verification-codes、webhook-logs）本地化与 `useAppFormat`/`usePageSeo`，zh 浅/暗 18/18 PASS 0 diff，浏览器审计
- [x] I6a–I6f 全部 API 服务端本地化与 I6 全量遗漏检查：认证核心/第三方与用户/订单方案公共同步/后台管理/边界中间件健康检查日志/配置会话清理 Webhook 同步；稳定 `data.code`、本地化 `message` 与校验 `issues`、`VALIDATION_ERROR`；修复后台列表校验回归与 Webhook `parsed.data.data.order` 取值 bug，OAuth/Auth0 内部错误不再透出；认证中间件错误接入本地化
- [x] I7 邮件/通知/日期货币时区：4 个邮件模板 zh/en（better-auth request locale 透传、转义用户名/URL）、Webhook 推送通知模板、`utils/app-format.ts` 与 `format.spec.ts` 时区/货币边界测试；修改邮箱路径透传请求语言头
- [x] I8a 测试/文档收尾：`tests/unit/i18n-keys.spec.ts`（键值一致 + 服务端副本 + 前端/API 硬编码 CJK 门禁）、`tests/e2e/i18n.spec.ts`（根路径语言跳转/cookie 优先/locale 前缀门禁/回退开关/封禁重定向）、`tests/e2e/theme.spec.ts`（首屏主题引导脚本 + token 作用域）、`utils/theme-bootstrap.ts` 提取、移除未引用 `utils/format.ts`、同步 `docs/tech-stack.md` 与本待办
- [x] I8b 收口：脚本 `--locale=en` 支持 `/en` 路由/`afdian_locale` cookie/英文等待文本与 `--cases` 精确用例；新增 6 张 en 浅色基线（login/home/checkout/orders/profile/admin-orders，连续两次 6/6 PASS、diffPixels=0，zh 36 张保持 18/18 PASS）；真实浏览器审计桌面/移动（artifacts/ui-audit/i8b-en-light-visual-audit.* + 6 截图）；`eslint.config.js` 对生成文件 `server/utils/i18n-messages.ts` 定向关闭 `max-lines`；同步 `tests/visual/README.md`/tech-stack/plan 索引与草案；新增 [i18n 英文审校清单](../i18n-translation-review.md)
- [ ] 残余/后续（不阻塞 T3 收口）：en-US 翻译初稿人工审校与术语确认；`en` × 暗色与完整 18 页 en 矩阵、浅色渠道/浅色 accent 对比度治理（T4）；I6 遗留 `errors.VALIDATION_ERROR` 映射与畸形 payload 校验细化；`/en` 前缀到服务端 `lang` 边界文档化

## 当前阶段 — T4 数据迁移/测试/可访问性基线（2026-12-24 用户授权启动，横切）

状态：**已完成（T4a、T4b、T4c、T4d 全部完成，T4 收口；生产 DB 变更窗口/演练、真实发版、外部 APM/日志服务、用户 locale 字段等人工/后续项保留）**；用户 2026-12-24 授权开始推进 T4；方案见 [T4 实施方案](./2026-12-24-t4-testing-a11y-baseline-plan.md)。不自动发布/发包，不改 `AGENTS.md`（除非另行授权），不连接/修改生产数据库，不操作 GitHub PR/issue。

- [x] T4a 版本化迁移与备份/恢复/回滚演练（首切片已完成）：`scripts/migrations/{versions,migrate,backup-drill}.mjs`（`status/up/down/baseline`、`--dry-run`、`--yes`、checksum 漂移/未知迁移 fail-closed、advisory lock、逐迁移事务；backup-drill loopback 默认/远端 `--allow-remote --yes`/密码环境变量脱敏/源目标隔离）、`package.json` 脚本兼容保留 `db:migrate:t1`；单测 32 文件/177 例通过；安全加固（凭据仅环境变量/错误脱敏、loopback 别名归一化、目标空库校验、备份 0600/超时/失败清理、计划对象不携带密码、dbname/sslmode 校验）；dry-run/无 `--yes` 拒绝/远端拒绝日志与命令见 [T4 方案 §5](./2026-12-24-t4-testing-a11y-baseline-plan.md)；未连接真实数据库
- [x] T4b 认证/订单 API 集成测试与关键 E2E（合成 fixture/假 DB，不连生产）：`tests/helpers/memory-db.ts`、`tests/integration/auth-security.spec.ts`、`tests/integration/order-lifecycle.spec.ts`、`tests/e2e/auth-order-flows.spec.ts`；覆盖注册/登录/枚举/封禁/改密/重置/登出/限流、订单创建篡改/隔离/公共 API/Webhook/同步/超时订单、中间件→路由 E2E；测试 35 文件/190 例通过；详见 [T4 方案 §7](./2026-12-24-t4-testing-a11y-baseline-plan.md)
- [x] T4c axe/WCAG 自动化、移动/平板交互、en×暗色与完整 en 视觉/对比度矩阵：新增 `scripts/testing/a11y-audit.mjs` + `test:a11y`（axe-core@4.14.1 devDependency，本地运行；68 次 axe 扫描 0 violations、对比度矩阵最小 4.60、mobile 390/tablet 768 交互与无溢出/无错误）、`tests/unit/contrast.spec.ts` 对比度门禁；修复语言切换器/欢迎用户名/成功警告实心色/浅色渠道色/密码按钮 24px 目标并补页面标题；完整 zh/en × light/dark 72 张视觉基线连续两次 18/18 PASS；证据 `artifacts/ui-audit/t4c-a11y-responsive-audit.md/.json` + 截图；详见 [T4 方案 §8](./2026-12-24-t4-testing-a11y-baseline-plan.md)
- [x] T4d 性能预算与观测/审计日志基线：新增 `scripts/testing/perf-budget.mjs` + `test:perf`（本地 Chromium；public/JS/CSS/API/pages 全部通过，`artifacts/ui-audit/t4d-perf-budget.json`）、`docs/operations-observability.md`（预算表/观测/审计覆盖/日志脱敏约定）、`server/utils/audit.ts` 递归脱敏与方案 CRUD/超时订单/验证码清理/同步审计覆盖、`tests/unit/audit-log.spec.ts`；37 文件/194 例通过；外部 APM/付费日志/CI 浏览器性能门禁待后续裁定；详见 [T4 方案 §9](./2026-12-24-t4-testing-a11y-baseline-plan.md)
- 待用户裁定：生产 DB 备份/变更窗口（真实恢复演练）、CI 浏览器/axe 资源与新增依赖、CI 集成测试 Postgres service、性能/观测工具与是否引入外部服务、用户 locale 偏好字段迁移等（见 T4 方案 §3）

## UI 修复切片 — 认证页桌面紧凑与暗色背景（2026-12-25）

状态：**已完成**（用户 2026-12-25 反馈；按授权推送并监控 CI，不自动发布；不改认证/订单/API/Auth0/OAuth 行为与文案，不改 `AGENTS.md`）；详见 [认证页补丁记录](./2026-12-25-auth-ui-compact-dark-patch.md)。

- [x] 桌面尺寸：`--app-auth-*` 主题 token 统一 `AuthPageCard`/`login.vue`/register/forgot/reset；卡片 `600→460px`、标题 `22→20px`、控件视觉 `46→42px`、主按钮 `52→46px`、header/body/footer 间距收紧；移动端 ≤600px 保持原有 48/44px 与全宽无圆角无阴影（移动浅色基线 0 diff）
- [x] 暗色背景：移除两处硬编码浅色渐变，新增亮/显式暗/auto 暗 `--app-auth-background` 深色渐变 token、暗色卡片抬高表面与描边阴影 token、blank 布局语言切换器暗色前景 token
- [x] 验证：typecheck/lint/lint:css/test（37 文件/197 例）/build 通过；`pnpm test:a11y` 68 扫描 0 violations；真实浏览器 80 矩阵通过（无溢出/截断/错误，对比度最低 4.6，焦点/错误/加载/OAuth/auto 暗色通过）；18 张受影响视觉基线归因更新，四矩阵连续两次 19/19 PASS；证据 `artifacts/ui-audit/auth-ui-2026-12-25-audit.json/.md` 与前后截图
- [x] 独立 Review Gate Pass（2026-12-25 复审通过，含移动 auto 暗色阴影修复）；按授权提交推送并监控 CI（结果见任务汇报）

## 当前阶段 — N2 工程门禁与依赖治理 + N4 国际化与体验收口（组合 A，2026-12-26 用户裁定）

状态：**已立项（用户 2026-12-26 通过 `dec_f0987720` 选择组合 A：N2+N4；N1 账号治理、N3 生产运维/外部观测未纳入/未授权；按切片推进）**；方案见 [N2+N4 实施方案](./2026-12-26-n2-engineering-n4-i18n-plan.md)。不改 `AGENTS.md`、不改下游仓库、不自动发布/打 tag/触发 release、不读取真实数据/token；push 仅在用户单次授权并完成推送前审计后执行。

- [x] N2-1 CI 工程门禁加固：`test.yml` 增加顶层 `permissions: contents: read`，`actions/checkout`/`pnpm/action-setup`/`actions/setup-node` 钉定为与 `release.yml`/`docker.yml` 一致的 commit SHA（含版本注释）；YAML 解析与本地质量门通过；Review Gate Pass
- [x] caomei-ui 1.9.1 升级适配（2026-12-26 用户派发）：`package.json` `^1.9.0→^1.9.1`、lock `1.9.1`（上游必需 `@tanstack/vue-table`/`table-core` 9.3.4）、`minimumReleaseAgeExclude`；无源码/基线改动；workaround 按 Phase 68 M2-1 保留；frozen/lint/style/typecheck/test 38/198/build 通过，四矩阵视觉各 19/19 PASS，a11y 68 扫描 0 violations；详见 [升级记录](./2026-12-26-caomei-ui-1.9.1-upgrade.md)
- [x] caomei-ui 1.9.2 升级适配（2027-01-02 用户派发）：`package.json` `^1.9.1→^1.9.2`、lock `1.9.2`（上游必需 `@tanstack/vue-table`/`table-core` 9.3.8、`reka-ui` 2.13.1）、`minimumReleaseAgeExclude` 追加 1.9.2；无源码/基线改动；FormItem 标签聚焦修复核对（无 SelectButton/Slider 用法），workaround 保留；frozen/lint/style/typecheck/test 38/198/build 通过，四矩阵视觉各 18 captures + theme tokens（19 项）PASS（72 基线 0 diff）、a11y 68 扫描 0 violations；构建体积低于预算；性能 `/login` TTFB 宿主高负载抖动登记残余（未改阈值）；详见 [升级记录](./2027-01-02-caomei-ui-1.9.2-upgrade.md)
- [x] N4-3 caomei-ui 上游缺口只读复测：基于安装 `caomei-ui@1.9.0` 与页面用法逐项复测 N2/N3/N4/N10/N11/N13/N7，报告 `artifacts/ui-audit/caomei-ui-gap-recheck-2026-12-26.md`；N2/N3/N4/N10/N11 仍待上游，N13 部分覆盖/具体修复待核，N7 待核；无代码/基线/下游修改；Review Gate Pass
- [x] N4-2 用户 locale 偏好字段设计/契约：新增 `docs/plan/2026-12-26-user-locale-preference-design.md`（字段/独立迁移与回滚/API 与同源/优先级/可证伪验收/风险与放弃条件）；**未实施 DB/迁移/运行代码**，实施待用户确认；Review Gate Pass
- [x] N2-2 CI Postgres service 集成测试（2026-12-29 授权 CI 成本方案）：`test.yml` 增加 PR-only concurrency、`postgres:16-alpine@sha256:0cefaabd...` service/health-cmd、迁移集成测试步骤；新增 `tests/integration/postgres-migrations.spec.ts`（独立 schema 最小 T1 前基线→真实迁移/约束/幂等/回滚；本地 Docker 4/4 通过，无 env 本地套件 198 passed+4 skipped）；**2026-12-30 推送后 CI Test run 52760801084 success（Postgres service healthy、迁移集成测试 4 passed、总时长约 98 秒）**；详见 [CI 成本方案](./2026-12-29-n2-2-n2-3-ci-cost-plan.md)
- [x] N2-3 浏览器/性能/axe/视觉门禁接入（2026-12-29 授权 CI 成本方案）：新增 `browser-audit.yml`（每周一 02:00 CST 定时 + 手动 dispatch 未触发，不随 push/PR；timeout 30、concurrency、Playwright/pnpm 缓存、artifact 14 天；a11y/perf/4 矩阵视觉 + 证据上传）；workflow 已实现，首个定时 run 待周一 02:00 CST 窗口验证（2026-12-30 push 未触发该 workflow）；详见 [CI 成本方案](./2026-12-29-n2-2-n2-3-ci-cost-plan.md)
- [ ] N2-4 依赖/Docker/Actions 后续治理（**部分完成 2026-12-30 / PR 处置 2027-01-01**）：Dockerfile 基础镜像由 latest 改为 `26.15.1-alpine3.23` 固定标签 + 非 root UID 1000 + HEALTHCHECK（提交 `1e44ea1`；本地等价缓存镜像冒烟通过，推送后 CI Test/Publish Docker Image 多架构 amd64/arm64 success）；Actions 44 处 `uses:` 全部 SHA 钉定；**按用户 2026-12-31 裁定关闭全部 4 个 open Dependabot PR**（#417/#353 已过时冲突；#571 Sentry 11/#544 TypeORM 1.1.4 TypeCheck 因大版本破坏性 API 失败），当前 open PR 0；残余：基础镜像不可变 digest 固定与大版本依赖迁移待后续授权/registry；详见 [Docker/依赖评估](./2026-12-30-n2-4-dependency-docker-assessment.md)
- [x] N4-1 en-US 审校检查（用户 2026-12-31 要求完成英文版审查检查；2027-01-01 执行）：535 key 对照 zh-CN/术语表/占位符/长度与跨 key 一致性，修复 12 项明确问题并同步服务端镜像与 3 个单测断言；en 关于页 4 张基线归因更新、连续两次 light/dark 3/3 PASS；详见 [i18n 英文审校清单](../i18n-translation-review.md)。**人工签署未完成（如实标注，未伪造）**，如需人工最终签署仍待人工审校者
- [ ] N4-4 小型 UI 收口（仅按 N4-3/N4-1 确认缺陷；N4-3 无确认本仓缺陷、N4-1 审校无确认 UI 缺陷，本轮不启动）

## 下一阶段规划（T1/T2/T3 已完成；T4 已授权启动并按切片推进）

- 用户 2026-12-26 已选择组合 A（N2+N4）并立项，当前阶段方案见 [2026-12-26-n2-engineering-n4-i18n-plan.md](./2026-12-26-n2-engineering-n4-i18n-plan.md)（N1/N3 未纳入）；[2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md) 保留为评估/待裁定记录；历史盘点见 [2026-12-22-next-stage-planning.md](./drafts/2026-12-22-next-stage-planning.md)；T1/T2 已完成；T3 方案用户 2026-12-23 已确认（先暗色后 i18n，其余 10 项按推荐执行），Phase D 暗色模式与 i18n I1–I8b 已全部完成（见 [T3 草案](./drafts/2026-12-23-t3-dark-i18n-plan.md)），en 人工审校已登记清单；T4（数据迁移/测试/可访问性基线）已于 2026-12-24 完成全部切片（T4a–T4d），详见 [T4 实施方案](./2026-12-24-t4-testing-a11y-baseline-plan.md) 与 [观测基线](../operations-observability.md)。en-US 审校检查已于 2027-01-01 按用户 2026-12-31 要求执行（人工签署未完成，详见 [i18n 英文审校清单](../i18n-translation-review.md)）。

## 跳过/待用户确认

- 暗色主题 / i18n（T3）：用户 2026-12-23 已确认方案（先暗色后 i18n，其余 10 项按草案推荐）；Phase D 暗色模式与 i18n I1–I8b 已全部完成（T3 收口）；en-US 审校检查已于 2027-01-01 按用户 2026-12-31 要求执行并最小修复（[i18n 英文审校清单](../i18n-translation-review.md)），人工签署仍未完成；`en` × 暗色/完整 en 矩阵已在 T4 完成。
- CI Postgres service 集成测试与 PR 并发已在 N2-2 实现并于 2026-12-30 推送后 CI 验证成功；浏览器/axe/视觉/性能门禁已在 N2-3 实现（仅每周定时/手动，首个定时 run 待周一窗口，见 [CI 成本方案](./2026-12-29-n2-2-n2-3-ci-cost-plan.md)）；外部 APM/观测工具、生产数据库备份/变更窗口、用户 locale 偏好字段仍待用户裁定，见 [T4 方案 §3](./2026-12-24-t4-testing-a11y-baseline-plan.md)。
- Docker 基础镜像固定版本 tag、非 root USER 与 HEALTHCHECK 已于 2026-12-30 实施并推送验证（CI 多架构 success）；不可变 digest 固定仍待 Docker Hub Registry 可达后补充；`test.yml` Actions 完整 SHA 钉定已在 N2-1 完成（2026-12-26）。
- Release/npm 发布：不手动触发 Release/npm 发布（Release 由工作流定时/手动触发其自身流程）；PR 按用户 2026-12-31 裁定处置（2027-01-01 仅关闭 4 个 Dependabot PR、未合并；不新建/不合并外部 PR/issue）。

## 切片通用门禁

- 页面迁移前先跑 `pnpm test:visual`；有意视觉差异须逐项归因并经审查后再 `pnpm test:visual:update`；禁止未归因覆盖基线。
- 视觉脚本：全部页面使用语义选择器（侧栏导航/可访问按钮名/标题文本等待），已移除 `.p-toast-message` 兼容等待，不依赖 Vuetify/PrimeVue 旧 DOM。
- Toast 统一：全部页面/布局使用 caomei-ui Toast（迁移期显式 `import { useToast as useCaomeiToast } from 'caomei-ui'`）；`modules/caomei-ui-coexistence.ts` 已删除，caomei-ui `useToast`/`useConfirm` 自动导入已恢复。
- 质量门：`pnpm run lint`、`pnpm run typecheck`、`pnpm test`、`pnpm build`；UI 改动须真实浏览器验证并保留截图证据。
- 独立 Review Gate Pass；中文 Conventional Commit，单批 ≤10 文件、新增 <800 行；不批量删除；push 与 CI 监控仅按用户授权对已完成提交和审核的改动执行，不手动触发 Release/npm 发布，不合并/关闭 PR/issue。

## 周期审计记录

### 2026-12-26 周回归 / UI 审计 / 安全审计

- 结论：周回归质量门（ESLint/Stylelint 无 `--fix`、typecheck、测试 38 文件/198 例、build、lint-md 16 文档 0 error）通过；**UI 审计 Pass（deep）**：72 张视觉基线四矩阵各 19/19 PASS、68 次 axe 扫描 0 violations、对比度 4.60–21、响应式 390/768 通过、88 项真实浏览器探针 0 失败、性能预算最终通过（首次 `/login` TTFB 899 ms 单次超 800 预算，后三次 425/540/592 ms 通过，登记 UI-W02 deferred，未改阈值）；**安全审计 Pass**：`pnpm audit` 0（full/prod）、Dependabot open 0、密钥扫描 0、鉴权/权限/同源/限流/审计脱敏/配置 fail-fast 核对通过；低风险修复 `6b2e084 fix(security): 增加基础安全响应头`（Review Gate Pass，curl/单测/a11y/四矩阵视觉复验通过）；SEC-W02（AGENTS 未声明审计策略，本轮按约束未改）、SEC-W03（Code Scanning API 404，发布门禁 fail-closed）、SEC-W04（Dockerfile latest 未钉定，T2 既有）及 SEC-S01–S04 已登记 deferred/open。
- 证据：[UI 审计报告](../../artifacts/ui-audit/weekly-2026-12-26-ui-audit.md) / [JSON](../../artifacts/ui-audit/weekly-2026-12-26-ui-audit.json)、[安全审计报告](../../artifacts/security-audit/2026-12-26-security-audit.md) / [JSON](../../artifacts/security-audit/2026-12-26-security-audit.json)；原始日志 `/tmp/opencode/weekly-2026-12-26/`（不纳入提交）。
- 发布状态：未 push、未发布、未触发 release、未打 tag；正式发版仍需用户人工确认并按发布门禁完成 git log 审计与 SEC-W03/SEC-W04 处置确认。

### 2027-01-02 发布前周回归 / UI 审查 / 安全审查

- 结论：周回归 **Pass**（frozen-lockfile、ESLint/Stylelint 无 `--fix`、typecheck、Vitest 38 passed+1 skipped 文件/198 passed+4 skipped 用例、coverage 78.58%/68.71%/73.97%/79.30%、build、docs lint-md 22 文档 0 error）；UI **Pass（deep）**（四矩阵视觉各 19/19 diff 0、68 axe 0 violations、对比度 4.60–21、390/768 响应式、88 项真实浏览器探针 0 失败、性能预算全 PASS）；安全 **Pass（含本地修复与 deferred）**：`pnpm audit` 修复前 2 条 glob（moderate/low）→ `ff06ddf` override `glob ^15.0.14`（15.0.21）后 full/prod 0，安全头实测通过、secret scanning 0、跟踪密钥 0、open PR 0、分支保护开启；SEC-W02/W03/W04 仍需发布前用户确认/豁免。
- 修复提交：`ff06ddf fix(security): 升级 glob 覆盖以修复依赖安全告警`（2 文件 +33/−28；Review Gate Pass）；审计报告与发布预备记录见 [发布前检查记录](./2027-01-02-pre-release-check.md)、[UI 审计](../../artifacts/ui-audit/weekly-2027-01-02-ui-audit.md)、[安全审计](../../artifacts/security-audit/2027-01-02-security-audit.md)。
- 发布状态：**尚未发布**（最新 tag/Release `v1.6.0`）；未打 tag、未触发 release/npm/Docker 发布类 workflow_dispatch；定时 Release run `53294591242` 已取消以遵守本轮不发布；预期下一版本 `v1.6.1`（patch）；本地提交待用户确认 push（push 将触发 Test 与 Publish Docker Image）；正式发布需再次授权。
## 相关链接

- [规划文档索引](./README.md)
- [技术栈与版本](../tech-stack.md)
- [T1 安全加固与账号治理方案](./2026-12-22-t1-security-better-auth-plan.md)
- [T2 工程与发布治理方案](./2026-12-23-t2-engineering-release-plan.md)
- [caomei-ui 迁移实施方案](./2026-12-20-caomei-ui-migration-plan.md)
- [视觉基线与脚本说明](../../tests/visual/README.md)
- [候选池](./backlog.md)
