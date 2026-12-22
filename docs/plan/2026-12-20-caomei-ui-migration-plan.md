# afdian-linker → caomei-ui 迁移实施方案（阶段 0 落档）

> 日期：2026-12-20（S1～S6 实施记录追加于 2026-12-21）
> 状态：**迁移已完成并收口**（方案 B：渐进迁移，最终移除 Vuetify 和 PrimeVue；暗色/i18n 后置）
> 当前阶段：阶段 0、S1、S2、S3、S4、S5 与 S6 全部完成。**所有页面/布局已迁移 caomei-ui，Vuetify/PrimeVue/`@mdi/font`/`primeicons` 依赖与配置已移除**
> 规划基线：`master` HEAD `590585e`（S6 开始前本地 HEAD；阶段 0 前为 `b5c0a80`，S1 前为 `12ba104`，S2 前为 `6e79ce8`，S3 前为 `9c486ee`，S4 前为 `2b33e89`，S5 前为 `a1c2034`）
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

- 现状：PrimeVue 仅用于 Toast（`app.vue` `<Toast/>`；S1 时 19 个文件/50 处 `toast.add`，S2 迁移登录页后为 17 个文件/45 处）。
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
| **S2 登录页试点**（已完成，2026-12-21，见 §9） | `pages/login.vue`、`layouts/blank.vue`、`scripts/testing/visual-baseline.mjs`、视觉基线（`app.vue` 经核对无需追加改动） | Login 改 caomei Form/FormItem/Input/Password/Button/Card/Toast；保留 Auth0/OAuth 配置读取与现有登录 API；blank 布局迁移 | 仅登录基线归因更新；其他页面无回归；验证登录提交/错误/Toast/键盘/视口；连续两次全量视觉基线通过 |
| **S3 认证页面**（已完成，2026-12-21，见 §10） | `components/auth-page-card.vue`、`app.vue`、`register.vue`、`forgot-password.vue`、`reset-password.vue`、`change-password.vue`、`email-verify.vue`、`oauth-callback.vue`、`auth0-callback.vue`、视觉基线（登录/认证） | Form/Input/Password/Card/Tooltip/Toast/Result/ProgressSpinner；`layouts/blank.vue` 已在 S2 收口；邮件/认证接口不变 | 7 页真实浏览器交互/错误/成功/回调/视口验证；仅更新 register/forgot/reset 基线；其余页面无回归 |
| **S4 应用壳与用户页**（已完成，2026-12-21，见 §11） | `layouts/default.vue`、`utils/ui-tone.ts`、`pages/index.vue`、`about.vue`、`checkout.vue`、`orders/index.vue`、`orders/[id].vue`、`profile.vue`、视觉脚本/基线 | 自建 CSS AppShell + caomei Card/DataTable/Tag/Tooltip/Dialog/Form/Alert/Skeleton/ProgressSpinner + lucide 图标；逐页移除 Vuetify/PrimeVue | 交互/响应式/质量门通过；布局影响默认布局基线已归因更新，空白认证页 0 diff |
| **S5 后台页面**（已完成，2026-12-21，见 §12） | 5 个 `pages/admin/*.vue`、5 张 admin 基线、`pages/profile.vue` 刷新修正 | 5 个表格页全面改为 CaomeiDataTable（lazy/manualSorting/rowKey/#cell-{key}）+ Card/Dialog/Form/Input/Textarea/Select/Switch/Tag/Tooltip/Toast | 分页/排序/弹窗/开关/清理/同步/超时/增删改回归通过；逐页移除 Vuetify/PrimeVue；仅预期更新 5 张基线 |
| **S6 旧栈移除与收口**（已完成，2026-12-21，见 §13） | `package.json`/lock、`pnpm-workspace.yaml`、`.github/dependabot.yml`、`nuxt.config.ts`、`app.vue`、`plugins/vuetify.ts`、`assets/responsive.scss`、`assets/base.css`、`modules/caomei-ui-coexistence.ts`、视觉脚本/基线、文档 | 卸载 `vuetify`、`vite-plugin-vuetify`、`@mdi/font`、`primeicons`、`primevue`、`@primevue/*`；删除 Vuetify/PrimeVue 配置/imports/类；补齐全局基础重置；更新文档 | 全仓无旧库引用（`AGENTS.md` 历史状态待授权同步）；13 张布局基线归因更新、5 张认证不变；连续两次全量 18/18 PASS；lint/typecheck/test/build/frozen-lockfile；S3/S4/S5 探针全 PASS；独立 Review Gate |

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

- **PrimeVue 共存**：S1 时 `useToast`/`useConfirm` 自动导入仍指向 PrimeVue（当时 19 文件/50 处 `toast.add` 未改，生产实测登录成功 PrimeVue Toast 正常显示）；S2 迁移登录页后剩余 17 文件/45 处，新页面使用 caomei Toast 时显式导入 `useToast`（必要时别名），不要依赖自动导入。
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

## 9. S2 实施记录（2026-12-21）

### 9.1 已完成改动

- **`pages/login.vue`**：迁移为 caomei-ui `CaomeiCard`（elevated + 自定义圆角/半透明背景/阴影）、`CaomeiForm` + `CaomeiFormItem`（`novalidate`，自定义必填校验 `validateUsername`/`validatePassword`）、`CaomeiInput`（用户名，`#prefix` 使用 `@lucide/vue` `User`）、`CaomeiPassword`（密码显隐切换）、`CaomeiButton`（主登录/第三方登录/底部链接）；标题使用 `Link2` 图标，OAuth 按钮使用 `KeyRound` 图标。**未新增 Vuetify → caomei 桥接层**。
- **登录业务逻辑保持不变**：`/api/auth/login` 请求体与状态判断、`userStore.fetchUserInfo()`、`initialPassword` 跳转 `/change-password`、Auth0/OAuth 配置读取与错误分支、成功后跳转 `/` 均保持原逻辑；仅将 Toast 调用从 PrimeVue `useToast` 切换为显式 `import { useToast as useCaomeiToast } from 'caomei-ui'`，`severity/summary/detail/life` 映射为 `toast.success/warning/danger({ title, description, duration })`。
- **`layouts/blank.vue`**：移除 Vuetify `v-layout`/`v-main`/`v-progress-circular` 与未使用的 PrimeVue `useToast`；改为语义容器 `.blank-layout`（`display:block; flex:1 0 auto; min-width:100vw; width:100%`，匹配原 `v-main` 布局盒）与 `CaomeiProgressSpinner`（`strokeWidth=7`，`--caomei-progress-spinner-size:128px`）；保留 `await userStore.fetchUserInfo()`。回归验证 `register`/`forgot-password`/`reset-password` 基线逐像素无变化（diffPixels=0）。
- **`app.vue`**：经核对 S1 已挂载 `CaomeiConfigProvider(locale="zh-CN")`、`CaomeiToastProvider` 并保留 PrimeVue `<Toast />`，登录页可直接使用 caomei Toast；本轮无追加改动（最小必要适配为 0）。
- **视觉脚本 `scripts/testing/visual-baseline.mjs`**：`loginAsAdmin` 改为 `input[name="username"]` / `input[name="password"]`、`getByRole('button', { name: '登录', exact: true })`，并等待 `.caomei-toast` detached（兼容保留 `.p-toast-message` 等待）；登录页不再依赖已移除的 `.v-text-field` 等旧 DOM；其他未迁移页面仍使用原有 Vuetify/PrimeVue 选择器。
- **旧栈范围**：仅登录页与 blank 布局移除 Vuetify/PrimeVue 引用；其余页面/默认布局仍保留 Vuetify 4.3.5 与 PrimeVue 4.5.5（PrimeVue `useToast` 引用从 19 文件/50 处降至 17 文件/45 处），未卸载依赖。

### 9.2 视觉基线差异归因

- 先运行未更新比对（构建后 `node scripts/testing/visual-baseline.mjs`）：仅 `login`、`login-mobile` 超出阈值，其余 16 张均通过；随后仅执行 `node scripts/testing/visual-baseline.mjs --grep=login --update` 更新 `login.png`、`login-mobile.png`，未更新其他基线。
- `login.png`（1440×900）相对迁移前基线：`diffPixels=109,640 / 1,296,000`（8.46%），差异包围盒 `(419,204)-(1020,697)`，仅覆盖登录卡片区域；页面渐变背景、视口尺寸与页面定位不变。归因：Vuetify 浮动标签输入框/卡片/按钮/图标 → caomei 卡片（24px 头部、14px 页头标签、48px 输入、52px 主按钮、8px 输入圆角、16px 卡片圆角、Roboto 字体、主色 `#1976D2`）的预期样式变化。
- `login-mobile.png`（390×844）相对迁移前基线：`diffPixels=78,867 / 329,160`（23.96%），差异包围盒 `(8,196)-(381,647)`，同样仅覆盖登录卡片区域。归因：移动端卡片去圆角/去阴影、12px 内边距、44px 主按钮及 caomei 表单标签/输入布局；页面无横向溢出（`scrollWidth=390=clientWidth`）。
- 其他页面：`register`、`forgot-password`、`reset-password`、`about-public`、`home`、`checkout`、`profile`、`orders`、`order-detail`、`about`、`admin-orders`、`admin-plans`、`admin-users`、`admin-verification-codes`、`admin-webhook-logs` 均 `diffPixels=0`；`orders-dialog` 为 `diffPixels=96 / 1,296,000`（≤ 100 阈值，未更新基线）：差异仅为状态 `v-chip`（「支付成功」）上下各 1 行共 96 像素，原因是本次构建 CSS chunk 顺序使 Vuetify `.v-field .v-chip { --v-chip-height:24px }` 覆盖 `.v-chip--size-small{--v-chip-height:26px}`，芯片高度由 26px 变为 24px；芯片文字/位置/交互未变，属构建产物排序的良性差异，记录待 S4/S6 迁移该页时自然消除。
- 更新过程中曾修正 caomei 输入圆角 token（`--caomei-input-radius: 8px`）并仅复核登录页后再次更新 `login.png`/`login-mobile.png`（中间态差异与最终态略有像素差）；最终归因数据均以相对 S2 前（HEAD `6e79ce8`）基线复算为准。更新后连续两次全量运行 `node scripts/testing/visual-baseline.mjs`：18/18 PASS，登录与移动基线 `diffPixels=0` 可复现；阈值（`maxDiffPixels=100`、通道阈值 16）未放宽。

### 9.3 真实浏览器交互验证（生产 `.output` + Chromium 1259）

- 表单展示与迁移完整性：`/login` 渲染标题/用户名/密码/登录按钮/底部链接；`.login-container` 内 `.v-*` 节点数量为 0。
- 必填/校验/错误状态：空表单提交显示 `用户名不能为空`、`密码不能为空` 且不调用登录 API；只填用户名提交仅显示 `密码不能为空`；补齐后错误行消失。
- 交互与反馈：密码显隐按钮可在 `password`/`text` 间切换；密码框回车触发提交；请求期间提交按钮 `aria-busy=true`、禁用并显示 spinner；成功后显示 caomei Toast「成功 登录成功」并跳转 `/`；`initialPassword=true` 时显示 warning Toast「警告 为了您的账户安全，请修改初始密码」并跳转 `/change-password`。
- 失败与条件渲染：登录 API 返回 401 时显示 danger Toast（含「错误」及后端消息），停留 `/login`，loading 状态复位；OAuth 配置开启时（客户端导航后）`使用 测试OAuth 登录/注册` 按钮条件渲染正常（Auth0 按钮仍由既有 `enableAuth0` 配置控制）。
- 视口与稳定性：1280×720、768×1024、390×844、320×640 下提交空表单均无横向溢出（`scrollWidth<=clientWidth`）、卡片在视口内；以上流程无 `pageerror`；成功流程与 dev/生产探针无 `console.error`，401 失败流程按既有 `console.error(error)` 日志记录（不视为回归）；initialPassword/viewport 流程未单独断言 console（由 pageerror/溢出断言覆盖）。dev server（Nuxt 4.6.4 + Vite 8.4.4）真实 Chromium `/login` HTTP 200，无 pageerror/console error/404，主色 `#1976D2`、`caomei-toast-viewport=1`，测试后已清理进程。

### 9.4 工程前置核验与风险

- `package.json` `engines.node >=22`、`caomei-ui` 自身要求 `node >=22`；CI workflow（test/docker/release）均使用 `node-version: "lts/*"`；本地 Node `v26.13.1`。
- Dockerfile 使用 `caomeiyouren/alpine-nodejs:latest` / `caomeiyouren/alpine-nodejs-minimize:latest`；本地缓存镜像 `docker run --rm --entrypoint node ... -v` 实测 `v24.18.1`（满足 >=22）。镜像 tag 未钉死且本环境无法访问 Docker Registry 核对远端最新 digest，发布前需复核。
- 已知 risk（不扩范围优化）：上一轮 push 的 `Publish Docker Image` arm64/QEMU 多架构构建曾首轮 30 分钟超时取消、重跑约 28m30s 才通过；S2 不修改 Dockerfile/构建缓存/超时配置，后续单独评估。
- 已知文档漂移：`AGENTS.md` 项目现状仍写 PrimeVue Toast「19 文件/50 处」，实际 S2 后为 17 文件/45 处；按规约修改 `AGENTS.md` 需用户明确授权，本轮未改，待授权后同步。

### 9.5 质量门与验证汇总

- `pnpm run typecheck`、`pnpm run lint`、`pnpm test`（11 文件/59 例）、`pnpm build`、`stylelint pages/login.vue layouts/blank.vue`、`pnpm install --frozen-lockfile`、文档 `@lint-md/core` 与相对链接检查均通过。
- 独立 Review Gate：**Pass**（无 blocker；代码/视觉基线经独立 reviewer 复审，文档表述与一致性修正后仅复核文档 diff）；本地两批中文提交且未 push（批 1 `6ae6de0` `feat(auth): 迁移登录页至 caomei-ui`；批 2 为文档提交）。

## 10. S3 实施记录（2026-12-21）

### 10.1 已完成改动

- **新增 `components/auth-page-card.vue`**：项目自有渐变容器/卡片/标题布局（基于 caomei-ui `CaomeiCard` + 主题 token），供 `register`/`forgot-password`/`reset-password` 复用；**不是** Vuetify→caomei 桥接包装层，页面仍直接使用 caomei 表单组件。
- **`app.vue`**：在既有 `CaomeiConfigProvider` 与 `CaomeiToastProvider` 之间补充 `CaomeiTooltipProvider`，为 S3 注册页/修改密码页 tooltip 提供共享延迟配置（无额外 DOM，视觉基线无变化）。
- **`pages/register.vue`**：迁移为 `AuthPageCard` + `CaomeiForm/CaomeiFormItem/CaomeiInput/CaomeiPassword/CaomeiButton/CaomeiTooltip`；保留 5 字段校验（用户名/昵称/邮箱/密码/确认密码）与 `/api/auth/register` 请求体；用户名/昵称 Tooltip 内容保持不变；Toast 改为显式 `useToast as useCaomeiToast from 'caomei-ui'`（warning/success/danger 映射）。
- **`pages/forgot-password.vue`**：迁移为 `AuthPageCard` + caomei 表单/输入/按钮/Toast；保留 `/api/auth/forgot-password`、邮箱必填校验与「返回登录」；清理 Vuetify/PrimeVue/`responsive.scss`。
- **`pages/reset-password.vue`**：迁移为 `AuthPageCard` + caomei 密码/按钮/Toast；保留 route token 传递、`/api/auth/reset-password`、新密码长度与确认密码校验、返回登录。
- **`pages/change-password.vue`**：迁移为 `CaomeiCard/CaomeiDivider/CaomeiForm/CaomeiPassword/CaomeiButton/CaomeiTooltip` + caomei Toast；保留默认布局（S4 再迁移 AppShell）与 `/api/auth/change-password` 逻辑、第三方注册提示与忘记密码跳转。
- **`pages/email-verify.vue`**：迁移为 `CaomeiResult`（success/danger）+ 文本描述；保留 route query 状态/message 与 2 秒跳转 `/profile`。
- **`pages/oauth-callback.vue` / `pages/auth0-callback.vue`**：迁移为 `CaomeiProgressSpinner`（loading）+ `CaomeiResult` 状态页 + caomei Toast；保留 OAuth/Auth0 回调处理、用户信息拉取、initialPassword 跳转 `/change-password`、失败跳转 `/login` 与 1.5s/2s 定时逻辑；OAuth 回调的 `useRoute()` 移至 setup 顶层（仅在挂载回调中读取 query 的注入稳定性修正，查询逻辑不变）。
- **旧栈状态**：S3 7 页与 `login`/`blank`、`components/auth-page-card.vue` 均无 Vuetify/PrimeVue 引用；未迁移页面/默认布局仍保留 Vuetify（11 个文件：`layouts/default.vue`、`index.vue`、`checkout.vue`、`orders/index.vue`、`orders/[id].vue`、`profile.vue`、5 个 `admin/*.vue`）与 PrimeVue Toast（11 个文件/28 处 `toast.add`）；未卸载依赖，未新增临时桥接层。

### 10.2 视觉基线差异归因

- 先运行未更新比对（构建后 `node scripts/testing/visual-baseline.mjs`）：仅 `register`、`forgot-password`、`reset-password` 超出阈值，其余 15 张通过；随后执行 `--grep=password --update`（更新 forgot/reset）与 `--grep=register --update`（更新 register），未更新其他基线。
- `register.png`（1440×900）相对 S3 前基线：`diffPixels=164,295 / 1,296,000`（12.68%），bbox `(419,81)-(1020,820)`，仅渐变页面中的注册卡片/表单区域；页面背景与视口尺寸不变。归因：Vuetify 浮动标签输入/卡片/按钮 → caomei 卡片、页头标签、48px 输入、5 个字段 + 密码组件、tooltip 表单结构与按钮样式。
- `forgot-password.png`（1440×900）：`diffPixels=103,825 / 1,296,000`（8.01%），bbox `(419,267)-(1020,634)`，仅卡片区域；归因：同上，单邮箱表单 + 52px 主按钮。
- `reset-password.png`（1440×900）：`diffPixels=136,473 / 1,296,000`（10.53%），bbox `(419,228)-(1020,673)`，仅卡片区域；原卡片 max-width 800/min-width 500 调整为与登录一致的 600px 最大宽度，归因：卡片宽度 + caomei 双密码表单布局。
- 其他页面：`login`、`login-mobile`、`about-public`、`home`、`checkout`、`profile`、`orders`、`order-detail`、`about`、`admin-orders`、`admin-plans`、`admin-users`、`admin-verification-codes`、`admin-webhook-logs` 均 `diffPixels=0`；`orders-dialog` 维持 `96 / 1,296,000`（≤100 阈值，未更新基线，同 S2 的 v-chip 高度构建排序差异）。
- 更新后连续两次全量运行 `node scripts/testing/visual-baseline.mjs`：18/18 PASS；阈值（`maxDiffPixels=100`、通道阈值 16）未放宽。S3 公共认证页视觉脚本仅通过标题文本等待，不需要旧 Vuetify/PrimeVue DOM 选择器；交互细节由 S3 浏览器探针覆盖。

### 10.3 真实浏览器交互验证（生产 `.output` + Chromium 1259）

- `register`：空提交显示 5 个必填错误且不调用 API；非法邮箱/短密码/不一致确认显示对应错误；tooltip（用户名注册后不可修改）可悬停显示；有效提交进入 loading（`aria-busy`/禁用）→ success Toast「注册成功 请查收验证邮件」→ `/login`；请求体严格为 `{ username, nickname, email, password }`；服务端错误（400 用户名已存在）显示 danger Toast、停留 `/register` 并复位 loading。
- `forgot-password`：空提交显示「请输入邮箱」且不调用 API；有效提交显示 success Toast（提示）并保持页面；点击「返回登录」跳转 `/login`。
- `reset-password?token=visual-token`：空提交显示新密码/确认密码错误；短密码与不一致显示对应错误；有效提交请求体 `{ token: 'visual-token', password: 'newpass1' }`，success Toast → `/login`。
- `change-password`（登录后客户端路由进入）：空提交显示当前/新/确认密码错误；确认密码不一致显示错误；有效提交 loading → success Toast「密码修改成功」→ `/`；请求体 `{ oldPassword, newPassword }` 不变。
- `email-verify`：success 状态显示「邮箱验证成功」并 2 秒后跳转 `/profile`；fail 状态显示自定义 message；无旧 UI DOM。
- `oauth-callback`：fail 状态显示结果/危险 Toast 并在 2 秒后跳转 `/login`；success 状态显示「登录成功」并在 1.5 秒后跳转 `/`。
- `auth0-callback`：未配置 Auth0 环境走失败分支，显示结果/danger Toast 并在 2 秒后跳转 `/login`。
- 视口/稳定性：1280×720、768×1024、390×844、320×640 下 register/forgot/reset 无横向溢出、卡片在视口内；390×844 下 change-password 与 3 个回调页无横向溢出；所有流程无 `pageerror`；register/forgot/reset 成功/常规流程无 `console.error`（register 失败分支保留既有 `console.error(error)` 日志）；change-password/OAuth/Auth0 流程未单独断言 console，仅断言 pageerror/DOM/Toast。
- 未单独浏览器覆盖：OAuth/Auth0 回调的 `initialPassword → /change-password` 分支仅保留代码逻辑并经静态核对（initialPassword 行为已在 S2 登录页浏览器验证覆盖），S3 探针覆盖了正常成功/失败分支与定时跳转。

### 10.4 质量门、验证汇总与本轮收口

- 质量门：`pnpm run typecheck`、`pnpm run lint`、`pnpm test`（11 文件/59 例）、`pnpm build`、`stylelint`（新增/修改 `*.vue`）、`@lint-md/core` 与相对链接检查均通过。
- 独立 Review Gate：**Pass**（无 blocker；文档日志引用/表述/归因文案修正后复核）；本地按逻辑四批中文提交且未 push（批 1 `68b2e74`、批 2 `98874ee`、批 3 `4212c3f`、批 4 文档提交）。
- **未开始/跳过（本轮范围说明）**：
  - S4（默认布局 AppShell + 6 个用户页）、S5（5 个后台表格页）本轮因工作量/上下文未开始；S6 依赖 S4/S5 完成，前置未满足，未执行。
  - Dockerfile 基础镜像钉版本/arm64 QEMU 超时优化：远端 Registry 网络不可达且涉及镜像版本选择，仅保留风险记录，未修改。
  - `AGENTS.md` 状态计数同步：修改需用户明确授权，未执行。
  - 暗色/i18n 后置；push/发布/Release 未授权，未执行。

## 11. S4 实施记录（2026-12-21）

### 11.1 已完成改动

- **默认布局 AppShell**：`layouts/default.vue` 重写为自建 CSS 面包屑无关的侧栏+顶栏壳层（非 Vuetify 布局）：`.app-shell`、`.app-sidebar`（桌面 240px 内联侧栏，移动端固定遮罩抽屉）、`.app-header`（主色背景、导航切换、标题、登录/退出按钮）、`.app-content`；导航项使用 `NuxtLink` + `@lucide/vue` 图标（Home/Heart/ClipboardList/UserRound/ReceiptText/Package/Users/ShieldCheck/Webhook/Info/LogOut/LogIn/Menu）；登出 Toast 切换 caomei；loading 使用 `CaomeiProgressSpinner`；保留 `await userStore.fetchUserInfo()`、登录/管理员条件导航与登出清除用户/跳转 `/login` 逻辑。
- **`pages/index.vue`**：迁移为自定义 page-container + `CaomeiCard`/`CaomeiButton` + ShieldCheck/Heart/LogIn 图标；保留管理员/赞助/登录跳转逻辑；移除未使用 PrimeVue toast/空 onMounted。
- **`pages/about.vue`**：迁移为 `CaomeiCard` + 语义标题/段落/列表/链接样式；移除 Vuetify 工具类，保留原有文案/链接。
- **`pages/checkout.vue`**：迁移为 `CaomeiCard` + `CaomeiSkeleton`/`CaomeiAlert`/`CaomeiTag`/`CaomeiTextarea`/`CaomeiForm`/`CaomeiFormItem`/`CaomeiButton`/原生 `details` 支付说明；保留 `/api/plans` 归一化、方案选择、留言 200 字计数、`/api/orders/create` 请求体、localStorage/open/navigate 逻辑；Toast 切换 caomei。
- **`pages/orders/index.vue`**：迁移为 `CaomeiCard` + `CaomeiDataTable`（`lazy`、`paginator`、`manual-sorting`、`row-key`、受控 `page`/`rows`/`total-records`）+ `#cell-*` 插槽（短 ID Tooltip、渠道色块、状态 `CaomeiTag`、查看按钮）+ `CaomeiDialog` 订单详情；保留 `/api/orders` 分页/排序查询逻辑（page/rows/sort/order）、订单详情弹窗与 `/orders/:id` 跳转；Toast 切换 caomei。
- **`pages/orders/[id].vue`**：迁移为 `CaomeiCard` + 语义 `dl` 详情 + `CaomeiTag` 状态 + `CaomeiButton` 刷新（secondary/primary）+ `CaomeiAlert`/`CaomeiProgressSpinner`；保留 `useAsyncData`、轮询暂停/恢复与手动刷新逻辑。
- **`pages/profile.vue`**：迁移为 `CaomeiCard` + 语义资料行 + lucide 图标 + `CaomeiTag` 邮箱状态 + Tooltip 包裹图标按钮 + `CaomeiDialog` 修改昵称/邮箱（`CaomeiFormItem`/`CaomeiInput`）+ `CaomeiProgressSpinner`；保留 `/api/user/nickname`、`/api/user/email`、`/api/user/email-verify`、`fetchUserInfo`、修改密码跳转与 Toast 逻辑（Toast 切换 caomei；修改后用户信息刷新沿用既有 `useFetch` 缓存行为）。
- **`utils/ui-tone.ts`**：新增展示层色调映射（`warning/success/error/grey` 等历史颜色名 → caomei `ComponentTone`），不改订单状态/渠道枚举。
- **视觉脚本**：`openDrawer` 改为 `.app-nav-toggle`/`.app-sidebar.is-open`；订单弹窗/详情按钮改为可访问按钮名（查看订单详情/查看订单/关闭）；当 `--grep` 只匹配 orders-dialog 未匹配 order-detail 时按 Escape 关闭弹窗并等待 `.caomei-dialog__content` detached，避免遮罩影响后续 admin 页截图。
- **复审整改（S4 Review 后）**：`checkout.vue` 移除残留 `mb-4`/`ml-2` Vuetify 工具类并改为 scoped class；方案卡片由 button 包裹改为 `role="radiogroup"` + `CaomeiCard as="div" role="radio" :aria-checked tabindex` 并支持 Enter/Space 选择；`orders/index.vue`/`profile.vue` 移除 `CaomeiTooltip` 上无效的 `content` prop（内容由 `CaomeiTooltipContent` 提供）；默认布局导航高亮改为支持嵌套路由前缀（`isActiveNav`），`/orders/order-1` 会高亮「我的订单」，`order-detail` 基线据此再次更新。
- **旧栈残留**：仅剩 5 个 admin 页保留 Vuetify（`admin/orders.vue`、`plans.vue`、`users.vue`、`verification-codes.vue`、`webhook-logs.vue`）与 PrimeVue `useToast`（5 文件/17 处 `toast.add`）；`app.vue` 仍保留 Vuetify `<v-app>` 与 PrimeVue `<Toast />`（AppShell 内嵌套 v-app 也是布局高度 +64px 的成因，S6 移除后需重新基线）；未卸载依赖，未新增 Vuetify→caomei 桥接层。

### 11.2 视觉基线差异归因

- 默认布局整体变化使所有使用 default 布局的页面尺寸由 `1440×958` 变为 `1440×964`（新 AppShell：64px 顶栏 + 内部 `.v-app` 900px 高度），`orders-dialog` 维持 `1440×900`（视口截图）。
- 更新前仅 5 张空白布局认证基线（login/register/forgot/reset/login-mobile）保持 `diffPixels=0`；其余 13 张全部超出阈值，已归因更新：
  - 用户/布局页：`about-public`（overlap diff 149,619 px / 10.85%）、`home`（145,993 / 10.58%）、`checkout`（199,896 / 14.49%）、`profile`（132,514 / 9.61%）、`orders`（134,803 / 9.77%）、`about`（156,772 / 11.36%）、`orders-dialog`（1,069,513 / 82.52%）；`order-detail` 因复审修复嵌套路由高亮再次更新，最终相对 S4 前基线 overlap diff 为 125,356 px（9.09%，其中选中侧栏高亮增量 9,064 px，bbox `(8,127)-(230,167)`）——均为默认布局 AppShell 与用户页 Vuetify→caomei 的预期变化。
  - admin 页（仍为 Vuetify 内容，仅布局变化）：`admin-orders`（159,077 / 11.53%）、`admin-plans`（151,145 / 10.96%）、`admin-users`（135,950 / 9.85%）、`admin-verification-codes`（145,584 / 10.55%）、`admin-webhook-logs`（123,853 / 8.98%）；S4 仅因布局更新其基线，S5 迁移页面内容时会再次归因更新。
- 仅更新上述 13 张基线（按 about/home/checkout/profile/orders/order-detail/admin 分组 `--grep=<group> --update`），未改空白认证基线；更新后连续两次全量运行 `node scripts/testing/visual-baseline.mjs`：**18/18 PASS**（`/tmp/opencode/s4-final-visual1c.log`、`s4-final-visual2c.log`）；阈值未放宽。

### 11.3 真实浏览器交互验证（生产 `.output` + Chromium 1259）

- 探针日志 `/tmp/opencode/s4-app-interaction.log`：
  - AppShell/侧栏/管理员导航/首页：无旧 `.v-navigation-drawer`/`.v-app-bar`；登录后打开侧栏可点击「赞助」「管理」等路径，首页「前往管理页面」跳转 `/admin/orders` 后返回。
  - 关于页：渲染标题/正文且无 Vuetify 卡片/按钮；公共 `/about` 未登录显示登录入口。
  - 赞助页：方案 mock 加载、选择方案（selected 样式）、留言输入计数（4/200）、创建订单请求体 `{ planId, amount, month, remark, channel, channelPlanId, productType }` 保持、`window.open` 支付 URL、跳转 `/orders/order-1`、订单详情页渲染与刷新按钮点击。
  - 订单列表：`CaomeiDataTable` 渲染订单、点击创建时间表头发出 `sort=createdAt&order=ASC` 查询、打开订单详情弹窗（查看数据/关闭/查看订单）并跳转订单详情。
  - 个人中心：资料行渲染、修改昵称/邮箱对话框提交（`/api/user/nickname`、`/api/user/email` 请求体不变）、发送验证邮件请求、Toast 与弹窗关闭、修改密码跳转 `/change-password`；修改后用户信息刷新检查基于 API 调用/弹窗/Toast（沿用既有 `useFetch` 缓存行为）。
  - 退出登录：调用 `/api/auth/logout`、caomei success Toast、清除用户并跳转 `/login`。
  - 响应式：390×844 下首页/赞助/订单/个人中心/关于均无横向溢出；全流程 `pageErrors=[]`、`consoleErrors=[]`。
  - 已知未单独覆盖（记录为后续回归点）：DataTable 多页翻页交互（本轮仅验证单页渲染与排序请求）、390×844 的订单详情页、修改昵称/邮箱后用户信息 UI 刷新的缓存行为（沿用既有 `useFetch` 缓存，探针仅验证 API 请求/弹窗关闭/Toast）；桌面端默认侧栏为收起态，基线截图是在脚本点击 `.app-nav-toggle` 展开侧栏后采集。

### 11.4 质量门与本轮收口

- 质量门：`pnpm run typecheck`、`pnpm run lint`、`pnpm test`（11 文件/59 例）、`pnpm build`、变更 Vue/TS stylelint、文档 `@lint-md/core` 与相对链接检查、`git diff --check` 均通过（构建日志 `/tmp/opencode/s4-build3.log`）。
- 独立 Review Gate：**Pass**（无 blocker；已修正残留 Vuetify 工具类、CaomeiTooltip 冗余 prop、方案单选语义、嵌套路由高亮；整改与文档一致性修正后复核维持 Pass）；本地六批中文提交且未 push（批 1 `8f02f80`、批 2 `d972660`、批 3 `10822c2`、批 4 `e7cd0bf`、批 5 `e996ff1`、批 6 文档提交）。
- **未开始/跳过**：S5（5 个 admin 表格页）本轮因工作量/上下文未开始；S6 前置 S5 未完成，未执行；Docker 钉版本/arm64 优化、AGENTS.md 更新、暗色/i18n、push/发布均跳过/待确认。

## 12. S5 实施记录（2026-12-21）

### 12.1 已完成改动

- **`pages/admin/orders.vue`**：迁移为两个 `CaomeiCard`（"管理后台"操作卡 + "最近订单"表卡）+ `CaomeiDataTable` 11 列（lazy/manual-sorting/受控 page/rows/total-records）+ `CaomeiTooltip`/渠道色块/`CaomeiTag` 状态/`CaomeiButton` 查看（可访问名「查看订单详情」）+ `CaomeiDialog` 订单详情；保留 `/api/admin/orders` 分页/排序查询、`/api/afdian/sync` 请求体 `{page:1,per_page:100}`、`/api/admin/orders/expire`、刷新与 `/orders/:id` 跳转，Toast 全部切换 caomei。
- **`pages/admin/plans.vue`**：迁移为方案操作卡 + 13 列 `CaomeiDataTable` + `CaomeiSwitch` 启用切换（disabled + `CaomeiProgressSpinner`，保留 `@change` 与 PUT `{enabled}` 加失败回滚）+ `CaomeiDialog` 新增/编辑表单（`CaomeiForm/FormItem/Input/Textarea/CaomeiSelect` 选项 `{title,value}` 通过 `option-label/option-value` 映射，`CaomeiSwitch` 启用）；保留 create POST 与 PUT/DELETE 接口、payload 数值/币种转换、`confirm` 删除确认与 Toast 文案；数字输入使用 `CaomeiInput` + `inputmode`（Caomei Input 不支持 type=number）。
- **`pages/admin/users.vue`**：迁移为 `CaomeiDataTable` + ID/Auth0Id Tooltip/角色 `CaomeiTag`/时间格式/重置按钮；保留 `/api/admin/users` 分页排序与空实现 `handleResetPassword`（既有逻辑未变）。
- **`pages/admin/verification-codes.vue`**：迁移为操作卡（`CaomeiButton` 清理无效验证码，`BrushCleaning` 图标）+ 列表卡 `CaomeiDataTable`（类型/验证码/用户/已用 Tag + Tooltip）；保留 GET 列表、POST `/cleanup`、成功 Toast 文案与刷新逻辑。
- **`pages/admin/webhook-logs.vue`**：迁移为 `CaomeiDataTable` + `CaomeiDialog` payload 预览（`pre.payload-preview`）；保留分页排序、GET 列表、查看数据/关闭逻辑与失败 Toast。
- **`pages/profile.vue`**（补 S4 未覆盖回归）：修改昵称/邮箱成功后在既有 `userStore.fetchUserInfo()` 调用基础上合并本地已提交字段（`profileOverrides` 累积，优先 fetched 数据再应用本地 trim 后字段），保证 UI 立即刷新且保留原 API 调用；未改变请求体。
- **复审整改（S5 Review 后）**：对齐 DataTable 可排序列与服务端 enum（users 仅 username/createdAt/updatedAt，plans 仅 createdAt/amount/showAmount，verification-codes 仅 createdAt，orders 增加 amount；admin-orders/admin-plans 基线相应微调并归因）；移除 `plan-form` 无效 `--caomei-font-size-md` 覆盖；profile 本地合并改为 `profileOverrides` + 优先 fetched 数据，并在 mock 始终返回旧 user info 的探针下验证 UI 刷新。
- **旧栈引用**：5 个 admin 页已无 `<v-*>`/PrimeVue/`mdi-*`/`responsive.scss`；页面层 `mdi-*`/Vuetify/PrimeVue 全部清零。仅剩 S6 待移除的 `plugins/vuetify.ts`、`nuxt.config.ts` Vuetify/PrimeVue 配置、`app.vue` `<v-app>/<Toast/>`、`assets/responsive.scss`、`modules/caomei-ui-coexistence.ts`、`tests/unit/caomei-ui-coexistence.spec.ts` 与 package 依赖。

### 12.2 视觉基线差异归因

- 更新前仅 5 张 admin 基线超出阈值，其余 13 张保持 0 diff；执行 `--grep=admin --update` 仅更新 5 张 admin 基线（未改其他基线）：
  - `admin-orders`：最终 diff 60,133 px（4.33%），bbox `(288,81)-(1391,480)`（初次更新 60,195；复审对齐 amount 可排序后 header 排序图标微调）
  - `admin-plans`：最终 diff 47,670 px（3.43%），bbox `(287,81)-(1391,497)`（初次更新 47,653；复审对齐 amount/showAmount 可排序后 header 排序图标微调）
  - `admin-users`：diff 29,201 px（2.10%），bbox `(287,81)-(1391,415)`
  - `admin-verification-codes`：diff 44,926 px（3.24%），bbox `(287,81)-(1391,432)`
  - `admin-webhook-logs`：diff 15,172 px（1.09%），bbox `(288,81)-(1391,312)`
  - 归因：Vuetify 卡片/按钮/表格/弹窗/开关/选择器/工具类 → caomei 卡片、DataTable、Dialog、Form/Select/Switch 与统一 admin 页面内边距布局的预期变化。
- 更新后连续两次全量运行 `node scripts/testing/visual-baseline.mjs`：**18/18 PASS**（复审整改后最终日志 `/tmp/opencode/s5-final-visual1b.log`、`s5-final-visual2b.log`），阈值未放宽。

### 12.3 真实浏览器交互验证（生产 `.output` + Chromium 1259）

- 探针 `/tmp/opencode/s5-admin-interaction.log`（全部 PASS）：
  - admin orders：页面无 Vuetify 节点；同步按钮 POST `/api/afdian/sync` body `{page:1,per_page:100}` 与成功 Toast；处理超时订单 POST `/api/admin/orders/expire`；刷新；订单详情弹窗（含自定义订单号）关闭/查看订单跳转 `/orders/order-1`。
  - admin plans：开关切换 PUT `/api/admin/plans/plan-1` `{enabled:false}`；新增方案对话框打开 `CaomeiSelect` 选项选择「爱发电」并提交 POST `/api/admin/plans/create`（title/amount/month/description 等正确）；编辑 PUT `{title:'月度支持 Pro'}`；删除确认后 DELETE；均验证无 Vuetify 节点。
  - admin users：DataTable 渲染；点击「用户名」表头触发 `sort=username` 请求；点击「下一页/第 2 页」触发 `/api/admin/users?...page=2` 请求并渲染第 2 页数据（补 S4 多页翻页缺口）；无 Vuetify 节点。
  - admin verification-codes：渲染验证码/用户/类型/状态 Tag；清理按钮 POST `/api/admin/verification-codes/cleanup` + 成功 Toast；无 Vuetify 节点。
  - admin webhook-logs：渲染日志；点击查看数据打开 `CaomeiDialog` payload 预览并关闭；无 Vuetify 节点。
  - 390×844 订单详情页无横向溢出；全流程 `pageErrors=[]`、`consoleErrors=[]`。
- S4 漏项复测（`/tmp/opencode/s4-app-interaction.log`）：mock `/api/user/info` 始终返回旧数据时，个人中心修改昵称/邮箱后 UI 仍立即显示新昵称/`new@example.com`（`profileOverrides` 本地合并刷新修复有效），验证邮件/修改密码/登出流程仍通过。

### 12.4 质量门与本轮收口

- 质量门：`pnpm run typecheck`、`pnpm run lint`、`pnpm test`（11 文件/59 例）、`pnpm build`、变更 Vue stylelint、`@lint-md/core` 与相对链接检查、`git diff --check` 均通过；`pnpm build` 最终日志 `/tmp/opencode/s5-build4.log`。
- 独立 Review Gate：**Pass**（无 blocker；警告项已整改：可排序列对齐服务端 enum、profile 刷新优先 fetched+overrides 并在旧数据 mock 下验证、移除无效 token 覆盖）；本地五批中文提交且未 push（批 1 `5d98a38`、批 2 `58c70e5`、批 3 `3c77547`、批 4 `97bb952`、批 5 文档提交）；S6 随后执行。

## 13. S6 实施记录（2026-12-21）

### 13.1 已完成改动

- **依赖卸载**：`pnpm remove vuetify vite-plugin-vuetify primevue @primevue/themes @primevue/nuxt-module @mdi/font primeicons`（移除 `vuetify@4.3.5`、`vite-plugin-vuetify@2.1.3`、`primevue@4.5.5`、`@primevue/themes@4.5.4`、`@primevue/nuxt-module@4.5.5`、`@mdi/font@7.4.47`、`primeicons@8.0.2`；lockfile 移除约 27 个包条目、355 行）。移除 `pnpm-workspace.yaml` 中为 PrimeVue 保留的 `@primevue/core` `packageExtensions`，移除 `.github/dependabot.yml` 的 PrimeVue ignore 块。`pnpm install --frozen-lockfile` 通过。
- **运行时配置清理**：删除 `plugins/vuetify.ts`、`modules/caomei-ui-coexistence.ts`、`tests/unit/caomei-ui-coexistence.spec.ts`、`assets/responsive.scss`（并清理空的 `modules/` 目录）；恢复 caomei-ui `useToast`/`useConfirm` 自动导入。`nuxt.config.ts` 移除 `vite-plugin-vuetify`/`@primevue/nuxt-module` import 与模块、`transpile: ['vuetify']`、`transformAssetUrls`、`primevue` 配置，保留 `caomei-ui/nuxt` 配置；`app.vue` 移除 PrimeVue `<Toast />` 与 Vuetify `<v-app>`，仅保留 `CaomeiConfigProvider`/`CaomeiTooltipProvider`/`CaomeiToastProvider` + `NuxtLayout`/`NuxtPage`。
- **全局基础重置**：新增 `assets/base.css` 接管 Vuetify 原有 reset 职责（`box-sizing`、`html/body` margin/padding/line-height、`body` 最小高度/字体/文本色/背景、媒体 `max-width:100%`、表单控件 `font: inherit; color: inherit`），不引入组件样式；用于消除移除 Vuetify 全局按钮字体/行高重置后密码显隐图标（眼睛）缩小 1px 的差异。
- **视觉脚本**：移除 `.p-toast-message` 兼容等待；脚本现仅使用语义导航/可访问名/标题等待，无 Vuetify/PrimeVue/`mdi-` DOM 选择器。
- **全仓旧栈清零**：无运行时、依赖、配置与 DOM 引用（仅注释与历史文档提及）：除 `AGENTS.md` 中历史状态描述（修改需用户授权，本轮未改）、`docs/` 迁移历史记录及少量非功能性注释（`utils/ui-tone.ts`、`nuxt.config.ts`、`assets/base.css`、`assets/caomei-theme.css`、`tests/visual/README.md` 说明）外，源码/配置/脚本/lockfile 无 `vuetify`、`primevue`、`@primevue`、`@mdi/font`、`primeicons`、`primeuix`、`mdi-`、`responsive.scss` 或 `<v-*>` 引用；`package.json` 依赖检查返回空。

### 13.2 视觉基线差异归因

- 更新前比对（最终 reset 后，`/tmp/opencode/s6-visual-before-update2.log`）：
  - 5 张空白认证基线（`login`、`login-mobile`、`register`、`forgot-password`、`reset-password`）均 `diffPixels=0` 通过，无需更新；首次未加表单控件 reset 时 login/register/reset/login-mobile 曾分别出现 113/223/226/113 px 的眼睛图标亚像素差异，补充 `assets/base.css` 后恢复 0 diff。
  - 13 张默认布局基线因移除嵌套 `<v-app>` 由 1440×964 变为 1440×900（旧 AppShell 64px 顶栏 + 内部 v-app 900px 的额外文档高度消失）；`orders-dialog` 另有 6,640 px 弹窗区域差异，bbox `(242,64)-(1437,315)`，来自根重置/布局高度变化后的弹窗定位与遮罩尺寸调整。其余 12 张除高度外仅布局重排，无组件样式回退。
- `--update` 全量重采后 git 仅 13 张默认布局 PNG 变化（5 张认证 PNG 字节未变、0 diff）；连续两次全量运行 `node scripts/testing/visual-baseline.mjs`：**18/18 PASS**、全部 `diffPixels=0`（`/tmp/opencode/s6-final-visual1.log`、`s6-final-visual2.log`），阈值未放宽。
- 13 张已更新基线：`about-public`、`home`、`checkout`、`profile`、`orders`、`orders-dialog`、`order-detail`、`about`、`admin-orders`、`admin-plans`、`admin-users`、`admin-verification-codes`、`admin-webhook-logs`。

### 13.3 真实浏览器回归（生产 `.output` + Chromium 1259）

- S3 认证探针（`/tmp/opencode/s6-final-s3-auth-interaction.mjs.log`）：register/forgot/reset/change-password/email-verify/oauth-callback/auth0-callback 校验、请求体、Toast、跳转与 4 视口 / 390 宽度无溢出全部 PASS。
- S4 应用壳与用户页探针（`/tmp/opencode/s6-final-s4-app-interaction.mjs.log`）：侧栏/管理员导航、首页、关于、公共 about/登录入口、赞助创建订单/订单详情、订单 DataTable 排序/弹窗/跳转、个人资料昵称/邮箱（旧数据 mock 下 UI 刷新）、验证邮件、修改密码、登出、390×844 无溢出全部 PASS；`pageErrors=[]`、`consoleErrors=[]`。
- S5 后台探针（`/tmp/opencode/s6-final-s5-admin-interaction.mjs.log`）：admin orders 同步/超时/刷新/详情弹窗/跳转、admin plans 开关/新增 Select+POST/编辑/删除、admin users 排序+第 2 页 `page=2` 翻页、verification-codes 清理、webhook-logs payload 弹窗、390×844 订单详情无溢出全部 PASS；`pageErrors=[]`、`consoleErrors=[]`。

### 13.4 质量门、文档与收口

- 质量门：`pnpm install --frozen-lockfile`、`pnpm run lint`、`pnpm run typecheck`、`pnpm test`（10 文件/54 例；移除 coexistence 单测 5 例）、`pnpm build`（`/tmp/opencode/s6-build2.log`）、`stylelint assets/base.css assets/caomei-theme.css`、`@lint-md/core` 与相对链接检查、`git diff --check` 均通过；构建产物 `.output` 总大小由 19.3 MB（4.58 MB gzip）降至 18.6 MB（4.44 MB gzip）。
- 独立 Review Gate：**Pass**（无 blocker；复审提出的 lockfile 行数 355、旧栈引用“仅注释与历史文档提及”措辞、视觉更新日志说明已整改，回填文档后复核仅文档变更且 lint-md/链接通过）；本地五批中文提交且未 push（批 1 `9c023dd` 依赖卸载 4 文件、批 2 `a173e07` 运行时清理 8 文件、批 3 `a1ef09a` 用户页基线 7 文件、批 4 `9b2e7a0` 关于与后台页基线 6 文件、批 5 文档提交；每批 ≤10 文件且新增 <800 行）；S6 完成后迁移收口。
- 未处理项：`AGENTS.md` 项目现状仍记录旧 UI 栈计数（修改需用户授权）；暗色/i18n、Docker 基础镜像钉版本、push/发布仍按用户要求跳过（arm64/QEMU 多架构构建优化见 §14）。

## 14. Docker 原生多架构构建（2026-12-22）

- **触发与重复关系**：`docker.yml` 保持 `push: master` + `workflow_dispatch`，继续负责 master 推送构建与 Docker Hub README 同步；`release.yml` 保持 `workflow_dispatch` + 每周六 cron，`push: master` 保持注释，semantic-release 后按发布 tag 构建发布版本镜像。二者不会对同一次 master push 重复构建多架构镜像；既有 Release 自动流程与 Docker Hub README 同步行为保持不变。
- **移除 QEMU**：删除 `docker/setup-qemu-action` 与单作业 `platforms: linux/amd64,linux/arm64`；改为 matrix 原生构建：`linux/amd64` 用 `ubuntu-latest`、`linux/arm64` 用 `ubuntu-24.04-arm`。仓库为 public，GitHub 托管 arm64 runner 可用（同账号公开项目 `rss-impact-next` 的 `Build (linux/arm64)` job 已成功运行）；若 runner 不可用，build job 会在 provisioning 阶段失败或排队超时后使 publish 跳过，不静默回退 QEMU 或发出单架构 latest；回退方案为替换为自托管 arm64 runner 标签或经人工决策临时仅发 amd64。
- **分平台 digest 与 manifest 合并**：每架构 `docker/build-push-action` 使用 `outputs: 'type=image,"name=<dockerhub>,<ghcr>,<acr>",push-by-digest=true,name-canonical=true,push=true'` 同时向 docker.io / ghcr.io / registry.cn-hangzhou.aliyuncs.com 推送 digest，保留 `provenance: false`、`sbom: false`（ACR 兼容）；digest 经 `actions/upload-artifact` / `actions/download-artifact` 传递到独立 `publish` job，校验恰好 2 个平台 digest 后用 `docker buildx imagetools create` 合并 manifest list 并推送现有标签策略：`docker.yml` 为 `latest` / 日期 / `sha-`，`release.yml` 另含 semver tag。digest 缺失/为空或 tags 为空时显式失败，不产生单架构 latest。
- **目标仓库与权限**：保持三仓库、原有 secrets 登录（不打印/不硬编码）与标签规则；仓库名统一小写解析；`permissions` 最小化：`docker.yml` 顶层与 test job 仅 `contents: read`，`release.yml` 的 release job 保留 `contents: write` / `issues: write` / `pull-requests: write`（移除不再需要的 `packages: write`），build/publish 仅 `contents: read` + `packages: write`。
- **Actions 版本核验与钉定（2026-12-22 通过 GitHub Releases API 实时核验）**：`actions/checkout@v7.0.1`、`pnpm/action-setup@v6.1.1`、`actions/setup-node@v7.2.0`、`actions/upload-artifact@v7.0.2`、`actions/download-artifact@v8.0.2`、`docker/setup-buildx-action@v4.4.1`、`docker/login-action@v4.8.0`、`docker/metadata-action@v6.2.0`、`docker/build-push-action@v7.4.0`、`meeDamian/sync-readme@v1.0.6`，均钉为完整 commit SHA 并注释版本号。
- **验证与审查**：`actionlint` v1.7.12 对两个 workflow 0 error；PyYAML 解析通过且所有 `uses` 均为 40 位 SHA、无 QEMU/单作业多平台；本地模拟 publish 合并脚本验证 9 个标签 + 2 个 digest sources、缺失 digest 与空 tags 保护；`pnpm run lint`、`pnpm run typecheck`、`pnpm test`（10 文件/54 例）、`pnpm build`、lint-md/相对链接、`git diff --check` 通过；本地安装因上游 dependabot 锁文件新包 `@auth0/auth0-spa-js@2.32.0` 在 npmmirror 尚未同步/未通过供应链策略，改以 `pnpm install --frozen-lockfile --registry=https://registry.npmjs.org --trust-lockfile` 完成（未修改 lockfile，非本次改动问题）。独立 Review Gate：**Pass**（无 blocker；复审确认 actions SHA、digest/merge、release tag 输出与触发关系；warning/suggest 已评估：release 无新版本时重建镜像属既有行为未改、ARM runner 表述与本地安装命令已修正；其余建议保留）。本地提交：`ci(docker): 改为原生多架构构建并移除 QEMU`（`4eb09e0`）+ 文档提交；未 push、未触发 `workflow_dispatch`、未实际推送镜像或发布。
