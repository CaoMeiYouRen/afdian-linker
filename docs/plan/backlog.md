# afdian-linker 候选池（Backlog）

> 本文件仅登记**候选**，不代表当前阶段、已立项或已获实施授权。
> 当前仓库未建立阶段规划/路线图；候选实施前需用户明确裁定并另行立项。
> 维护规则：新需求先登记候选；需要用户决策时只记录状态与触发条件，不直接修改运行代码/配置/依赖。

## 候选列表

| 编号 | 候选 | 来源/日期 | 状态 | 说明 | 文档 |
|:---|:---|:---|:---|:---|:---|
| CAND-2026-12-20-BETTER-AUTH | 评估迁移到 better-auth 用户/会话/权限体系 | 用户 2026-12-20 指示 + 只读调研 | 候选（待用户裁定，未立项） | 推荐方案 C（暂不迁移、登记候选）；如需验证先做方案 A 隔离 PoC（3–6 人日），暂不启动方案 B；不并行于 caomei-ui 迁移，建议在 caomei-ui 稳定后或出现 2FA/RBAC/多管理员/OAuth 多身份需求时触发 | [better-auth 迁移可行性评估草稿](./drafts/2026-12-20-better-auth-migration-assessment.md) |

## 待用户裁定（better-auth 候选）

1. 是否现在启动全量迁移（方案 B）？建议暂不启动；如要验证，先批准方案 A 隔离 PoC（3–6 人日）。
2. 是否保留 Auth0 作为 genericOAuth 上游，还是迁到 better-auth 内置 Google/GitHub/Microsoft 直连？
3. 是否要求保留现有用户 UUID/`orders.userId`、旧 bcrypt 密码可直接登录、`initialPassword` 改密提示语义；是否接受切流时旧会话/旧邮箱链接失效？
4. 未来是否需要 2FA/passkey、多管理员/封禁/RBAC、Organization/多租户？是否接受先只引入 Admin/会话能力？
5. 建议时机：先完成 caomei-ui 迁移并稳定，再按触发条件启动方案 A/B；是否接受此顺序？

## 相关链接

- [规划文档索引](./README.md)
- [better-auth 迁移可行性评估草稿](./drafts/2026-12-20-better-auth-migration-assessment.md)
