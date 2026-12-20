# afdian-linker 规划待办（当前阶段与切片）

> 本文件登记用户已批准启动的迁移阶段；仅阶段 0 已完成，后续切片均**未开始**。
> 详细实施方案见 [2026-12-20-caomei-ui-migration-plan.md](./2026-12-20-caomei-ui-migration-plan.md)。
> 当前用户裁定：按方案 B 渐进迁移到 caomei-ui 1.9.0，最终移除 Vuetify 与 PrimeVue；暗色/i18n 后置。

## 当前阶段：阶段 0 — 方案落地 + 迁移前视觉基线 + 必要 AI 基建

状态：**已完成（本批）**；范围仅文档/视觉基线/AI 基建，未改运行代码/配置/依赖。

- [x] 核对 git 状态/基线：`master` HEAD `b5c0a80`（阶段 0 开始前；本地 `origin/master` 引用 `ede9959`，远端 `ls-remote` HEAD 为 `8281b3a`；未 push/fetch/pull）
- [x] 落档方案 B 详细实施方案（依赖升级、Nuxt 模块/主题、PrimeVue Toast 路线、逐页迁移顺序、桥接移除条件、验收/测试/视觉策略、风险与回滚）
- [x] 建立迁移前视觉基线：`tests/visual/` 脚本 + 18 张基线图 + 说明；真实 Chromium 截图；update 后连续两次 compare 全 PASS（diffPixels=0）
- [x] 最小 AI 基建：项目 `AGENTS.md`（仅项目差异/迁移约束/验证与证据路径）；不复制全局规范正文、不新建冗余 `docs/standards` 副本
- [x] 文档索引/Backlog 同步：`docs/plan/README.md`、`docs/plan/backlog.md`、`docs/README.md`
- [x] 文档门禁/质量门（lint-md、相对链接、test、lint）+ 独立 Review Gate Pass + 本地中文提交（未 push）

## 后续切片（均未开始，按顺序推进）

- [ ] **S1 依赖与接入**：Node engines `>=22`、`caomei-ui@^1.9.0`、`@lucide/vue`、`caomei-ui/nuxt` 模块与主题 token；保留旧栈；更新视觉基线说明/验证无意外变化
- [ ] **S2 登录页试点**：`pages/login.vue` + `layouts/blank.vue` + `app.vue` 最小适配（caomei-ui Form/Input/Password/Button/Card/Toast）；真实浏览器视觉/交互验证与差异归因
- [ ] **S3 认证页面**：register/forgot-password/reset-password/change-password/email-verify/oauth-callback/auth0-callback；移除这些页面 PrimeVue/Vuetify 引用
- [ ] **S4 应用壳与用户页**：`layouts/default.vue` AppShell/导航 + index/checkout/orders/orders[id]/profile/about；逐页迁移数据表格/卡片/弹窗/图标
- [ ] **S5 后台页面**：admin orders/plans/users/verification-codes/webhook-logs；CaomeiDataTable 服务端分页/排序 API 适配与逐页重写
- [ ] **S6 旧栈移除与收口**：卸载 Vuetify/PrimeVue/`@mdi/font`/`primeicons`，移除插件/配置/`assets/responsive.scss` 旧类；全量视觉回归、文档同步、最终复审

## 切片通用门禁

- 页面迁移前先跑 `pnpm test:visual`；有意视觉差异须逐项归因并经审查后再 `pnpm test:visual:update`；禁止未归因覆盖基线。
- 视觉脚本当前依赖 Vuetify/PrimeVue DOM 选择器（`.v-navigation-drawer--active`、`.v-app-bar-nav-icon`、`button:has(.mdi-eye)`、`.v-dialog`、`.p-toast-message` 等）；S2/S3/S4/S5 迁移对应页面/布局时同步更新脚本等待/导航逻辑，S6 后脚本不得再依赖旧 UI DOM。
- 质量门：`pnpm run lint`、`pnpm run typecheck`、`pnpm test`、`pnpm build`；UI 改动须真实浏览器验证并保留截图证据。
- 独立 Review Gate Pass；中文 Conventional Commit，单批 ≤10 文件、新增 <800 行；不批量删除；不 push/发布（未获授权）。

## 相关链接

- [规划文档索引](./README.md)
- [caomei-ui 迁移实施方案](./2026-12-20-caomei-ui-migration-plan.md)
- [视觉基线与脚本说明](../../tests/visual/README.md)
- [候选池](./backlog.md)
