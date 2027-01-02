# afdian-linker 候选池（Backlog）

> 本文件登记候选与已裁定事项索引；候选不代表当前阶段或已立项。
> 候选实施前需用户明确裁定并另行立项；已裁定进入阶段执行的事项见下方「已裁定进入阶段执行」与 [todo.md](./todo.md)。
> 维护规则：新需求先登记候选；需要用户决策时只记录状态与触发条件，不直接修改运行代码/配置/依赖。

## 候选列表

| 编号 | 候选 | 来源/日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-BETTER-AUTH | 评估迁移到 better-auth 用户/会话/权限体系 | 用户 2026-12-20 指示 + 只读调研 | 已并入 T1b（2026-12-22 用户裁定引入 better-auth） | 用户 2026-12-22 明确要求 actual 引入 better-auth；已按 T1b 完成接入（username/bcrypt/邮箱验证/DB session/admin 局部治理/迁移脚本），未做 2FA/细粒度 RBAC/OAuth 多身份 | [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md) |
| CAND-2026-12-22-NEXT-STAGE | 下一阶段规划候选（T1 安全加固与账号治理 / T2 工程与发布治理 / T3 暗色与 i18n / T4 数据测试与可访问性横切） | 用户 2026-12-22 指示 + 项目只读盘点 | T1/T2 已裁定并完成；T3 Phase D 与 i18n I1–I8b 已完成（T3 收口）；T4 已于 2026-12-24 获用户授权启动，T4a（迁移/备份/回滚）、T4b（认证/订单集成测试与关键 E2E）、T4c（axe/WCAG、移动/平板、4 矩阵视觉与对比度）与 T4d（性能预算/观测审计基线）已完成（T4 收口）（[T4 方案](./2026-12-24-t4-testing-a11y-baseline-plan.md)） | 用户裁定按 T1→T2→T3→T4 顺序；T1b 实际引入 better-auth、T2 工程与发布治理、T3 Phase D 与 i18n I1–I8b 均已完成；T4 已于 2026-12-24 启动并完成 T4a–T4d（T4 收口） | [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md)、[T2 实施方案](./2026-12-23-t2-engineering-release-plan.md)、[T3 草案](./drafts/2026-12-23-t3-dark-i18n-plan.md)、[候选草案](./drafts/2026-12-22-next-stage-planning.md) |
| CAND-2026-12-23-T3 | T3 暗色模式与 i18n 实施方案草案 | 用户 2026-12-23 指示开始规划 + 只读盘点 | 用户 2026-12-23 已确认方案（先暗色后 i18n，其余 10 项按推荐）；Phase D 与 i18n I1–I8b 已全部完成并推送（T3 收口） | 推荐先暗色后 i18n；暗色 4–6 人日、i18n 11–17 人日、合计 15–23 人日；验收见 todo.md/T3 草案 | [T3 草案](./drafts/2026-12-23-t3-dark-i18n-plan.md) |
| CAND-2026-12-24-T4 | T4 数据迁移/测试/可访问性基线（横切） | 用户 2026-12-24 授权启动 | 已完成（T4a–T4d 全部完成，T4 收口） | 切片：T4a 版本化迁移与备份/恢复/回滚演练；T4b API 集成测试/关键 E2E；T4c axe/WCAG/移动平板/en×暗色视觉与对比度；T4d 性能预算与观测/审计日志基线；估算 5–10 人日；生产 DB 备份/变更窗口、CI 浏览器/axe 依赖等待裁定 | [T4 实施方案](./2026-12-24-t4-testing-a11y-baseline-plan.md)、[todo.md](./todo.md) |
| CAND-2026-12-26-NEXT-STAGE | 下一阶段规划评估（N1 账号治理增强 / N2 工程门禁与依赖治理 / N3 生产观测与演练 / N4 国际化与体验收口） | 用户 2026-12-26 指示 + 只读盘点 | 用户 2026-12-26 通过 `dec_f0987720` 选择组合 A（N2+N4）并立项；N1/N3 未纳入/未授权 | 规划草案保留为评估记录；实施切片见组合 A 方案 | [2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md)、[N2+N4 实施方案](./2026-12-26-n2-engineering-n4-i18n-plan.md) |
| CAND-2026-12-26-N2-N4 | 下一阶段组合 A：N2 工程门禁与依赖治理 + N4 国际化与体验收口 | 用户 2026-12-26 决策卡 `dec_f0987720` | 已立项（按切片推进；N1/N3 未纳入） | 切片：N2-1、N4-3 已完成（2026-12-26）；N4-2 设计/契约已完成（2026-12-26；实施待用户确认）；**N2-2/N2-3 CI 成本方案已完成并推送，CI Test/Publish Docker Image success（2026-12-29/30）**；N2-4 部分完成（2026-12-30 Docker 固定版本标签/非 root/HEALTHCHECK CI 多架构 success、Actions 44 处 SHA 钉定；2027-01-01 按用户 2026-12-31 裁定关闭全部 4 个 open Dependabot PR，当前 open PR 0；残余 digest 固定与大版本迁移待后续授权）；N4-1 en-US 审校检查执行完成（2027-01-01，用户 2026-12-31 要求；人工签署未完成如实标注）；N4-4 无确认缺陷不启动；caomei-ui 1.9.1/1.9.2 升级适配已完成（2026-12-26 / 2027-01-02） | [N2+N4 实施方案](./2026-12-26-n2-engineering-n4-i18n-plan.md)、[todo.md](./todo.md) |

## 已裁定进入阶段执行

| 编号 | 事项 | 裁定日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-CAOMEI-UI | 迁移到 caomei-ui 组件库 | 2026-12-20 用户裁定 | 已启动阶段 0（非候选池） | 按方案 B 渐进迁移；最终移除 Vuetify 与 PrimeVue；暗色/i18n 后置；阶段 0 仅方案/视觉基线/AI 基建 | [todo.md](./todo.md)、[实施方案](./2026-12-20-caomei-ui-migration-plan.md) |
| CAND-2026-12-22-T1 | T1 安全加固与账号治理（含 better-auth 引入） | 2026-12-22 用户裁定 | 已完成（T2 已完成；T3/T4 已完成） | T1a 订单/认证/会话/边界加固 + T1b better-auth 接入/迁移/角色封禁审计；当时未改 AGENTS.md/.env | [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md)、[todo.md](./todo.md) |
| CAND-2026-12-23-T2 | T2 工程与发布治理（轻量并行） | 2026-12-23 用户裁定 | 已完成（T3/T4 已完成） | CI 接入 pnpm test；AGENTS/docs 同步并新增 docs/tech-stack.md；release 无新 tag 不重建/覆盖 latest；Docker Hub README 同步策略统一；清理 minimumReleaseAgeExclude 与 @typescript-eslint 双实例；可选加固按取舍跳过 | [T2 实施方案](./2026-12-23-t2-engineering-release-plan.md)、[todo.md](./todo.md) |

## 待用户裁定（better-auth 候选）

1. 是否现在启动全量迁移（方案 B）？建议暂不启动；如要验证，先批准方案 A 隔离 PoC（3–6 人日）。
2. 是否保留 Auth0 作为 genericOAuth 上游，还是迁到 better-auth 内置 Google/GitHub/Microsoft 直连？
3. 是否要求保留现有用户 UUID/`orders.userId`、旧 bcrypt 密码可直接登录、`initialPassword` 改密提示语义；是否接受切流时旧会话/旧邮箱链接失效？
4. 未来是否需要 2FA/passkey、多管理员/封禁/RBAC、Organization/多租户？是否接受先只引入 Admin/会话能力？
5. 建议时机：先完成 caomei-ui 迁移并稳定，再按触发条件启动方案 A/B；是否接受此顺序？

## 已裁定事项与后续候选（下一阶段规划）

> 2026-12-22/23 用户已裁定：按 T1→T2→T3→T4 顺序推进；T1（含 better-auth 实际引入）与 T2 已完成，`AGENTS.md` 同步已授权并完成。下列原待裁定项已解决或转为后续候选，保留历史索引；完整证据与估算见 [下一阶段规划候选草案](./drafts/2026-12-22-next-stage-planning.md)。

1. 下一阶段主线（已裁定）：按 T1→T2→T3→T4 推进，T1/T2/T3 Phase D 已完成；i18n I1–I8b 与 T4 数据/测试/可访问性基线均已完成（T3/T4 收口）。
2. T1a 范围与兼容策略（已完成）：服务端订单方案/金额/渠道校验、统一认证防枚举/时序、默认强制邮箱验证且可配置过渡、全写接口同源校验均已在 T1 落地。
3. 会话吊销与账号架构（已裁定并完成）：采用 better-auth 数据库会话 + 账号/验证/审计表，迁移与回滚脚本已交付；2FA/细粒度 RBAC/OAuth 多身份/用户删除仍为后续候选。
4. 安全治理能力范围（部分完成）：角色/封禁/审计已落地；2FA、细粒度 RBAC、OAuth 多身份/解绑/合并、用户删除待后续需要时评估。
5. 暗色/i18n 范围（T3 已完成）：Phase D 与 i18n I1–I8b 已全部完成并推送（T3 收口），详见 [2026-12-23-t3-dark-i18n-plan.md](./drafts/2026-12-23-t3-dark-i18n-plan.md) 与 [i18n 英文审校清单](../i18n-translation-review.md)；en-US 审校检查 2027-01-01 已执行并最小修复（人工签署未完成）；`en`×暗色/对比度等已在 T4 完成。
6. Docker 发布策略（部分完成）：release 定时无新 tag 不重建/覆盖 latest、Docker Hub README 仅在 docker.yml 同步已完成；基础镜像固定版本 tag、非 root、HEALTHCHECK 已于 N2-4（2026-12-30）实施并 CI 多架构验证，不可变 digest 固定待 registry 可达后补充（见 T2 方案与 N2-4 评估）。
7. 授权与推进方式（T3/T4 已完成）：`AGENTS.md` 与 docs 指针已在 T2 同步；T3/T4 均已收口；下一阶段规划评估草案见 [2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md)（docs-only，待用户裁定，不创建/启动阶段）。

## 相关链接

- [规划文档索引](./README.md)
- [下一阶段规划评估草案（2026-12-26）](./drafts/2026-12-26-next-stage-planning.md)
- [当前阶段 N2+N4 实施方案（组合 A）](./2026-12-26-n2-engineering-n4-i18n-plan.md)
- [better-auth 迁移可行性评估草稿](./drafts/2026-12-20-better-auth-migration-assessment.md)
