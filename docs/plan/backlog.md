# afdian-linker 候选池（Backlog）

> 本文件登记候选与已裁定事项索引；候选不代表当前阶段或已立项。
> 候选实施前需用户明确裁定并另行立项；已裁定进入阶段执行的事项见下方「已裁定进入阶段执行」与 [todo.md](./todo.md)。
> 维护规则：新需求先登记候选；需要用户决策时只记录状态与触发条件，不直接修改运行代码/配置/依赖。

## 候选列表

| 编号 | 候选 | 来源/日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-BETTER-AUTH | 评估迁移到 better-auth 用户/会话/权限体系 | 用户 2026-12-20 指示 + 只读调研 | 已并入 T1b（2026-12-22 用户裁定引入 better-auth） | 用户 2026-12-22 明确要求 actual 引入 better-auth；已按 T1b 完成接入（username/bcrypt/邮箱验证/DB session/admin 局部治理/迁移脚本），未做 2FA/细粒度 RBAC/OAuth 多身份 | [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md) |
| CAND-2026-12-22-NEXT-STAGE | 下一阶段规划候选（T1 安全加固与账号治理 / T2 工程与发布治理 / T3 暗色与 i18n / T4 数据测试与可访问性横切） | 用户 2026-12-22 指示 + 项目只读盘点 | T1 已裁定启动并完成；T2/T3/T4 候选待后续推进 | 用户裁定按 T1→T2→T3→T4 顺序；T1b 要求实际引入 better-auth（已完成）；详见 T1 方案与候选草案 | [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md)、[候选草案](./drafts/2026-12-22-next-stage-planning.md) |

## 已裁定进入阶段执行

| 编号 | 事项 | 裁定日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-CAOMEI-UI | 迁移到 caomei-ui 组件库 | 2026-12-20 用户裁定 | 已启动阶段 0（非候选池） | 按方案 B 渐进迁移；最终移除 Vuetify 与 PrimeVue；暗色/i18n 后置；阶段 0 仅方案/视觉基线/AI 基建 | [todo.md](./todo.md)、[实施方案](./2026-12-20-caomei-ui-migration-plan.md) |
| CAND-2026-12-22-T1 | T1 安全加固与账号治理（含 better-auth 引入） | 2026-12-22 用户裁定 | 已完成（仅 T1；T2/T3/T4 待后续） | T1a 订单/认证/会话/边界加固 + T1b better-auth 接入/迁移/角色封禁审计；不改 AGENTS.md/.env | [T1 实施方案](./2026-12-22-t1-security-better-auth-plan.md)、[todo.md](./todo.md) |

## 待用户裁定（better-auth 候选）

1. 是否现在启动全量迁移（方案 B）？建议暂不启动；如要验证，先批准方案 A 隔离 PoC（3–6 人日）。
2. 是否保留 Auth0 作为 genericOAuth 上游，还是迁到 better-auth 内置 Google/GitHub/Microsoft 直连？
3. 是否要求保留现有用户 UUID/`orders.userId`、旧 bcrypt 密码可直接登录、`initialPassword` 改密提示语义；是否接受切流时旧会话/旧邮箱链接失效？
4. 未来是否需要 2FA/passkey、多管理员/封禁/RBAC、Organization/多租户？是否接受先只引入 Admin/会话能力？
5. 建议时机：先完成 caomei-ui 迁移并稳定，再按触发条件启动方案 A/B；是否接受此顺序？

## 待用户裁定（下一阶段规划候选）

> 仅登记待裁定事项；本轮先规划、不进入实现，不登记执行任务。完整证据、候选组合、估算与风险见 [下一阶段规划候选草案](./drafts/2026-12-22-next-stage-planning.md)。

1. 下一阶段主线：是否采用推荐组合 A（T1a 安全加固 + T2 工程/发布治理并行、T3 后置），或选择组合 B/C/D？
2. T1a 范围与兼容策略：是否批准 `orders/create` 服务端金额/方案/渠道校验、统一登录/注册枚举与时序、按裁定策略强制邮箱验证（存量用户是否给过渡期）、全写接口同源校验？
3. 会话吊销与账号架构：登出/改密/重置会话吊销采用 Redis denylist、tokenVersion 或会话表中的哪种（是否接受新增字段/表）？T1a 后是否启动 better-auth 方案 A PoC（3–6 人日）或局部 RBAC/审计/2FA/封禁扩展？
4. 安全治理能力范围：2FA、细粒度 RBAC、多管理员、封禁/删除、审计日志、OAuth 多身份/解绑/合并的近期必须项与候选边界。
5. 暗色/i18n 范围：是否确认后置到 T1/T2 之后；若启动，首批语言、路由/SEO 策略、暗色与 i18n 是否同批。
6. Docker 发布策略：基础镜像固定 tag/digest、是否非 root/healthcheck、release 定时无新 tag 是否禁止重建、Docker Hub README 同步是否统一。
7. `AGENTS.md` 更新授权与预算/推进方式（对应草案 §5 第 7–8 项）：是否授权同步项目现状与 docs 指针；T1a+T2 分批实施或先做 PoC/预算评估。

## 相关链接

- [规划文档索引](./README.md)
- [better-auth 迁移可行性评估草稿](./drafts/2026-12-20-better-auth-migration-assessment.md)
