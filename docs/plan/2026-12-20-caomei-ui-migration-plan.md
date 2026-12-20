# afdian-linker → caomei-ui 迁移实施方案（阶段 0 落档）

> 日期：2026-12-20（S1 实施记录追加于 2026-12-21）
> 状态：**已获用户裁定启动**（方案 B：渐进迁移，最终移除 Vuetify 和 PrimeVue；暗色/i18n 后置）
> 当前阶段：阶段 0 与 S1 已完成；下一步 S2 登录页试点。**尚未开始页面迁移，未移除 Vuetify/PrimeVue**
> 规划基线：`master` HEAD `12ba104`（S1 开始前本地 HEAD；阶段 0 开始前为 `b5c0a80`；远端未 fetch/pull，未 push）
> 关联：[todo.md](./todo.md)、[tests/visual/README.md](../../tests/visual/README.md)、[AGENTS.md](../../AGENTS.md)

## 1. 目标与非目标

### 目标

- 按用户 2026-12-20 裁定执行 **方案 B（渐进迁移）**：以 caomei-ui `1.9.0` 为目标组件库，最终**完全移除 Vuetify 与 PrimeVue**。
- 先建立可重复的迁移前视觉基线（真实浏览器截图 + 比对脚本 + 覆盖边界说明），作为后续切片回归门禁。
- 建立最小项目级 AI 基建：只补本项目差异/迁移约束/验证路径，不复制全局规范正文。
- 将迁移拆成可审查、可回滚的小切片，逐页替换，先登录页试点。

### 非目标（本阶段明确不做）

- 不开始页面迁移（不改任何页面/布局/插件/运行配置/依赖）。
- 不升级/安装 caomei-ui、`@lucide/vue`，不移除 Vuetify/PrimeVue 依赖。
- 不做暗色主题与 i18n；不重构认证/用户体系（better-auth 仍为独立候选评估，见 [drafts/2026-12-20-better-auth-migration-assessment.md](./drafts/2026-12-20-better-auth-migration-assessment.md)）。
- 不 push、不发布；不改全局配置或其他项目。

## 2. 依赖升级与接入方案（切片 1 执行，本阶段仅规划）

### 2.1 依赖与运行时前置

| 项 | 现状 | 目标/动作 | 备注 |
|:---|:---|:---|:---|
| Node engines | `package.json:116-118` `>=18` | 升至 `>=22` | caomei-ui 要求 Node `>=22`（`caomei-ui/package.json:311` 于评估时核对）；需同步检查 Docker/Vercel/CI 运行时（Docker 使用 `caomeiyouren/alpine-nodejs:latest`，仍应在 slices 验证实际 Node 版本） |
| caomei-ui | 未安装 | 引入 `caomei-ui@^1.9.0`（当前目标 1.9.0；含 Select/AutoComplete required、Dialog maximizable、registerLocale 响应式等） | 以 npm 实际最新 1.9.x 与 lockfile 为准；不安装预发布 |
| 图标 | `@mdi/font` + 图标字符串 | 引入 `@lucide/vue`（直接使用图标组件时需直装，pnpm 严格依赖下不依赖 caomei-ui 传递解析） | 图标映射在页面切片逐页替换；最终移除 `@mdi/font`、`primeicons` |
| UI 旧依赖 | `vuetify`、`vite-plugin-vuetify`、`primevue`、`@primevue/themes`、`@primevue/nuxt-module` | 迁移期间保留（共存），切片 6 统一卸载 | 本阶段不修改 `package.json` 依赖 |
| 样式依赖 | `sass` | 保留 | 项目使用 scoped SCSS + BEM；不引入 Tailwind/UnoCSS |

### 2.2 Nuxt 接入与主题

- Nuxt 模块：`modules` 增加 `'caomei-ui/nuxt'`，配置建议：
  - `prefix: 'Caomei'`，`injectStyles: true`，`darkMode: false`（暗色后置，避免系统媒体查询在迁移期间引入不可控变色）；
  - `caomeiUI.theme` 先映射品牌主色/圆角/字号/控件高度等 token（以视觉基线为参照，尽量保持现有 `#1976D2` 主色与现有密度；`darkMode`/i18n 后续另切片）。
- 过渡期策略：caomei-ui 与 Vuetify/PrimeVue 前缀/类名不冲突，可逐页共存；在 `nuxt.config.ts` / `plugins/` 保留 Vuetify 与 PrimeVue 配置，直到最后一个页面迁移完成（切片 6）。
- 插件/全局样式：`assets/responsive.scss` 里的 `.v-*` 规则在对应页面迁移完成后改为语义类或删除（切片 6 收口）；不要长期保留两套全局响应式规则。

### 2.3 PrimeVue Toast → caomei-ui Toast 路线

- 现状：PrimeVue 仅用于 Toast（`app.vue` `<Toast/>`、19 个文件/50 处 `toast.add`）。
- 路线：
  1. 切片 2 在 `app.vue` 保留 `<Toast/>` 的同时挂载一次 `<CaomeiToastProvider>`（仅当已迁移页面使用 caomei toast 时；未迁移页仍用 PrimeVue `useToast`）。
  2. 切片 2 登录页试点时先替换登录页的 Toast 调用（`severity/summary/detail/life` → `tone/title/description/duration` 或 `toast.success/warning/danger`）；后续每页迁移时同步替换该页 Toast 调用。
  3. 切片 6 全仓检查无 `primevue/usetoast`/`<Toast/>` 后移除 PrimeVue 模块、主题和依赖，只保留 `CaomeiToastProvider`。
- 不新建长期 Toast 桥接层；如必须临时复用映射，使用小工具函数并标注移除条件（切片 6 前删除）。

## 3. 逐页迁移顺序（切片规划）

| 切片 | 范围 | 主要改动面 | 前置/验收要点 |
|:---|:---|:---|:---|
| **S0 方案+基线+AI 基建**（本批） | 本方案、`docs/plan/todo.md`、`AGENTS.md`、`tests/visual/` 脚本/基线/说明 | 仅文档 + 视觉脚本/基线；不改运行代码/依赖 | 视觉脚本可复现（update 后两次 compare 全 PASS）；文档/品质门/独立 Review Gate |
| **S1 依赖与接入**（已完成，2026-12-21，见 §8） | `package.json`/lock、`pnpm-workspace.yaml`、`nuxt.config.ts`、`app.vue`、`assets/caomei-theme.css`、`modules/caomei-ui-coexistence.ts` | 增加 caomei-ui `1.9.0` + `@lucide/vue` + Nuxt 模块/Provider/主题 + 共存隔离；保留旧栈 | build/lint/typecheck/test 通过；视觉基线实测 18/18 PASS、diffPixels=0（基线未更新） |
| **S2 登录页试点** | `pages/login.vue`、`layouts/blank.vue`、`app.vue`（Toast Provider/全局壳最小改动） | Login 改 caomei Form/FormItem/Input/Password/Button/Card/Toast；保留 Auth0/OAuth 配置读取与现有登录 API | 通过视觉基线比对并逐项归因（预期视觉变化接受后更新基线）；验证登录提交/错误/Toast/键盘/390 宽度；作为后续页面模板 |
| **S3 认证页面** | `pages/register.vue`、`forgot-password.vue`、`reset-password.vue`、`change-password.vue`、`email-verify.vue`、`oauth-callback.vue`、`auth0-callback.vue` | Form/Input/Password/Card/Toast；`layouts/blank.vue` 收口；邮件/认证接口不变 | 表单校验、错误态、链接跳转、Toast、移动端截图；移除这些页面的 PrimeVue/Vuetify 引用 |
| **S4 应用壳与用户页** | `layouts/default.vue`、`pages/index.vue`、`checkout.vue`、`orders/index.vue`、`orders/[id].vue`、`profile.vue`、`about.vue` | 自建 AppShell/侧栏/顶栏（CaomeiMenu/Cell/Button/Drawer 或 CSS 布局；不长期桥接）；Card/DataTable/Select/Tag/Tooltip/ProgressSpinner；逐页替换图标 | 桌面/390 截图；侧栏、抽屉、订单表格/对话框、套餐卡片、profile 弹窗交互；现有 API 与用户归属不变 |
| **S5 后台页面** | `pages/admin/orders.vue`、`plans.vue`、`users.vue`、`verification-codes.vue`、`webhook-logs.vue` | 5 个表格页全面改为 CaomeiDataTable（服务端分页/排序/lazy/manualSorting/rowKey/#cell-{key}，必要时局部 composable，不长期保留 Vuetify wrapper）；表单/弹窗/Toast/Tag/Tooltip/Switch | 表格分页/排序/加载/空态/弹窗/操作按钮回归；后台权限与 API 不变；逐页移除 Vuetify/PrimeVue |
| **S6 旧栈移除与收口** | `package.json`/lock、`nuxt.config.ts`、`plugins/vuetify.ts`、`plugins`/`assets/responsive.scss`、`docs/README.md`、基线 | 卸载 `vuetify`、`vite-plugin-vuetify`、`@mdi/font`、`primeicons`、`primevue`、`@primevue/*`；删除 Vuetify/PrimeVue 配置/imports/类；更新文档 | 全仓无旧库引用；全量视觉基线通过（差异已归因）；lint/typecheck/test/build；打包/体积检查；独立 Review Gate |

**逐页验收通用标准**：页面关键路径和状态在真实浏览器检查；旧 `v-*`/PrimeVue 引用该页清零；`pnpm run typecheck`、`pnpm run lint`、`pnpm test`、`pnpm build` 通过；`pnpm test:visual` 通过（有意差异必须逐项归因并在审查通过后更新基线）；不改变现有 API 契约/用户数据。

## 4. 桥接层与移除条件

- **优先直接重写**：按页面用 caomei-ui 组件组合 + scoped SCSS/token 改写，禁止建立长期 `Vuetify→Caomei` 组件包装层。
- **允许的薄层**（如确需）：
  - `utils/toast` 类似映射（仅过渡）：条件 = 仍有未迁移页面使用旧 Toast 且不能逐页切换；移除条件 = 切片 6 前所有页面改用 caomei `useToast`，删除该文件与 PrimeVue 依赖。
  - 页面级 DataTable 适配 composable：仅用于服务端分页/排序事件映射；不复制组件外观；移除条件 = 页面全部使用原生 CaomeiDataTable API 后清除。
  - 项目自有 AppShell/主题 token 文件（`layouts`/`assets` 语义类）属于长期项目实现，不是桥接层。
- 任何临时桥接文件须带 `@deprecated`/移除条件注释并在 `docs/plan/todo.md` 追踪；切片 6 收口前必须清零。

## 5. 测试与视觉回归策略

- 迁移前基线（本阶段建立）：`tests/visual/__screenshots__/` 共 18 张 PNG，覆盖登录页（桌面 + 390 移动）、注册/找回/重置/关于公开页、首页、赞助、个人中心、我的订单、订单详情弹窗、订单详情页、后台订单/方案/用户/验证码/Webhook 日志（1440×900 亮色 zh-CN）。详见 [tests/visual/README.md](../../tests/visual/README.md)。
- 运行方式：`pnpm test:visual`（先 `pnpm build` 再比对）；`pnpm test:visual:update` 仅在有意视觉变更并完成归因后更新；脚本通过真实 Chromium（`playwright-core` + 本地 Chromium）启动 `.output` 服务，API 使用确定性 mock（页面真实渲染 + 客户端导航），固定时区/语言/视口/动画关闭；比对阈值 `maxDiffPixels=100`、单通道阈值 16。
- 覆盖边界（本阶段）：亮色/zh-CN；桌面 1440×900 全部主页面 + 登录 390×844；后台弹窗、校验错误态、加载/空态、暗色、i18n、键盘/屏幕阅读器交互、其他移动页面暂未入基线（后续切片按改动面补充）。
- 更新纪律：先运行比对看 diff → 归因（预期迁移变化 / 意外回归）→ 通过真实浏览器检查与审查后才 `--update` → 连续两次无 update 比对通过；不得用覆盖基线掩盖回归。暗色/i18n 后置，对应基线待功能切片另建。
- 现有单测/质量门：`pnpm test`（10 文件/54 例）、`pnpm run lint`、`pnpm run typecheck`、`pnpm build`；认证/权限改动仍按现有测试覆盖，不修改本阶段测试策略之外的范围。

## 6. 风险与回滚

- **视觉漂移**：caomei-ui 默认样式/栅格（24 栏 vs Vuetify 12 栏）/表单节奏/圆角等与现状不同；逐页截图与归因，接受后再更新基线。
- **双栈共存期**：Vuetify + PrimeVue + caomei-ui 并存可能增大包体/样式冲突/浮层层级问题；按切片尽快收口，禁止长期双栈；遇到无法收敛的冲突时停止扩张并回退该切片。
- **Node 版本**：升 `engines >=22` 可能影响部署镜像/CI；切片 1 验证 Docker/Vercel 运行时并同步文档。
- **功能回归**：登录/订单/权限/API 契约不变；每次切片跑现有单测 + 关键页面真实浏览器验证；不改后端认证/数据模型（better-auth 仍为独立候选）。
- **回滚**：每个切片独立中文 Conventional Commit（≤10 文件、新增 <800 行）；回滚对应切片提交 + 恢复基线/依赖 lock；阶段 0 文档/基线可独立保留；不删除旧栈直到切片 6 验收通过。

## 7. 阶段 0 验收与 AI 基建取舍

- 阶段 0 落档：本方案、[todo.md](./todo.md)、[AGENTS.md](../../AGENTS.md)、[tests/visual/README.md](../../tests/visual/README.md) 与基线脚本/截图；不修改 `package.json` 依赖、不改页面/布局/运行配置。
- AI 基建最小化：仅新增项目级 `AGENTS.md`（项目差异/迁移约束/验证命令/证据路径），不复制全局规范正文；视觉/UI 验证规范放在 `tests/visual/README.md` 与本方案，不另建重复 `docs/standards` 副本；后续如需独立 `docs/standards/*` 仅在出现第二个消费方/门禁脚本时再评估。
- 阶段 0 完成判定：视觉脚本 update 后连续两次 compare 全 PASS（已实测 18/18、diff 0）；文档门禁/质量门通过；独立 Review Gate Pass；本地提交但未 push。
- 阶段 0 提交批次计划（每批 ≤10 文件、新增 <800 行）：① 文档/AI 基建（`AGENTS.md`、`docs/README.md`、`docs/plan/README.md`、`docs/plan/backlog.md`、`docs/plan/todo.md`、本方案）；② 视觉工具（`scripts/testing/visual-baseline.mjs`、`tests/visual/README.md`、`package.json` scripts、`.gitignore`）；③ 基线图 9 张；④ 基线图 9 张。
- 下一批建议：**切片 1（依赖/模块/主题/Node engines）** → **切片 2（登录页试点 + blank/app 最小适配 + 视觉差异归因）**；不要同时启动 better-auth 迁移。

## 8. S1 实施记录（2026-12-21）

### 8.1 已完成改动

- **Node 运行时前置**：`package.json` `engines.node` 由 `>=18` 升至 `>=22`；当前本地 Node `v26.13.1`、pnpm `11.28.5`。CI workflow 使用 `node-version: "lts/*"`、Docker 使用 `caomeiyouren/alpine-nodejs:latest`，本轮未实际启动 Docker 验证镜像内 Node 版本，后续发布前由 CI/镜像构建确认。
- **依赖与 lockfile**：新增 `caomei-ui@^1.9.0`（锁定 `1.9.0`）与 `@lucide/vue@^1.94.0`（锁定 `1.94.0`）；旧 `vuetify`/`primevue`/`@mdi/font`/`primeicons` 依赖保留。`pnpm-workspace.yaml` 由 pnpm 自动追加 `minimumReleaseAgeExclude: [caomei-ui@1.9.0]` 以放行新发布版本（未改其他 overrides）。
- **Nuxt 模块与 Provider**：`nuxt.config.ts` `modules` 接入 `caomei-ui/nuxt`，配置 `prefix: 'Caomei'`、`darkMode: false`、`injectStyles: true`；`app.vue` 用 `CaomeiConfigProvider`（`locale="zh-CN"`）与 `CaomeiToastProvider` 包裹现有 `<Toast />` + `NuxtLayout`，保留现有 PrimeVue Toast 与 Vuetify 页面。`CaomeiConfirmDialog`/`CaomeiTooltipProvider` 暂不挂载（S2/S4 按需接入）。
- **主题 token**：新增 `assets/caomei-theme.css`（`html:root` 覆盖主色 `#1976D2`、语义色对齐现有 Vuetify 默认 error/success/warning、圆角 `4px`、字体 `"Roboto", sans-serif`）。**未使用 `caomeiUI.theme` 配置**：实测该配置生成的 `.nuxt/caomei-theme.css` 在 Nuxt 4.6 dev 下被请求为 `/_nuxt/@fs/.../.nuxt/caomei-theme.css` 返回 404，导致回退到默认 `#2563eb`；静态 `assets/caomei-theme.css` 在 dev/prod 均生效（实测计算值 `#1976D2`）。
- **PrimeVue 共存隔离**：新增 `modules/caomei-ui-coexistence.ts`，在 `imports:extend` 中过滤 caomei-ui 自动导入的 `useToast`、`useConfirm`（保留 `useLocale`/`useTheme`/`provideLocale`），避免 caomei-ui 覆盖 PrimeVue 自动导入并产生 `Duplicated imports` 警告；附 `tests/unit/caomei-ui-coexistence.spec.ts` 5 例。**移除条件**：S6 卸载 PrimeVue 模块与依赖后删除该模块与测试，并恢复 caomei-ui `useToast`/`useConfirm` 自动导入；S2 起已迁移页面显式从 `caomei-ui` 导入所需 composable。

### 8.2 caomei-ui 1.9.0 迁移/兼容注意项（仅记录，S2 处理）

- **PrimeVue 共存**：当前 `useToast`/`useConfirm` 自动导入仍指向 PrimeVue；现有 19 文件/50 处 `toast.add` 未改，生产实测登录成功 Toast 正常显示。新页面使用 caomei Toast 时显式导入 `useToast`（必要时别名），不要依赖自动导入。
- **Select / AutoComplete**：`modelValue` 空值为 `null`（Select；`allowEmptyValue` 时清除写 `null`，默认空串选项被丢弃并开发期告警）；`required` 仅输出 `aria-required` 并在提供 `name` 时作用于隐藏原生控件，不自动渲染校验错误；开启 `allowEmptyValue` 后原生 `required` 不生效，需提交前自行校验。
- **Dialog**：1.9.0 支持 `maximizable`（最大化/还原按钮，`maximize`/`unmaximize` 事件）；默认不显示，不改变现有页面；S2/S4 订单详情/管理弹窗迁移时按需启用并验证层级/滚动锁定。
- **Locale**：`zh-CN`/`en-US` 预注册；`CaomeiConfigProvider` 当前固定 `zh-CN`，i18n 后置；`registerLocale` 支持运行期响应式更新，后续 i18n 切片再接入。
- **主色差异**：现有 Vuetify 默认 `primary` 为 `#1867C0`，页面背景渐变硬编码 `#1976D2`；S1 按已批准方案将 caomei 主色映射为 `#1976D2`，S2 登录页试点时按视觉基线与设计意图确认是否统一。

### 8.3 S1 验证证据

- 质量门：`pnpm run typecheck`、`pnpm run lint`、`pnpm test`（11 文件/59 例）、`pnpm build`、`stylelint assets/caomei-theme.css` 均通过。
- 视觉基线：重新构建后运行 `node scripts/testing/visual-baseline.mjs` → 18/18 PASS，全部 `diffPixels=0`；基线 PNG 未更新、脚本选择器未改（详见 [tests/visual/README.md](../../tests/visual/README.md)）。
- 真实浏览器（生产 `.output` + Chromium 1259）：`/login` 计算 `--caomei-color-primary=#1976d2`、`--caomei-radius-md=4px`、`.caomei-toast-viewport` 数量 1、Vuetify `.v-application` 存在；模拟登录后 PrimeVue Toast 显示「成功 登录成功」并跳转 `/`；`pageErrors=[]`、`consoleErrors=[]`。
- dev server（Nuxt 4.6.4 + Vite 8.4.4，`127.0.0.1:3106`）：真实 Chromium 打开 `/login` 返回 200，`--caomei-color-primary=#1976D2`、`.caomei-toast-viewport=1`、页面无 `pageerror`/`console error`/404；测试结束已终止 dev 进程。
- 未覆盖：Docker 镜像实际 Node 版本、CI 远端执行、暗色/i18n、页面迁移与视觉差异归因（均属后续切片/外部 CI）。
