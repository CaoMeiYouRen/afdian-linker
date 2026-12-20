# better-auth 迁移可行性评估（候选草稿）

> 日期：2026-12-20
> 状态：**候选评估草稿**（仅调研与存档；未立项、未进入当前阶段、未修改运行代码/配置/依赖）
> 评估基线：`master` HEAD `8281b3a`（评估开始时工作区干净；本次文档改动未提交；本地 `origin/master` 引用落后 1 个提交，本次未执行 fetch/pull）
> 关联候选：[docs/plan/backlog.md](../backlog.md)
> 能力核对：2026-12-20 通过 Context7（库 ID `/better-auth/better-auth`）与 better-auth 官方文档核对；以下文档链接均为当日访问的官方资料，实际版本约束以未来安装时的 `package.json` 与官方文档为准。

## 1. 结论摘要

- **当前不建议直接启动全量迁移（方案 B）**。afdian-linker 当前认证功能可用，better-auth 能显著改善会话吊销、用户/角色管理、OAuth 账号绑定、2FA/passkey 等能力，但本仓库是 **TypeORM + PostgreSQL + 用户名密码登录 + 自定义 JWT Cookie + 自定义 Auth0/OAuth 绑定**，与 better-auth 的数据模型和适配器假设存在多处结构性差异，且官方未提供 TypeORM 适配器。
- **推荐：方案 C（暂不迁移，登记候选并设触发条件）；若用户希望验证可行性，先执行方案 A（隔离 PoC，3–6 人日）**。不建议把全量迁移与 caomei-ui 迁移并行推进；建议在 caomei-ui 迁移稳定后，或出现明确的 2FA/RBAC/多管理员/OAuth 多身份需求时再启动方案 B。
- 主要成本/风险集中在：数据迁移（密码 hash、username、auth0Id/oauthId、订单 `userId` 关联）、数据库适配层（TypeORM vs Kysely/pg 或自定义适配器）、API/前端会话改造、Auth0 流程替换、测试与灰度/回滚。
- 主要收益：内置数据库会话与多设备会话吊销、邮箱验证/密码重置、OAuth/通用 OAuth 与账号绑定、Admin 插件（角色/封禁/用户管理/会话管理）、可选 2FA/passkey、CLI 迁移与 schema 检查。

## 2. 现状复核（用户体系与权限管理）

### 2.1 数据模型与关键字段

- ORM/数据库：TypeORM + PostgreSQL，表前缀 `afdian_`、命名策略 `snake_case`，非生产启用 `synchronize`（`server/utils/database.ts:18-33`）。
- 用户实体 `User`（`server/entities/user.ts:16-76`；基础字段 `server/entities/base-entity.ts:5-12`；角色枚举 `types/user.ts:4-7`）：
  - `id`（UUID 主键）、`createdAt`、`updatedAt`；
  - `username` 唯一、`email` 唯一、`nickname` 可空；
  - `password` 为 `select: false`，插入/更新前以 bcrypt cost 10 哈希（`user.ts:32-41`）；
  - `role` 枚举 `USER` / `ADMIN`，默认 `USER`（`user.ts:43-50`）；
  - `initialPassword`、`initialEmail`（已 deprecated）、`emailVerified`；
  - `auth0Id`、`oauthId` 各自唯一可空（单用户仅两个第三方身份列，无独立 account/multi-identity 表）；
  - `orders` OneToMany。
- 无软删除/封禁/用户状态字段；无多租户/组织表。
- 认证辅助表：`VerificationCode`（`code`、`type`、`used`、`expiresAt`、`userId`；`server/entities/verification-code.ts:5-24`）保存邮箱验证/密码重置一次性 token。

### 2.2 认证、会话与密码/邮箱流程

- 注册：`POST /api/auth/register`，Zod 校验 username/nickname/email/password(min 6)；检查用户名/邮箱唯一；创建 `role=USER`、`initialPassword=false`、`initialEmail=false`、`emailVerified=false`；发送邮箱验证邮件（`server/api/auth/register.post.ts:9-45`）。
- 登录：`POST /api/auth/login` 按 **username** 查询并 `addSelect('user.password')`，bcrypt 校验；`setAuthSession` 写 Cookie 并返回 `token`/`require*` 字段（`login.post.ts:21-62`）。不是按邮箱登录。
- 会话：JWT + HttpOnly Cookie：
  - Cookie `auth_session`，`httpOnly`、`secure`（仅 `NODE_ENV=production`）、`sameSite=strict`、`maxAge=86400`；JWT payload `{ id, role, iat, exp }`，24h 过期，无 refresh token（`server/utils/session.ts:5-8,34-43,62-74`）。
  - 改密/重置密码调用 `revokeUserSessions` 写 `session_revoked_at:{id}`（TTL 25h），按 `iat * 1000 < revokedAt` 判断旧会话失效（`session.ts:21-32`、`auth/change-password.post.ts:41`、`auth/reset-password.post.ts:52`）。
  - 登出只删除 Cookie，不吊销服务端 token（`server/api/auth/logout.post.ts:4-13`）。
  - 无 Redis 时吊销/限流依赖进程内 LRU（`server/utils/cache.ts:64-74`）。
- 密码修改/重置：改密需旧密码校验；忘记密码只给 `emailVerified` 用户发 30 分钟随机 hex token，统一返回文案；重置校验 `VerificationCode(reset_password/unused/expiry)` 后更新密码、标记 used、吊销旧会话（`change-password.post.ts:14-44`、`forgot-password.post.ts:20-26`、`reset-password.post.ts:26-54`、`server/utils/email.ts:65-82`）。
- 邮箱验证：token 为 `<random>.<HMAC(secret, userId, email, random)>`，保存 `VerificationCode(email_verify)`，1 小时有效；公开回调校验 HMAC 并置 `emailVerified=true`、`used=true`；保留旧 JWT 回退路径（`server/utils/email-token.ts`、`email.ts:14-32`、`user/email-verify-callback.get.ts:22-59`）。
- 第三方登录：
  - Auth0 SPA（`plugins/auth0.client.ts:4-19`，`VITE_AUTH0_*`）+ `/api/auth/auth0-login` 服务端用 JWKS/RS256/audience/issuer 校验 id_token，按 `auth0Id` 查找，已验证邮箱才允许按邮箱绑定已有账号，未验证邮箱用合成占位邮箱（`server/api/auth/auth0-login.post.ts:14-61,88-144`）。
  - 自定义 OAuth 2.0 单客户端（env 配置）：授权生成随机 `state` 同时写 cache 10min + HttpOnly/SameSite=lax Cookie；回调校验 state、换 token、取用户信息，绑定规则同 Auth0（`oauth-authorize.get.ts:18-37`、`oauth-callback.get.ts:28-135`、`server/utils/oauth.ts:142-180`）。
  - 无账号解绑/合并/多身份表。

### 2.3 权限与守卫

- 仅 `USER` / `ADMIN` 两级角色（`types/user.ts:4-7`）；角色存 `user.role` 并写入 JWT `session.role`；服务端按 JWT role 鉴权（`server/middleware/auth.ts:50`、`server/utils/auth.ts:20-28`）。
- 管理员初始化：`initAdmin` 在数据库首次初始化时创建 `username='admin'`，`ADMIN_PASSWORD`/`ADMIN_EMAIL` env 或随机密码，`role=ADMIN`（`server/utils/database.ts:47-89`）；无改角色/删除/封禁/多管理员 API。
- 页面/API 双层守卫：
  - 服务端 `server/middleware/auth.ts:6-56`：路径归一化、`publicPaths`/`/api/public`/静态资源放行；读 Cookie 会话并检查吊销；未登录 API 401/页面 302 `/login`；写入 `event.context.auth`；`/admin` 与 `/api/admin` 非 ADMIN 返回 403。
  - 客户端 `middleware/auth.global.ts:3-31`：`publicPaths` 白名单、`fetchUserInfo`、未登录跳转、`/admin` 非管理员 `return false`；页面 `definePageMeta` 的 middleware 基本已注释。
  - 管理 API（10 个 `/api/admin/*` + `/api/afdian/sync`）调用 `requireAdmin`；订单/用户接口依赖全局 `event.context.auth`，订单按 `userId` 归属过滤（`orders/index.get.ts:12-18`、`orders/[id].get.ts:22-26`）。
  - 外部接口：`/api/public/orders/*` 校验 `X-Api-Key` 并只返回 `toPublicOrder` 白名单；`/api/afdian/webhook` 校验 query `webhookToken`；`/api/cron` 校验 `Bearer CRON_SECRET`（`utils/public-paths.ts:1-26`、`server/utils/order.ts:6-31`、`server/utils/webhook.ts:9-16`、`cron/index.ts:6-13`）。

### 2.4 对 better-auth 迁移影响最大的既有细节

1. **登录标识是 username 而非 email**（`login.post.ts:21-26`）；better-auth 默认 `signIn.email`，需要 `username` 插件（`signIn.username`）或改造登录入口。
2. **密码 hash 存于 TypeORM `user.password`（bcrypt 10）**；better-auth 默认把密码存在 `account` 表、`providerId='credential'`，默认 scrypt；需要自定义 `emailAndPassword.password.hash/verify` 以兼容 bcrypt，或登录时重哈希迁移。
3. **当前 JWT + 自定义 Cookie 无需 DB session 表**；better-auth 默认使用数据库 `session` 表（默认 7 天、可滑窗）及自身 Cookie，前端 `useUserStore`/`/api/user/info`、`middleware/auth.global.ts` 与全部依赖 `event.context.auth` 的接口需要改造。
4. **自建 `VerificationCode` 与 HMAC/JWT 邮箱 token** 与 better-auth 的 `verification` 表/回调 URL/`sendVerificationEmail`/`sendResetPassword` 机制不同；切换后旧邮件链接将失效。
5. **角色大小写/模型不同**：当前 `USER/ADMIN`，better-auth Admin 插件默认 `user/admin` 并新增 `banned/banReason/banExpires` 等用户字段与会话字段；需要明确 `role` 的唯一事实源与映射。
6. **第三方身份列 `auth0Id/oauthId`** 需迁移为 better-auth `account` 表（`providerId` + `accountId`），并决定继续使用 Auth0 作为上游 IdP 还是改为内置 Google/GitHub/Microsoft 直连。
7. **数据库适配**：项目现有业务实体用 TypeORM；better-auth 无官方 TypeORM 适配器（官方支持内置 Kysely + PostgreSQL/pg、Drizzle、Prisma、MongoDB，社区适配器另列），需要 Kysely/pg 独立管理认证表或自写适配器，并处理与 `orders.userId`、`afdian_user` 的数据关系。
8. **管理员初始化/密码策略**：当前 `ADMIN_PASSWORD` + `initAdmin` + `initialPassword` 前端提示；better-auth 用 `BETTER_AUTH_SECRET`/`BETTER_AUTH_URL`、CLI `create-admin` 或迁移脚本，且邮箱密码默认最小长度 8（当前 6）。
9. **现有测试/运维**：当前仅有 9 个 unit + 1 个 e2e/api-index 测试文件（共 54 例，其中有 auth0-login/oauth-callback/oauth-email/email-token 等局部认证单测），**无完整认证集成/E2E/视觉基线**；生产未启用 `synchronize` 且无迁移体系，切换需要单独迁移方案与回滚计划。

## 3. better-auth 能力核实（官方文档）

### 3.1 框架、Nuxt 4 与 Vue 3.5 集成

- Framework-agnostic TypeScript；Nuxt 集成官方文档提供：
  - 服务端 catch-all Nitro 路由 `server/api/auth/[...all].ts`，用 `defineEventHandler` + `auth.handler(toWebRequest(event))` 挂载 `/api/auth/*`；
  - 客户端用 `better-auth/vue` 的 `createAuthClient`，`authClient.useSession(useFetch)` 在 SSR 加载会话并通过 payload 复用；服务端路由用 `auth.api.getSession({ headers: event.headers })` 取会话；
  - 建议 `definePageMeta({ middleware: 'auth' })` 或全局 middleware 保护页面；SSR 下 `authClient` 普通调用默认不转发 Cookie，需要 `useFetch` 或带请求 headers 的 request-scoped client。
  - 来源：<https://www.better-auth.com/docs/integrations/nuxt>、<https://www.better-auth.com/docs/installation>。
- 兼容性判断：官方文档支持 Nuxt 集成与 Vue 客户端；本仓库当前 Nuxt `^4.6.4`、Vue `^3.5.46`（`package.json:49,58`）在 API 形态上匹配，但实际安装版本、Node 版本与 SSR 行为需在 PoC 中验证（本次未安装依赖，不能宣称已运行通过）。

### 3.2 数据库、Schema 与迁移

- 官方支持直接传 `pg` Pool（PostgreSQL）或 `drizzleAdapter` / `prismaAdapter` / `mongodbAdapter`；也可用内置 Kysely 支持 PostgreSQL/MySQL/SQLite/MSSQL 及其他 Kysely 方言（<https://www.better-auth.com/docs/concepts/database>、<https://www.better-auth.com/docs/adapters/other-relational-databases>）。
- **未在官方适配器页面发现 TypeORM 官方适配器**；社区适配器存在需另查/验证；若保留 TypeORM 业务实体，最现实路径是让 better-auth 用独立 Kysely/pg 管理其核心表，或为认证部分实现/维护自定义适配器（成本与风险高）。
- 核心 Schema（<https://www.better-auth.com/docs/concepts/database>）：
  - `user`（id/name/email/emailVerified/image/createdAt/updatedAt 等）
  - `session`（id/token/userId/expiresAt/ipAddress/userAgent 等）
  - `account`（id/userId/providerId/accountId/password/accessToken/refreshToken/scope 等；密码存在 `providerId='credential'` 的 account）
  - `verification`（验证/重置 token 存储）
  - 支持 `additionalFields` 扩展 user/session，`modelName`/`fields` 自定义表名/字段名；插件可追加字段和表（admin/twoFactor/organization/passkey 等）。
- Database CLI（<https://www.better-auth.com/docs/concepts/cli>、<https://www.better-auth.com/docs/concepts/database>）：
  - `npx auth@latest generate` 生成 ORM schema/迁移 SQL；`migrate` 直接将 schema 应用到数据库，**仅支持内置 Kysely adapter**；`getMigrations` 编程式迁移也只支持内置 Kysely；
  - Drizzle/Prisma 等需用各自迁移工具；日志/检查可使用 `npx auth check schema`；
  - 管理插件首管理员可用 `npx auth create-admin --email ... --role admin`（<https://www.better-auth.com/docs/plugins/admin>）。
- 次要存储：`secondaryStorage` 可将 session、verification、限流计数存 Redis（官方 `@better-auth/redis-storage` 或自定义实现）；可选 `storeSessionInDatabase` 同时落库（<https://www.better-auth.com/docs/concepts/database>）。

### 3.3 邮箱/密码、会话、邮箱验证与密码重置

- 邮箱/密码：`emailAndPassword.enabled = true`；客户端 `signUp.email`/`signIn.email`；默认密码最小 8 最大 128（官方文档）；密码默认使用 scrypt 存于 `account`，可通过 `emailAndPassword.password.hash/verify` 自定义（<https://www.better-auth.com/docs/authentication/email-password>）。
- **Username 插件**：`username()` 插件增加 `username`/`displayUsername` 字段和 `signIn.username`/`isUsernameAvailable` 端点；默认 username 3–30 字符、仅字母数字下划线点、默认转小写（可通过 validator/normalization 配置）；适合当前 afdian-linker 用 username 登录，但现有用户名可能不符合新规则，需要校验/迁移（<https://www.better-auth.com/docs/plugins/username>）。
- 邮箱验证：`emailVerification.sendVerificationEmail({ user, url, token })`；`emailAndPassword.requireEmailVerification: true` 可强制邮箱验证后才能登录，并启用注册邮箱枚举保护（<https://www.better-auth.com/docs/authentication/email-password>）。
- 密码重置：`emailAndPassword.sendResetPassword({ user, url, token })`；`requestPasswordReset`/`resetPassword`；`revokeSessionsOnPasswordReset: true` 可在重置时吊销全部会话；`changePassword({ currentPassword, newPassword, revokeOtherSessions: true })` 可吊销其它会话（<https://www.better-auth.com/docs/authentication/email-password>）。
- 会话：数据库 cookie session 默认 7 天，`updateAge` 默认 1 天；支持 `revokeSession` / `revokeOtherSessions` / `revokeSessions`、`listSessions`、`updateSession`；可选 `cookieCache`（compact/jwt/jwe，可控制撤销延迟）；无数据库可用 stateless 模式，但不适合大多数插件（<https://www.better-auth.com/docs/concepts/session-management>）。

### 3.4 OAuth、Auth0 与账号绑定

- 内置 OAuth 2.0/OIDC 社交 provider（Google/GitHub 等），`signIn.social`；`linkSocial`/`linkAccount` 支持账号链接；OAuth 状态/PKCE/校验由库管理；非内置 provider 使用 `genericOAuth` 插件，支持多个 provider、发现 URL、PKCE（默认开启）、自定义 `getUserInfo`/`mapProfileToUser` 等（<https://www.better-auth.com/docs/concepts/oauth>、<https://www.better-auth.com/docs/plugins/generic-oauth>）。
- Auth0 可作为 genericOAuth 的 corporate provider 使用；官方另有 [Auth0 → Better Auth 迁移指南](https://www.better-auth.com/docs/guides/auth0-migration-guide)，说明如何导入用户、bcrypt 密码 hash 配置与自定义 Auth0 迁移脚本；但该指南主要面向“从 Auth0 迁移离开”，本仓库当前 Auth0 是 SPA + 后端 JWT 交换，若保留 Auth0 作为 IdP 需在 PoC 验证 genericOAuth/Auth0 流程。
- OAuth 用户必须有 email（provider 不提供时需 `mapProfileToUser` 占位邮箱，文档提醒 `.invalid`/不可投递）；当前代码对未验证邮箱使用 `createSyntheticEmail` 的预劫持防护需在 better-auth 配置中用 `requireEmailVerification`、`user.validateUserInfo` 等显式复现/核对（文档见 OAuth 的 `requireEmailVerification`、`validateUserInfo`、`mapProfileToUser` 说明）。
- 当前已验证邮箱绑定、已有第三方身份拒绝、Auth0 JWT 校验逻辑（`auth0-login.post.ts`、`oauth.ts`）在 better-auth 中由库/配置接管；不能假设默认行为与本仓库完全相同，需用测试覆盖。

### 3.5 插件体系（角色/权限、Organization、2FA、Passkey）

- **Admin 插件**（<https://www.better-auth.com/docs/plugins/admin>）：
  - 默认角色 `admin` / `user`，支持多角色（逗号分隔）；`adminRoles`、`adminUserIds`；`createUser`/`listUsers`/`getUser`/`setRole`/`setUserPassword`/`banUser`/`unbanUser`/`listUserSessions`/`revokeUserSession(s)`/`impersonateUser`/`removeUser` 等 API；
  - 自定义权限：`createAccessControl(statement)`、`ac.newRole(...)`，可合并 `defaultStatements`/`adminAc`；服务端 `auth.api.userHasPermission`，客户端 `checkRolePermission`/`hasPermission`；
  - 插件向 `user` 增加 role/ban 等字段、向 `session` 增加字段，需迁移 schema；CLI `create-admin` 可创建首管理员。
  - 对 afdian-linker：可补齐当前缺失的改角色/封禁/删除/管理员会话管理；但需要把现有 `USER/ADMIN` 映射到 `user/admin`，并决定 `requireAdmin` 改用插件权限检查还是保留自有角色判断。
- **Organization 插件**（<https://www.better-auth.com/docs/plugins/organization>）：组织、成员、邀请、团队（可选）、动态角色/权限、访问控制；会增加 organization/member/invitation/team 等表与 session 字段。afdian-linker 当前无多租户/组织需求，**不建议本期引入**，仅在将来需要团队/多租户时评估。
- **Two-Factor 插件**（<https://www.better-auth.com/docs/plugins/2fa>）：TOTP、邮箱/短信 OTP、备用码、信任设备、账户锁定；增加 `twoFactorEnabled` 等用户字段和 `twoFactor` 表；默认 email/password 用户启停 2FA 需密码，OAuth/passkey 用户需 `allowPasswordless`；可选 OAuth 登录的 2FA 强制需自行 hook。
- **Passkey 插件**（<https://www.better-auth.com/docs/plugins/passkey>）：独立包 `@better-auth/passkey`（基于 SimpleWebAuthn），WebAuthn 注册/登录/列表/删除，增加 `passkey` 表；需配置 rpID/origin/trustedOrigins。
- 2FA/passkey/organization 均属可选增强，**不是本次迁移必须前置**；若只为解决当前缺口，可优先考虑 Admin 插件 + 会话管理，按需再加 2FA/passkey。

### 3.6 部署、环境变量与迁移工具

- 安装：`better-auth`（Nuxt/Vue 客户端使用 `better-auth/vue`，服务端 handler 使用 `auth.handler(toWebRequest(event))`）；若使用 passkey 需 `@better-auth/passkey`（<https://www.better-auth.com/docs/installation>、<https://www.better-auth.com/docs/plugins/passkey>）。
- 必需环境：`BETTER_AUTH_SECRET`（至少 32 字符高熵）、`BETTER_AUTH_URL`；可选 `BETTER_AUTH_SECRETS` 用于密钥轮换（<https://www.better-auth.com/docs/installation>）。现有项目需对应处理 `JWT_SECRET`/`BASE_URL`/`ADMIN_PASSWORD` 与 `VITE_AUTH0_*`/`OAUTH_*` 配置的迁移/兼容。
- 邮件发送回调中官方文档建议不要 `await` 邮件发送以避免计时攻击；Serverless 使用 `waitUntil` 或类似机制（<https://www.better-auth.com/docs/authentication/email-password>）；本项目部署含 Vercel/Docker（`README.md`、`docker-compose.yml`），需验证 Vercel 环境下的 `waitUntil`/连接池/迁移执行方式。
- CLI `generate`/`migrate`/`check schema`/`create-admin`（<https://www.better-auth.com/docs/concepts/cli>）；`migrate` 仅内置 Kysely adapter，Drizzle/Prisma 必须走 ORM 迁移；生产需新增独立迁移流程（当前项目生产未启用 TypeORM synchronize，`database.ts:22`）。
- 数据库若用 `pg` Pool + Kysely，需要评估与现有 TypeORM 连接池/事务、`DATABASE_URL`、`ENTITY_PREFIX`/schema 命名、Docker/Vercel 连接数的关系。

## 4. 迁移方案比较

### 方案 A：保留现有认证体系，仅局部评估/隔离 PoC 引入 better-auth

- **范围**：不改生产认证主链路和现有 `User`/JWT/session/API/页面；在隔离分支或独立测试路由/模块中验证 better-auth（可选：用户名插件、bcrypt 兼容、Postgres/Kysely 适配、Nuxt SSR session、Auth0/genericOAuth、Admin/2FA 插件、迁移脚本）。
- **改动面**：仅实验性 `auth.ts`/`server/api/...`/独立测试环境/评估文档；不迁移 `afdian_user`/订单关联，不改生产 `middleware/auth.ts`、前端 `stores/user.ts`、`/api/auth/*`；需要新环境变量和临时 schema 但不进生产配置。
- **数据/密码/OAuth/角色影响**：无生产影响；用抽样/模拟数据验证 bcrypt hash 进入 `account(providerId=credential)` 与 `emailAndPassword.password.hash/verify`、username 插件规则、`auth0Id/oauthId` → account 映射、`USER/ADMIN` → admin/user 映射；记录实测结论。
- **步骤**：1) 准备独立测试库/分支（不改主配置）；2) 最小 auth 实例 + Postgres/Kysely schema + username/emailPassword/sendVerificationEmail/sendResetPassword；3) 导入少量脱敏/测试用户（含 bcrypt hash、auth0/oauth 字段）验证登录/改密/重置/邮箱验证/session；4) 评估 Admin 插件 role/permission 与 2FA/passkey 插件可选能力；5) 输出 PoC 报告和 B 方案细化/放弃结论。
- **预估**：**3–6 人日**（1–2 天环境/schema/适配，2–4 天登录/迁移/前端 SSR/权限验证与报告）。
- **验收**：不触碰生产代码/配置；PoC 覆盖 bcrypt 登录、username 登录、邮箱验证/重置、session 吊销、Auth0/generic OAuth 绑定、admin 角色；给出实测兼容结论与 B 的修正估算。
- **风险与放弃条件**：风险是形成双体系认知成本/实验环境维护；若 PoC 无法在可接受改动下兼容现有 bcrypt/username/订单 userId/Auth0 语义，则放弃 B 继续保留现状；若用户不愿承担任何评估投入，则退回方案 C。

### 方案 B：完整切换为 better-auth 作为用户/会话/权限核心

- **范围**：引入 better-auth，新增其核心表（user/session/account/verification；如启用 admin/twoFactor/passkey 则含对应表/字段）；替换所有 `/api/auth/*` 登录/注册/登出/改密/忘记/重置/邮箱验证/Auth0/OAuth 路由；替换 `middleware/auth.ts`、`middleware/auth.global.ts`、`stores/user.ts` 与前端认证页面；管理权限改为 Admin 插件或自定义 access control；保留订单/套餐/支付/外部 API/Webhook 业务逻辑和页面主体。
- **改动面**（按文件/模块）：
  - 数据库：新增 better-auth schema/迁移脚本；现有 TypeORM `afdian_user` 与 `orders.userId` 关系处理；`VerificationCode` 退役/并存；`Plan/Order/WebhookLog` 保持 TypeORM（或决定统一迁移 ORM，后者范围更大，默认不做）。
  - 后端：`server/api/auth/*` 全部或大部分被 catch-all handler 替代（注意与现有 `/api/auth/*` 静态路由冲突，需移除/迁移或改用独立 base path）；`server/middleware/auth.ts`、`server/utils/auth.ts`（requireAuth/requireAdmin）、`server/utils/session.ts`、`server/utils/request.ts`（CSRF/trustedOrigins 对齐）、邮件发送（`server/utils/email.ts`/`email-token.ts`）、Auth0/OAuth 逻辑（`auth0-login.post.ts`、`oauth-*.ts`、`utils/oauth.ts`）。
  - 前端：`stores/user.ts`、`middleware/auth.global.ts`、`layouts/default.vue`/`blank.vue`、`pages/login|register|forgot-password|reset-password|change-password|profile|auth0-callback|oauth-callback|email-verify` 等使用 `better-auth/vue`/`useSession`；保留 `initialPassword` 改密提示需用 additionalFields/app 表或改 UX。
  - 配置/部署：新增 `BETTER_AUTH_SECRET`/`BETTER_AUTH_URL`/trusted origins；`nuxt.config` 环境映射；Docker/Vercel 环境与迁移命令；新增依赖（better-auth，可能 pg/Kysely 或 `@better-auth/passkey` 等）；CLI/生成 schema 流程。
  - 测试：新增认证/权限集成测试、迁移脚本 dry-run/校验、关键页面 E2E/视觉基线（当前只有 9 个 unit + 1 个 e2e/api-index 测试文件，无完整认证集成/视觉基线）。
- **数据/模型影响**：
  - 保留现有 `id`（迁移时原样写入，Better Auth 支持 UUID/id 生成配置）；`orders.userId` 与日志等引用不变；
  - `username` 走 username 插件；`nickname` 映射到 `name` 或 additionalField/应用 profile；`emailVerified` 映射；`role` 由 Admin 插件或自定义字段承载（`USER/ADMIN` → `user/admin` 或自定义 roles 映射）；
  - `password`（bcrypt）迁移到 `account(providerId='credential')`，配置 bcrypt `verify/hash` 或首次登录重哈希；`auth0Id`/`oauthId` 迁入 `account`（providerId/accountId）；`initialPassword`/`initialEmail` 降级为 additionalFields 或应用层字段（`initialEmail` 可评估废弃）；`VerificationCode` 中未过期 token 的处置（建议切流时全部失效并重新发送）。
- **API/前端/邮件/OAuth/权限影响**：
  - 响应格式由现有 `createApiResponse`/`/api/user/info` 改为 better-auth API contracts，前端调用全面改造；`requireAdmin` 改为 `auth.api.userHasPermission` 或会话 role 检查；`/admin` 路由守卫用 `useSession`/服务端 `getSession`；现有外部 API Key/Webhook/Cron 认证可保留不变（与 better-auth 无直接冲突）。
  - Auth0：建议二选一——①改用 better-auth 内置 Google/GitHub/Microsoft 直连（减少 Auth0 依赖，但需迁移/重建连接配置与回调域名）；②保留 Auth0 作为 genericOAuth provider；两者都需验证已验证邮箱绑定策略与当前防预劫持逻辑。
  - 邮箱验证/忘记密码：改为 better-auth 回调 URL；旧邮件链接失效；需配置 `sendVerificationEmail`/`sendResetPassword` 使用现有 SMTP；建议 `requireEmailVerification`/`revokeSessionsOnPasswordReset` 按安全目标明确设置。
  - 会话：切换后旧 `auth_session` JWT 全部失效（用户需重新登录）；Better Auth DB session 默认 7 天，可视需要配置 `session.expiresIn/updateAge`；多设备会话/吊销能力增强；Vercel 多实例依赖 DB（或 Redis secondaryStorage）。
- **兼容/迁移步骤（建议按阶段）**：
  1. 冻结/备份数据库，创建分支与 PoC（同方案 A）确认 adapter/username/bcrypt/Auth0/SSR 兼容，产出详细实施设计。
  2. 在旧表旁新增 better-auth schema（非破坏性，保留 `afdian_user`、`VerificationCode` 及旧认证代码），编写幂等迁移脚本：从 `afdian_user` 生成 `user`/`account`/`session` 结构、映射角色与时间戳、保留 user id；先 dry-run 输出计数/抽样/校验和。
  3. 实现新的 auth 路由与中间件（可先在新 base path 或 feature flag 后，避免 `/api/auth/*` 路由冲突），前端改用 `better-auth/vue`，接入现有 SMTP；在预发环境验证登录/改密/重置/邮箱验证/Auth0/OAuth/管理员权限/订单归属。
  4. 迁移窗口：冻结登录/写操作或短暂切换；执行迁移脚本与校验；切换 feature flag/路由；批量验证关键账号（管理员/普通用户/第三方用户/未验证邮箱/旧密码用户）；旧会话作废由用户重登。
  5. 观察期保留旧表/旧部署与回滚开关；若无问题再清理旧认证代码/表；回滚：恢复旧路由/feature flag、保留旧表与备份（Better Auth 新会话无法回滚但可强制用户重登）；迁移脚本必须可重复/可校验。
  - **双写/双读**：不建议长期双写（两套密码/session/verification 状态复杂且易冲突）；推荐“旁路建表 + 只读校验/影子登录验证 → 短暂停写切换”的蓝绿/一次性迁移方案。若必须共存期，可先让 Better Auth 只读影子验证（不签发生产 session），旧系统继续服务；不要用双写作为长期状态。
- **预估人日**：**13–21 人日**：适配/设计 2–3；数据迁移脚本/校验/回滚 3–5；后端认证/API/中间件/权限/OAuth/邮件 4–6；前端 session/页面 2–4；测试/预发/切换/观察 2–3。若增加 2FA/passkey/organization 或自定义 access control，另计 3–8 人日。
- **验收**：注册/登录（含 username 与旧 bcrypt 用户）/登出/多设备会话吊销/改密/忘记重置/邮箱验证/Admin 角色与权限/封禁/订单归属/外部 API Key/Webhook/Cron 全部回归通过；迁移脚本 dry-run 与生产演练通过；无数据丢失；回滚演练通过；新依赖/配置/文档同步。
- **风险与放弃条件**：
  - 风险：无官方 TypeORM 适配器导致双 ORM/双连接或自定义 adapter 维护成本；数据迁移/密码 hash/旧用户身份/订单关联错误；Auth0/OAuth 流程与防预劫持行为漂移；Nuxt SSR/前端会话改造面广；新旧接口/第三方客户端兼容；与 caomei-ui 迁移并行造成回归叠加；Vercel/Serverless 迁移与邮件异步问题。
  - 放弃/暂停条件：PoC 无法在可接受范围内兼容 bcrypt/username/订单 userId/Auth0 或需要维护高风险自定义适配器；没有明确业务收益（当前仅两级角色、无 2FA/passkey/多租户需求）；无法安排迁移窗口/回滚资源；或与 caomei-ui 迁移并行风险不可接受。

### 方案 C：暂不迁移，仅登记候选并设置触发条件

- **范围**：不改运行代码/配置/依赖；将本评估作为候选文档；保留当前认证体系；在 backlog 登记候选，等待用户裁定/触发条件。
- **改动面**：仅 `docs/plan/drafts/`、`docs/plan/backlog.md`、规划索引（本次落档内容）。
- **步骤**：仅落档评估与候选、登记待用户裁定事项与触发条件；后续按触发条件重新评估，不自动进入实现。
- **预估**：**0 人日实施**（本次文档已覆盖评估）；后续如触发再评估。
- **风险**：维持现状的认证安全缺口（登出未吊销、JWT role 快照、同源校验覆盖不足、密码策略偏弱等）仍需按需做本地小修；候选长期未处理可能积累技术债。
- **触发条件（建议）**：
  - 需要 2FA/passkey、细粒度 RBAC/多管理员管理、封禁/用户生命周期管理、OAuth 多身份/解绑/合并等当前体系缺失能力；
  - 当前认证安全缺口（登出未吊销、JWT role 快照、CSRF 覆盖不全、密码策略偏弱等）成为发布/审计阻断，且本地修补成本高于迁移；
  - caomei-ui 迁移已完成且稳定，团队有独立迁移窗口与回滚资源；
  - better-auth 出现更成熟的 TypeORM/现有表兼容方案，或项目决定调整 ORM/数据架构。
- **放弃条件**：长期无上述触发条件，继续保持现状（可在现状内做小修）；或决定长期不接受新的认证库依赖。

### 方案对比表

| 维度 | A 隔离 PoC/局部引入 | B 完整切换 | C 暂不迁移 |
|:---|:---|:---|:---|
| 范围 | 实验分支/独立模块，不碰生产链路 | 替换用户/会话/权限/认证 API/前端/邮件/OAuth | 仅登记候选与触发条件 |
| 现有数据/密码/OAuth 影响 | 无生产影响；抽样验证 | 需迁移用户/密码 hash/账号/角色/验证码；保留 userId 关联 | 无 |
| API/前端/邮件 | 不改造生产；PoC 验证接口 | 全部认证路由/中间件/前端会话/邮件回调改造 | 无 |
| 对 caomei-ui 迁移 | 无强依赖，但避免并行占用 | 建议在 caomei-ui 迁移稳定后执行 | 无 |
| 预估人日 | 3–6 | 13–21（含测试/回滚，不含可选插件扩展） | 0（仅文档） |
| 风险 | 低（实验环境/学习成本） | 高（数据/会话/Auth0/SSR/双 ORM/回滚） | 低（维持现状缺口） |
| 放弃条件 | PoC 不兼容/用户不投入 | 适配/迁移/收益不成立或无法安排窗口 | 出现触发条件再升级 A/B |

## 5. 建议与决策点

### 5.1 推荐结论与时机

- **推荐当前选择 C（暂不迁移），保留候选；如果需要投入验证，先做 A（3–6 人日隔离 PoC）**，不直接上 B。
- **时机**：better-auth 与 caomei-ui 迁移无技术强依赖，但两场改造都涉及前端/回归与用户会话，**不建议并行**；建议顺序（注：caomei-ui 迁移来自用户前序评估上下文，本仓库当前尚无该阶段立项/规划记录）：
  1. 先完成/稳定 caomei-ui 迁移（若用户批准），建立视觉/功能回归基线；
  2. 若出现 2FA/RBAC/多管理员/OAuth 多身份等需求，或用户希望主动降低认证技术债，再执行 A PoC；
  3. PoC 通过并明确收益/预算后，再评估是否启动 B（并先解决数据迁移/TypeORM 适配/回滚演练）。
- 若用户近期明确把「2FA/细粒度权限/多管理员管理」作为必须交付，则可在完成 caomei-ui 迁移后优先排 B；否则优先在现有体系内做小范围安全修补（如登出吊销、JWT 角色/用户状态校验、同源校验覆盖、订单服务端校验），避免为了未使用能力承担大迁移。

### 5.2 需用户裁定（≤5 条）

1. **是否现在启动全量迁移（方案 B）**？建议：暂不启动；如要验证，先批准方案 A 隔离 PoC。
2. **是否批准方案 A PoC（3–6 人日）及其边界**（允许临时分支/测试库、不安装生产依赖、仅验证 bcrypt/username/Auth0/订单关联/Admin 插件/SSR）？
3. **Auth0 去留**：保留 Auth0 作为 genericOAuth 上游，还是迁到 better-auth 内置 Google/GitHub/Microsoft 直连？（影响环境变量、回调域名、用户账号迁移与测试）
4. **数据迁移原则**：是否要求保留现有用户 UUID/`orders.userId`、旧 bcrypt 密码可直接登录、保留 `initialPassword` 改密提示语义；是否接受切换时旧会话/旧邮箱验证/重置链接全部失效并要求用户重登/重发？（影响方案 B 设计与回滚）
5. **优先级与范围**：未来是否真的需要 2FA/passkey、多管理员/封禁/RBAC、Organization/多租户？是否接受先只上 Admin/会话能力、不引入 Organization/passkey？（决定 B 是否值得及是否扩展到额外人日）

## 6. 官方资料引用（2026-12-20 核对）

- Context7 库：`/better-auth/better-auth`（官方 `docs/content/docs/` 来源）
- 安装与环境变量：<https://www.better-auth.com/docs/installation>
- Nuxt 集成：<https://www.better-auth.com/docs/integrations/nuxt>
- 数据库与核心 Schema：<https://www.better-auth.com/docs/concepts/database>
- 其他关系型数据库/Kysely：<https://www.better-auth.com/docs/adapters/other-relational-databases>
- 社区适配器入口：<https://www.better-auth.com/docs/adapters/community-adapters>
- 邮箱密码/邮箱验证/密码重置：<https://www.better-auth.com/docs/authentication/email-password>
- Username 插件：<https://www.better-auth.com/docs/plugins/username>
- 会话管理：<https://www.better-auth.com/docs/concepts/session-management>
- OAuth：<https://www.better-auth.com/docs/concepts/oauth>
- Generic OAuth：<https://www.better-auth.com/docs/plugins/generic-oauth>
- Admin 插件：<https://www.better-auth.com/docs/plugins/admin>
- Organization 插件：<https://www.better-auth.com/docs/plugins/organization>
- Two-Factor 插件：<https://www.better-auth.com/docs/plugins/2fa>
- Passkey 插件：<https://www.better-auth.com/docs/plugins/passkey>
- CLI：<https://www.better-auth.com/docs/concepts/cli>
- Auth0 迁移指南：<https://www.better-auth.com/docs/guides/auth0-migration-guide>
