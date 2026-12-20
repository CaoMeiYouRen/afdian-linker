# afdian-linker 项目约定

> 全局开发规范见全局 `AGENTS.md`（`~/.config/opencode/AGENTS.md`）；本文件只记录本项目差异与当前迁移约定，不重复全局条文。

## 项目现状

- Nuxt 4.6.4 + Vue 3.5.46 + TypeScript，pnpm 11；UI 迁移中：Vuetify 4.3.5（全部页面）+ PrimeVue 4.5.5（仅 Toast，19 文件/50 处）。
- 后端为 Nuxt server routes + TypeORM/PostgreSQL，认证目前为自研 JWT HttpOnly Cookie + `USER`/`ADMIN` 角色；better-auth 仅为候选评估，未获实施授权。
- 用户 2026-12-20 已裁定：**按方案 B 渐进迁移到 caomei-ui 1.9.0，最终移除 Vuetify 和 PrimeVue**；暗色与 i18n 后置。阶段与切片见 [docs/plan/todo.md](./docs/plan/todo.md)，详细方案见 [docs/plan/2026-12-20-caomei-ui-migration-plan.md](./docs/plan/2026-12-20-caomei-ui-migration-plan.md)。

## 迁移约束

- 先完成阶段 0（方案、视觉基线、AI 基建）再进入页面迁移；不得跳过或删除既有切片。
- 视觉基线是迁移前置：基线与脚本位于 `tests/visual/`；迁移切片不得在未完成差异归因/审查的情况下覆盖基线（更新流程见 [tests/visual/README.md](./tests/visual/README.md)）。
- 最终目标是移除 Vuetify 与 PrimeVue，不长期保留双 UI 栈；禁止长期保留 Vuetify → caomei-ui 桥接组件/包装层，临时适配层必须写明移除切片/条件并在收口前删除。
- PrimeVue Toast 逐页替换为 caomei-ui `CaomeiToastProvider`/`useToast`；最后清理 `primevue`、`@primevue/*`、`@mdi/font`、`primeicons`、`vuetify`、`vite-plugin-vuetify` 等依赖与配置。
- 不擅自修改全局配置或其他项目；不 push、不发布，除非用户明确授权。

## 验证与证据

- 文档/计划同步：规划状态更新 `docs/plan/todo.md`，细节写入 `docs/plan/` 对应文档；`docs/plan/README.md` 为索引。
- 视觉基线：`pnpm test:visual`（构建 + 比对）、`pnpm test:visual:update`（仅有意变更并完成归因后）；基线与说明在 `tests/visual/`；失败差异写入 `test-results/visual/`。
- 质量门：`pnpm run lint`、`pnpm run typecheck`、`pnpm test`、`pnpm build`；UI/页面改动须真实浏览器验证并留截图证据。
- 改动须经独立 Review Gate Pass（不复用全局 `code-reviewer` 正文副本；按其标准执行独立复审）；本地中文 Conventional Commit，单批 ≤10 文件且新增 <800 行，禁止批量删除。
- 涉及登录/权限/订单接口的改动不得破坏现有认证边界；如需架构变更先落候选评估。
