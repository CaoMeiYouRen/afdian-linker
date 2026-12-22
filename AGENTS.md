# afdian-linker 项目约定

> 全局开发规范见全局 `AGENTS.md`（`~/.config/opencode/AGENTS.md`）；本文件只记录本项目差异与当前约定，不重复全局条文。

## 项目现状

- 全栈项目：Nuxt 4 + Vue 3 + TypeScript，包管理 pnpm 11；UI 使用 caomei-ui（Vuetify/PrimeVue 旧栈已移除）。详细技术栈与版本见 [docs/tech-stack.md](./docs/tech-stack.md)。
- 后端为 Nuxt server routes + TypeORM/PostgreSQL；认证基于 better-auth 数据库会话（bcrypt 兼容旧密码）并保留 Auth0/OAuth 登录，角色为 `USER`/`ADMIN`，支持管理员角色/封禁/审计；生产 schema 变更使用迁移脚本。
- 用户 2026-12-20 裁定按方案 B 迁移到 caomei-ui 并最终移除 Vuetify/PrimeVue，迁移已收口；暗色与 i18n 后置（T3）。阶段与切片见 [docs/plan/todo.md](./docs/plan/todo.md)，方案见 [caomei-ui 迁移方案](./docs/plan/2026-12-20-caomei-ui-migration-plan.md)、[T1 方案](./docs/plan/2026-12-22-t1-security-better-auth-plan.md) 与 [T2 方案](./docs/plan/2026-12-23-t2-engineering-release-plan.md)。

## UI 与迁移约束

- caomei-ui 为唯一 UI 组件库，不引入 Vuetify/PrimeVue 等第二 UI 栈或长期桥接层。
- 视觉基线是 UI 改动前置：基线与脚本位于 `tests/visual/`；不得在未完成差异归因/审查的情况下覆盖基线（更新流程见 [tests/visual/README.md](./tests/visual/README.md)）。
- 暗色与 i18n 已裁定后置；启动前先补齐相应测试与视觉基线。
- 不擅自修改全局配置或其他项目；不 push、不发布，除非用户明确授权。

## 验证与证据

- 文档/计划同步：规划状态更新 `docs/plan/todo.md`，细节写入 `docs/plan/` 对应文档；`docs/plan/README.md` 为索引；技术栈/版本变更同步 [docs/tech-stack.md](./docs/tech-stack.md)。
- 视觉基线：`pnpm test:visual`（构建 + 比对）、`pnpm test:visual:update`（仅有意变更并完成归因后）；基线与说明在 `tests/visual/`；失败差异写入 `test-results/visual/`。
- 质量门：`pnpm run lint`、`pnpm run typecheck`、`pnpm test`、`pnpm build`；UI/页面改动须真实浏览器验证并留截图证据。
- 改动须经独立 Review Gate Pass（不复用全局 `code-reviewer` 正文副本；按其标准执行独立复审）；本地中文 Conventional Commit，单批 ≤10 文件且新增 <800 行，禁止批量删除。
- 涉及登录/权限/订单接口的改动不得破坏现有认证边界；如需架构变更先落候选评估。
