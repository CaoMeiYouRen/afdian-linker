# afdian-linker 候选池（Backlog）

> 本文件登记候选与已裁定事项索引；候选不代表当前阶段或已立项。
> 候选实施前需用户明确裁定并另行立项；已裁定进入阶段执行的事项见下方「已裁定进入阶段执行」与 [todo.md](./todo.md)。
> 维护规则：新需求先登记候选；需要用户决策时只记录状态与触发条件，不直接修改运行代码/配置/依赖。

## 候选列表

| 编号 | 候选 | 来源/日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-BETTER-AUTH | 评估迁移到 better-auth 用户/会话/权限体系 | 用户 2026-12-20 指示 + 只读调研 | 候选（待用户裁定，未立项） | 推荐方案 C（暂不迁移、登记候选）；如需验证先做方案 A 隔离 PoC（3–6 人日），暂不启动方案 B；不并行于 caomei-ui 迁移，建议在 caomei-ui 稳定后或出现 2FA/RBAC/多管理员/OAuth 多身份需求时触发 | [better-auth 迁移可行性评估草稿](./drafts/2026-12-20-better-auth-migration-assessment.md) |

## 已裁定进入阶段执行

| 编号 | 事项 | 裁定日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-CAOMEI-UI | 迁移到 caomei-ui 组件库 | 2026-12-20 用户裁定 | 已启动阶段 0（非候选池） | 按方案 B 渐进迁移；最终移除 Vuetify 与 PrimeVue；暗色/i18n 后置；阶段 0 仅方案/视觉基线/AI 基建 | [todo.md](./todo.md)、[实施方案](./2026-12-20-caomei-ui-migration-plan.md) |

## 待用户裁定（better-auth 候选）

1. 是否现在启动全量迁移（方案 B）？建议暂不启动；如要验证，先批准方案 A 隔离 PoC（3–6 人日）。
2. 是否保留 Auth0 作为 genericOAuth 上游，还是迁到 better-auth 内置 Google/GitHub/Microsoft 直连？
3. 是否要求保留现有用户 UUID/`orders.userId`、旧 bcrypt 密码可直接登录、`initialPassword` 改密提示语义；是否接受切流时旧会话/旧邮箱链接失效？
4. 未来是否需要 2FA/passkey、多管理员/封禁/RBAC、Organization/多租户？是否接受先只引入 Admin/会话能力？
5. 建议时机：先完成 caomei-ui 迁移并稳定，再按触发条件启动方案 A/B；是否接受此顺序？

## 相关链接

- [规划文档索引](./README.md)
- [better-auth 迁移可行性评估草稿](./drafts/2026-12-20-better-auth-migration-assessment.md)
