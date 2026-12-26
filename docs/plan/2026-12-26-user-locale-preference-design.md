# 用户 locale 偏好字段设计/契约（N4-2，2026-12-26）

> 状态：**设计/契约文档（未实施；不修改数据库/迁移/运行代码）**。按 2026-12-26 组合 A 方案与 `docs/plan/drafts/2026-12-26-next-stage-planning.md` N4b，新增用户偏好字段涉及 schema 迁移与迁移窗口，需用户明确确认后再进入实现；未确认前保持现有 cookie + URL 前缀行为。
> 基线：决策卡 `dec_f0987720` 选择组合 A（N2+N4）；本设计仅 N4-2，不涉及 N1/N3；登记时 HEAD `97e82d7`（本地，未 push）。

## 1. 现状与边界

- 现有语言来源：URL `/en` 前缀（`@nuxtjs/i18n`）、cookie `afdian_locale`（`components/language-switcher.vue` 切换时写入）、`Accept-Language`；服务端 `getRequestLocale`/`getWebRequestLocale` 读取 query/cookie/Accept-Language，默认 `zh-CN`；`User` 实体无 `locale` 字段。
- 编码对齐：现有运行时 `AppLocale = 'zh-CN' | 'en'`（`utils/i18n-locale.ts`、`server/utils/i18n.ts`）、`@nuxtjs/i18n` locale 为 `zh-CN`/`en`、URL 为 `/en`、cookie `afdian_locale` 使用 `zh-CN`/`en`；仅 caomei-ui 使用 `en-US` 并通过 `toCaomeiLocale`/`toI18nLocale` 转换。**本设计持久化/API 规范值统一为 `zh-CN` / `en`（不存 `en-US`）**，与现有运行时和 cookie 一致；切换器只负责 UI 映射。
- 本设计目标：登录用户在切换语言时持久化偏好到其账号，跨设备/清 cookie 后可恢复；未登录或未确认用户保持现有行为和默认 `zh-CN`。
- 非目标：不新增语言（仅现有 `zh-CN` / `en`）；不改变 SEO/hreflang 路由结构；不做 Organization/租户级语言；不引入外部服务或付费依赖。

## 2. 数据与迁移契约（待确认后实施）

- 表/字段：`afdian_user.locale`，`varchar(10) NULL`，应用层白名单允许值 `zh-CN` / `en` 或 `NULL`（`NULL` 表示未设置，回退 cookie/URL/Accept-Language）；不设置数据库默认值，不做存量回填（存量用户保持 `NULL`，行为不变）。
- 迁移：新增独立版本化迁移（接在 T4a 迁移注册表既有版本之后，具体编号按实施时迁移注册表确定，不预先虚构），采用与 T1 迁移一致的幂等写法：`up` 执行 `ALTER TABLE afdian_user ADD COLUMN IF NOT EXISTS locale varchar(10) NULL`；`down` 执行 `ALTER TABLE afdian_user DROP COLUMN IF EXISTS locale`；允许值在应用层 Zod 白名单校验（是否追加数据库 CHECK 约束在实施评审时决定，不默认增加）；实现前必须完成迁移 `dry-run`、备份/回滚演练与 checksum 校验；不得修改既有迁移文件。
- 回滚：移除字段/回退应用后，认证与页面回退到 cookie/Accept-Language；无订单/会话数据依赖该字段。

## 3. 接口与优先级契约

- 写入接口（仅当前登录用户，不改他人）：`POST /api/user/locale`，请求体 `{ "locale": "zh-CN" | "en" }`；`requireAuth`（未登录 `AUTH_NEED_LOGIN` 401）+ 同源校验（全局 `1-same-origin` 中间件 + 路由内 `assertSameOrigin`，跨站 `REQUEST_CROSS_SITE_REJECTED` 403）；Zod 严格枚举校验，非法值 400 本地化校验错误；只接受白名单 `zh-CN`/`en`；成功返回用户当前 locale。限流沿用 `server/middleware/0-limit.ts` 的全局 `/api` POST 20 次/分钟规则（非单独的 `/api/user` 专属限流）。
- 读取：`/api/user/info`（或既有用户序列化）增加 `locale: 'zh-CN' | 'en' | null`，不暴露密码等敏感字段；未登录接口不变。
- 优先级（避免歧义）：
  1. 当前 URL 的显式语言前缀（如 `/en/...`）优先；
  2. 已登录且 `user.locale` 非空时，作为未带语言前缀页面的默认（优先于 cookie 与 Accept-Language；登录/首次加载可同步写入 cookie 保持与现有切换器一致）；
  3. 未登录或 `user.locale` 为空时按现有 cookie `afdian_locale` → query/Accept-Language → `zh-CN`（若显式 cookie 非空则按现有 cookie 行为）；
  4. 根路径 `/` 重定向：现有 `server/middleware/auth.ts` 在无 `afdian_locale` cookie 且 `Accept-Language` 为 `en` 时直接 302 `/en`。实施时须在无 cookie 时先解析当前会话用户 `locale`（或在登录成功后同步写入 cookie 再导航），保证“清 cookie 后登录并访问 `/`”能恢复 `user.locale`（例如 `user.locale='zh-CN'` 时即使 `Accept-Language=en` 也不跳 `/en`）；该场景列为必测用例，SSR/首次加载不闪烁。
  5. 用户通过语言切换器切换时：写 cookie（运行时值 `zh-CN`/`en`）并同步调用 `POST /api/user/locale`（已登录）；请求失败不阻塞导航但展示/记录可诊断错误（不静默吞掉服务端异常），cookie 仍生效。
- 安全/边界：接口仅修改当前会话用户，不接收 `userId`/角色字段；不写敏感日志；不改变认证边界；**审计为必选项**：调用 `recordAuditLog`（action `user.locale.update`，actorId=targetUserId=当前用户，metadata 仅 `{ locale }`）；本接口要求数据库 UPDATE 与审计写入满足原子/回滚语义（建议同一事务，或审计失败时回滚更新并返回错误），不得沿用既有管理员写接口“先写后审计、审计失败但写操作已生效”的非原子行为；审计失败返回错误并记录脱敏日志（测试覆盖失败不写库、失败路径与脱敏）。

## 4. 可证伪验收（实施阶段使用）

- 单元/集成测试：未登录调用 401（`AUTH_NEED_LOGIN`）；非法 locale 400 本地化校验错误；跨站写请求 403（`REQUEST_CROSS_SITE_REJECTED`）；审计失败路径 fail-closed；失败不写库；成功仅更新当前用户、返回 locale、审计脱敏；现有 38 文件/198 例测试保持通过（新增用例另计）。
- SSR/客户端：登录用户带 `user.locale='en'`/`'zh-CN'` 访问 `/` 时按契约选择语言（清 cookie + Accept-Language=en + user.locale='zh-CN' 时不跳 `/en`）；显式 `/en`/`zh-CN` 前缀不被偏好覆盖；清 cookie 后登录恢复偏好；未登录保持 cookie/Accept-Language/zh-CN 默认；切换器 `en-US` UI 映射仍转为持久化 `en`。
- 迁移测试：迁移 `up`/`down`/`dry-run`、备份/回滚记录、旧版本兼容（`locale` 缺失时回退）；不连接生产 DB。
- UI（若改动可见页面）：真实浏览器验证、a11y/对比度、zh/en × light/dark 视觉基线归因更新；不得无依据全量覆盖。

## 5. 依赖、风险与放弃条件

- 依赖/前置：用户确认是否接受新增字段与迁移窗口；实施时使用 T4a 迁移 runner 与备份演练；不依赖外部服务。
- 风险：schema 变更需生产/ staging 演练；登录/SSR 语言回退可能造成偏好覆盖显式 URL 的歧义（契约已定义 URL 优先）；cookie 与字段双写可能不一致（切换器成功后双写，失败保留 cookie 并可重试）。
- 放弃条件：用户未确认/不接受迁移窗口，则保持 cookie + URL 前缀现状，本设计仅归档；不实施数据库变更，不标记 N4-2 实施完成。
- 粗估：2–4 人日（设计已单独计；含迁移/测试/浏览器验证/Review Gate，不含生产窗口等待）。

## 6. 本轮结论

- 2026-12-26 仅完成设计/契约文档（不改 DB/迁移/运行代码）；N4-2 实施待用户确认后另立切片。
