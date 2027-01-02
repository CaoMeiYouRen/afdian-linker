# afdian-linker 规划文档索引

本目录用于存放规划类文档、候选登记与评估草稿；当前阶段与待办见 [todo.md](./todo.md)。

## 当前阶段

**阶段 0 与 S1～S6 全部完成，caomei-ui 迁移已收口**（用户 2026-12-20 已裁定按方案 B 渐进迁移到 caomei-ui，最终移除 Vuetify 和 PrimeVue；暗色/i18n 后置）。所有页面/布局已迁移 caomei-ui，Vuetify/PrimeVue/`@mdi/font`/`primeicons` 依赖与配置已移除；Docker 原生多架构与工具链首批升级（Vitest 5/TS 6/ESLint 10/Stylelint 18）已完成并推送。**下一阶段规划已按用户裁定按 T1→T2→T3→T4 推进；T1 安全加固与账号治理（含 better-auth 实际引入）与 T2 工程与发布治理均已完成，T3 暗色/i18n 方案用户 2026-12-23 已确认（先暗色后 i18n，其余 10 项按推荐），Phase D 暗色模式（D1–D4）与 i18n I1–I8b 已全部完成（T3 收口）；T4 已于 2026-12-24 获用户授权启动并完成全部切片（T4a–T4d，T4 收口）；2026-12-25 完成认证页桌面紧凑与暗色背景 UI 补丁；**当前阶段：用户 2026-12-26 通过 `dec_f0987720` 选择**组合 A（N2 工程门禁与依赖治理 + N4 国际化与体验收口）并立项**，方案见 [2026-12-26-n2-engineering-n4-i18n-plan.md](./2026-12-26-n2-engineering-n4-i18n-plan.md)；N1 账号治理/N3 生产运维未纳入/未授权；规划评估记录见 [2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md)**：详见 [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md)、[T2 实施方案](./2026-12-23-t2-engineering-release-plan.md)、[T3 暗色/i18n 草案](./drafts/2026-12-23-t3-dark-i18n-plan.md)、[技术栈文档](../tech-stack.md)、[候选草案](./drafts/2026-12-22-next-stage-planning.md)、[todo.md](./todo.md) 与 [2026-12-20-caomei-ui-migration-plan.md](./2026-12-20-caomei-ui-migration-plan.md)。

## 候选池

- [backlog.md](./backlog.md)：候选登记（better-auth 候选已并入 T1b；T1/T2/T3/T4 均已收口；下一阶段规划候选 CAND-2026-12-26-NEXT-STAGE 为待裁定草案，未立项/未启动阶段）；未立项候选仍按候选池维护。

## 评估草稿

- [2026-12-20-better-auth-migration-assessment.md](./drafts/2026-12-20-better-auth-migration-assessment.md)：better-auth 迁移可行性评估（只读调研；推荐暂不迁移/先隔离 PoC，待用户裁定）。
- [2026-12-22-next-stage-planning.md](./drafts/2026-12-22-next-stage-planning.md)：下一阶段规划候选（历史快照；T1/T2 已裁定并完成，T3 Phase D 与 i18n I1–I8b 已完成（T3 收口），T4 已收口；最新评估见 [2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md)）。
- [2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md)：下一阶段规划评估草案（2026-12-26 用户已选择组合 A；保留为候选/待裁定记录；N1/N3 未纳入）。
- [2026-12-26-n2-engineering-n4-i18n-plan.md](./2026-12-26-n2-engineering-n4-i18n-plan.md)：当前阶段 N2+N4（组合 A）实施方案（切片、验收、跳过/待裁定项与门禁）。
- [2026-12-26-user-locale-preference-design.md](./2026-12-26-user-locale-preference-design.md)：N4-2 用户 locale 偏好字段设计/契约（仅设计，待用户确认实施；未改 DB/迁移/运行代码）。
- [2026-12-26-caomei-ui-1.9.1-upgrade.md](./2026-12-26-caomei-ui-1.9.1-upgrade.md)：caomei-ui 1.9.1 下游升级适配记录（依赖/lock 更新、workaround 核对、视觉/a11y 验证与残余）。
- [2027-01-02-caomei-ui-1.9.2-upgrade.md](./2027-01-02-caomei-ui-1.9.2-upgrade.md)：caomei-ui 1.9.2 下游升级适配记录（依赖/lock 更新、变更与 workaround 核对、四矩阵视觉/a11y/性能说明与残余）。
- [2027-01-02-pre-release-check.md](./2027-01-02-pre-release-check.md)：2027-01-02 发布前周回归/UI/安全审计与发布预备记录（glob 安全修复、预期 v1.6.1、门禁与待确认项）。
- [2026-12-29-n2-2-n2-3-ci-cost-plan.md](./2026-12-29-n2-2-n2-3-ci-cost-plan.md)：N2-2/N2-3 CI 成本方案与实施记录（Postgres 集成测试、每周浏览器/axe/性能/视觉门禁与成本证据）。
- [2026-12-30-n2-4-dependency-docker-assessment.md](./2026-12-30-n2-4-dependency-docker-assessment.md)：N2-4 Docker 加固与依赖/PR 只读评估（本地冒烟、Actions 钉定复核与残余清单）。
- [2026-12-22-t1-security-better-auth-plan.md](./2026-12-22-t1-security-better-auth-plan.md)：T1 安全加固与账号治理（better-auth 引入、迁移/回滚、验证与部署说明）。
- [2026-12-23-t2-engineering-release-plan.md](./2026-12-23-t2-engineering-release-plan.md)：T2 工程与发布治理（CI 测试门禁、AGENTS/docs 同步、release 无新 tag 处理、Docker/README 策略、依赖清理与可选项取舍）。
- [2026-12-24-t4-testing-a11y-baseline-plan.md](./2026-12-24-t4-testing-a11y-baseline-plan.md)：T4 数据迁移/认证订单集成测试/axe-WCAG-移动暗色视觉/性能观测基线实施方案（2026-12-24 用户授权启动，切片 T4a–T4d、验收/风险/估算与待裁定项；T4a–T4d 已完成，T4 收口）。
- [2026-12-23-t3-dark-i18n-plan.md](./drafts/2026-12-23-t3-dark-i18n-plan.md)：T3 暗色模式与 i18n 实施方案草案（现状盘点、caomei-ui 能力核对、暗色/i18n 方案、分批与估算、待用户裁定；用户 2026-12-23 已确认，Phase D 与 i18n I1–I8b 已全部完成（I8b 随本批推送并监控 CI），T3 收口；en 人工审校见 [i18n 英文审校清单](../i18n-translation-review.md)，残余见 todo.md）。

## 迁移基线

- [2026-12-25-auth-ui-compact-dark-patch.md](./2026-12-25-auth-ui-compact-dark-patch.md)：认证页桌面紧凑尺寸与暗色主题背景补丁记录（UI 修复切片，2026-12-25）。
- [tests/visual/README.md](../../tests/visual/README.md)：迁移前视觉基线说明、覆盖范围、可复现命令与更新纪律。

## 约定

- 候选立项前不得修改运行代码/配置/依赖；
- 评估草稿需记录日期、基线 HEAD、官方资料核对日期与需用户裁定事项；
- 候选状态变更、正式立项或废弃需用户确认后另行更新本索引与 [backlog.md](./backlog.md)。
