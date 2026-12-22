# afdian-linker T1 安全加固与账号治理实施方案（含 better-auth 引入）

> 日期：2026-12-22
> 状态：**T1 实施完成**（用户 2026-12-22 裁定：按 T1 → T2 → T3 → T4 顺序推进，本轮只做 T1；T1b 明确要求实际引入 better-auth，而非仅调研）
> 基线：`f69b8c7`（工具链试点）+ 规划草案提交 `839bb85`
> 关联：[todo.md](./todo.md)、[backlog.md](./backlog.md)、[下一阶段规划候选草案](./drafts/2026-12-22-next-stage-planning.md)、[better-auth 评估](./drafts/2026-12-20-better-auth-migration-assessment.md)
> 约束：未修改 `AGENTS.md`（需授权）与 `.env`；未执行 T2/T3/T4。

## 1. 用户裁定与范围

- 2026-12-22 用户确认：先做规划草案待裁定项 1、2、3，按 T1 → T2 → T3 → T4 顺序逐个阶段完成；本轮只推进 T1。
- 同日补充：**better-auth 必须实际引入**；T1b 不再只做局部自研扩展，需先评估/隔离 PoC 再落地集成。
- T1 范围：**T1a 安全加固**（订单信任边界、认证语义/枚举/邮箱验证、会话吊销、权限状态校验、同源/限流/密钥/恒定时间比较、认证/订单测试）+ **T1b 账号治理**（better-auth 接入、数据迁移/回滚、管理员角色/封禁/审计日志、账号生命周期最小能力）。
- 非目标（本轮不做）：T2 工程/发布治理（CI 补测、Docker 基础镜像/发布流程）、T3 暗色/i18n、T4 扩展可访问性/性能基线；不启动 better-auth 之外的 2FA/细粒度 RBAC/OAuth 多身份解绑合并；不改 `AGENTS.md`/`.env`；不推送以外发布/PR 操作。

## 2. T1a 安全加固（先封堵现有高危问题）

### 2.1 订单信任边界（P0）

- `server/api/orders/create.post.ts` 仅接收 `planId`（UUID 校验）与 `remark`；**不再信任客户端 `amount/month/channel/channelPlanId/productType`**。
- 服务端按 `planId` 查询 `Plan` 且要求存在并 `enabled=true`；先校验方案与 `paymentChannels[plan.paymentChannel]` 渠道再落库；金额、币种、渠道、`channelPlanId`、月数、商品类型均取自方案。`amount = plan.amount`，`currency = plan.currency || 'CNY'`，`metaData.month = plan.month ?? 1`、`plan_id = plan.channelPlanId`、`product_type = plan.productType`。
- 兼容性/边界：历史已创建订单不受影响；无效/停用方案和未支持渠道返回 400 且不落库；客户端旧请求中的多余字段（金额等）被 Zod 剥离忽略，不改变前端请求体格式。

### 2.2 认证语义与枚举

- 登录/注册/忘记密码统一 better-auth 认证入口：
  - 登录失败统一 `401 用户名或密码错误`（不存在的用户与错误密码同文案/状态）；未验证邮箱仅在密码正确后返回 403 提示，避免用户名枚举。
  - 注册对重复用户名/邮箱返回与成功注册相同的 `200 注册成功，请查收验证邮件`，并在重复路径执行 bcrypt hash 降低时序差异；新用户补齐 `nickname/initialPassword=false/initialEmail=false/emailVerified=false/USER`。
  - 忘记密码无论邮箱是否存在/已验证/发信异常均返回相同 200 文案；发信异步/错误记录日志不阻塞响应。
  - 修正 `requireEmailVerification` 语义为 `!user.emailVerified`（登录/Auth0 响应）；登录页对已返回未验证标记显示警告提示。
- 邮箱验证策略：`AUTH_REQUIRE_EMAIL_VERIFICATION` 默认 `true`（安全默认），设为 `false` 可供存量未验证用户部署临时过渡；better-auth 开启 `sendOnSignUp`/`sendOnSignIn`，未验证登录尝试会触发重发验证邮件并返回 403 提示；迁移脚本将管理员邮箱标记已验证以保障首个管理员可登录；保留 Auth0/OAuth 已验证邮箱绑定保护。
- 密码策略：最小长度提升为 8（前后端校验文案同步）；better-auth 仍使用 bcrypt cost 10 兼容旧密码。
- 时序/发信：验证/重置邮件发送改为异步（`void ...catch(console.error)`），重置令牌由 better-auth verification 表管理。

### 2.3 会话与权限

- **better-auth 数据库会话**（`afdian_session` 表）替代自研 JWT 作为登录会话；Cookie 为 better-auth 签名 Cookie（HttpOnly/SameSite=strict，HTTPS 下自动 Secure，24h 过期、1h 滑动更新）。
- 登出调用 better-auth `signOut` 删除服务端会话并清 Cookie；改密调用 `changePassword(revokeOtherSessions: true)` 并轮换当前会话；重置密码配置 `revokeSessionsOnPasswordReset: true` 吊销全部会话；旧 JWT `auth_session` Cookie 在升级后不再被信任并会被清理（旧登录用户需重新登录，迁移/回滚说明见 §4）。
- 全局 `server/middleware/auth.ts` 通过 better-auth `getSession` 读取会话（关联当前用户行），每次请求以数据库中的用户角色与 `banned/banExpires` 判断权限：被封禁用户清理会话并拒绝（API 403，页面重定向 `/login?error=account_banned`）；`requireAuth`/`requireAdmin` 复用该结果，不信任客户端/JWT 角色快照。
- 因 T1b 已落地 better-auth，T1a 不再保留临时 tokenVersion/Redis denylist 方案；RBAC 细粒度/2FA 不在本轮范围。

### 2.4 边界加固

- **同源校验**：新增 `server/middleware/1-same-origin.ts`，对所有 `/api` 写请求（POST/PUT/DELETE/PATCH）统一执行 `assertSameOrigin`；继续保留认证写接口显式校验。策略：浏览器跨站（Sec-Fetch-Site/Origin 不匹配）拒绝；无 Origin/Sec-Fetch-Site 的非浏览器 API 客户端保持兼容放行（避免破坏脚本/外部集成）。
- **限流**：保留 IP+路径基础限流（auth 10/min、邮件 5/min、afdian 60/min、写请求 20/min、读 60/min），新增账号维度限流（登录 10 次/15 分钟/规范化用户名、注册 5 次/15 分钟/邮箱、忘记密码 5 次/15 分钟/邮箱）。无 `REDIS_URL` 时仍为进程内 LRU（多实例部署需配置 Redis，文档记录）。
- **恒定时间比较**：Webhook token 使用 SHA-256 + `timingSafeEqual`（原有、fail-closed）；API Key 与 CRON Bearer secret 改为 `safeCompare`（SHA-256 + `timingSafeEqual`，不提前返回）。
- **配置 fail-fast**：新增 `server/utils/security.ts` 与 `server/plugins/validate-config.ts`：启动校验 `BETTER_AUTH_SECRET || JWT_SECRET`（兼容 `NUXT_BETTER_AUTH_SECRET`/`NUXT_JWT_SECRET`）必填且 >=32 字符、BASE_URL 合法、邮箱验证开关为合法布尔；缺失/占位/过短在 production 直接失败；非 production 输出错误；Webhook/Redis 缺失给出 warning；`docker-compose.yml` 明确映射原始 `JWT_SECRET`/`BETTER_AUTH_SECRET`/`AUTH_REQUIRE_EMAIL_VERIFICATION`/`AUTH_TRUSTED_ORIGINS`，避免容器内仅 `NUXT_JWT_SECRET` 导致启动失败。

## 3. T1b better-auth 引入与账号治理

### 3.1 引入路径与兼容决策

- **选型结论（PoC + 落地一体化）**：采用 better-auth `1.7.31` 直接接入现有 Nuxt server routes 与 PostgreSQL，使用 `pg.Pool` + 内置 Kysely 适配器；未走官方 CLI 自动迁移（避免覆盖现有 TypeORM schema），由项目迁移脚本幂等管理 DDL/数据。
- **表映射（不迁移业务表结构）**：better-auth `user` 模型映射既有 `afdian_user` 表：`name → nickname`、`emailVerified → email_verified`、`createdAt/updatedAt`、新增 `image`；`session/account/verification` 使用 `afdian_session/afdian_account/afdian_verification`；新增 `afdian_audit_log`。`role/initialPassword/initialEmail/banned/banReason/banExpires/auth0Id/oauthId` 通过 `additionalFields` 映射现有/新增列（注意 TypeORM snake_case 将 `auth0Id` 映射为 `auth_0_id`，better-auth 同步使用 `auth_0_id`）。ID 生成强制 `uuid` 以兼容现有 UUID 与 `orders.userId`。
- **密码兼容**：custom `emailAndPassword.password.hash/verify` 使用 bcrypt cost 10；现有 `afdian_user.password` 保留（回滚依据），迁移脚本将其复制到 `afdian_account(provider_id='credential')`；新注册/改密/重置由 better-auth credential account 管理。旧 `VerificationCode`/JWT 邮箱验证链接保留兼容回退。
- **登录/注册/忘记/重置/改密路由**：保持现有 `/api/auth/*` 外部 URL 与响应封装/字段；登录成功后检查封禁状态并在命中时吊销会话（`requirePasswordChange/requireEmailChange/requireEmailVerification/token` 等），内部调用 better-auth `signInUsername`/`signUpEmail`/`requestPasswordReset`/`resetPassword`/`changePassword`/`signOut`；username 插件关闭大小写归一化以兼容存量用户名；`autoSignIn:false` 保持注册后需验证/登录的既有流程。
- **Auth0/OAuth**：保留现有 SPA Auth0 id_token 校验与自定义 OAuth state/回调逻辑（不回归现有流程），保留 `auth0Id/oauthId` 映射与已验证邮箱绑定防护；登录成功后检查封禁状态、通过 better-auth DB session 签发会话，并同步写入 `afdian_account`（providerId `auth0`/配置的 OAuth providerId）以逐步统一账号模型。迁移脚本排除 OAuth/Auth0 旧随机占位密码的 credential 迁移；OAuth 创建的无 credential 账号在改密路由支持 `setPassword` 路径（仅 `initialPassword=true`/无 credential 时）。
- **数据/部署影响**：生产不启用 TypeORM synchronize，新增列/表必须执行 `node scripts/migrations/migrate-t1-better-auth.mjs --dry-run` 审核后执行迁移（事务、幂等；新表 `id` 默认 `pg_catalog.gen_random_uuid()`，并确保 `afdian_user.id` 默认；`afdian_user.password` 改为可空以支持 better-auth 注册）；已提供 `--rollback --yes`（删除新表/列，需先备份；`--rollback --dry-run` 可只读预览）。SQL 默认假设 `ENTITY_PREFIX=afdian_`，自定义前缀需先调整脚本；运行镜像只含 `.output`，生产迁移应在仓库/备份环境中执行或挂载脚本。旧 JWT 会话失效；**回滚以恢复数据库备份为主**：旧 `afdian_user.password` 仅保留迁移审计/兼容用途，改密/重置后只更新 better-auth credential account，不能视为旧登录密码的可靠备份，回滚代码前应评估强制重置或恢复备份。

### 3.2 账号治理（T1b）

- `User` 实体新增 `image/banned/banReason/banExpires`；迁移补齐历史空昵称为 username，并将管理员邮箱标记已验证。
- 新增管理员 API（均 `requireAdmin` + 同源校验 + 审计）：
  - `PUT /api/admin/users/[id]/role`：仅允许 `USER/ADMIN`，禁止修改自己角色，禁止移除最后一个管理员；写 `user.role.update` 审计。
  - `POST /api/admin/users/[id]/ban`：封禁/解封、原因与可选过期时间；禁止封禁自己；封禁时吊销该用户全部 better-auth 会话；写 `user.ban`/`user.unban` 审计。
  - `GET /api/admin/audit-logs`：管理员分页查询审计日志。
- 未纳入本轮：2FA、细粒度 RBAC/权限矩阵、OAuth 多身份/解绑/合并、用户删除；记录为 T1 遗留候选。`AGENTS.md` 未改（待授权）。

## 4. 验证与部署/回滚说明

- 质量门：`pnpm install --frozen-lockfile`、`pnpm run lint`、`pnpm run typecheck`、`pnpm test`（16 文件/83 例通过）、`pnpm run lint:css`、`pnpm test:coverage`（Statements 66.83%）、`pnpm build`、`pnpm test:visual`（18/18 PASS，diffPixels=0），详见提交与 CI 日志。
- 回归探针：认证/订单/会话/治理/配置/迁移测试（新增 `orders-create`、`auth-routes`、`auth-middleware`、`admin-governance`、`security`、`better-auth-config` 等）；真实浏览器探针验证登录未验证邮箱提示与注册最小 8 位校验（`/tmp/opencode/t1-ui-probe.log`），视觉基线 18/18 通过。
- **真实 PostgreSQL 冒烟**：本地临时 `postgres:16` 容器创建既有 schema + legacy bcrypt 用户后执行迁移脚本（dry-run/实际/幂等/rollback 均通过）；启动生产构建服务实测 initAdmin + better-auth 管理员登录、legacy 密码登录、登出会话吊销、注册/未验证登录 403/校验后登录、改密会话轮换、忘记/重置密码与会话吊销、订单服务端派生/防篡改、管理员角色/封禁/审计 API、封禁登录拒绝、cron Bearer 契约，全部 PASS（`/tmp/opencode/t1-real-db-smoke4.log`、`t1-migration-apply3.log`、`t1-migration-idempotent.log`、`t1-rollback-apply.log`）。当前环境未验证真实 SMTP 外发（发信失败已按异步日志降级，不影响响应）。
- 已知剩余注意：无 Redis 时限流仍为单实例；Serverless 下 fire-and-forget 邮件存在丢信风险（建议 waitUntil/队列，后续 T2/运维加固）；最后管理员并发降级检查未加事务锁（建议后续改事务/约束）；自定义 `ENTITY_PREFIX` 需同步调整迁移脚本；回滚以数据库备份为主。
- 部署顺序：备份数据库 → `node scripts/migrations/migrate-t1-better-auth.mjs --dry-run` → 执行迁移（事务）→ 配置 `BETTER_AUTH_SECRET`（或沿用 ≥32 字符 `JWT_SECRET`）/`BASE_URL`/邮箱验证开关 → 重建/部署 → 验证登录/登出/改密/重置/邮箱验证/Auth0/OAuth/管理员 API；多实例配置 `REDIS_URL`；旧会话会要求重新登录。
- 回滚：优先恢复代码与数据库备份；如需仅回滚 schema，`node scripts/migrations/migrate-t1-better-auth.mjs --rollback --yes` 删除新表/新增列（会丢失 better-auth 会话/账号/审计数据；`afdian_user.password` 保留）。
