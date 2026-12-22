# afdian-linker 规划文档索引

本目录用于存放规划类文档、候选登记与评估草稿；当前阶段与待办见 [todo.md](./todo.md)。

## 当前阶段

**阶段 0 与 S1～S6 全部完成，caomei-ui 迁移已收口**（用户 2026-12-20 已裁定按方案 B 渐进迁移到 caomei-ui，最终移除 Vuetify 和 PrimeVue；暗色/i18n 后置）。所有页面/布局已迁移 caomei-ui，Vuetify/PrimeVue/`@mdi/font`/`primeicons` 依赖与配置已移除；Docker 原生多架构与工具链首批升级（Vitest 5/TS 6/ESLint 10/Stylelint 18）已完成并推送。**下一阶段规划候选已落档，待用户裁定（未立项、未登记执行任务、未进入实现）**：详见 [2026-12-22-next-stage-planning.md](./drafts/2026-12-22-next-stage-planning.md)、[todo.md](./todo.md) 与 [2026-12-20-caomei-ui-migration-plan.md](./2026-12-20-caomei-ui-migration-plan.md)。

## 候选池

- [backlog.md](./backlog.md)：候选登记（当前含 better-auth 迁移评估候选、下一阶段规划候选）；仅登记候选，未立项。

## 评估草稿

- [2026-12-20-better-auth-migration-assessment.md](./drafts/2026-12-20-better-auth-migration-assessment.md)：better-auth 迁移可行性评估（只读调研；推荐暂不迁移/先隔离 PoC，待用户裁定）。
- [2026-12-22-next-stage-planning.md](./drafts/2026-12-22-next-stage-planning.md)：下一阶段规划候选（现状/安全/测试/发布/体验盘点、T1–T4 候选与组合、推荐方案与待用户裁定事项；未立项）。

## 迁移基线

- [tests/visual/README.md](../../tests/visual/README.md)：迁移前视觉基线说明、覆盖范围、可复现命令与更新纪律。

## 约定

- 候选立项前不得修改运行代码/配置/依赖；
- 评估草稿需记录日期、基线 HEAD、官方资料核对日期与需用户裁定事项；
- 候选状态变更、正式立项或废弃需用户确认后另行更新本索引与 [backlog.md](./backlog.md)。
