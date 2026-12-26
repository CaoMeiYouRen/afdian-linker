# afdian-linker 使用说明

## 项目简介

afdian-linker 是一个基于 Nuxt 4 & TypeScript 的全栈项目，集成了爱发电 API，提供统一的订单管理、赞助支付、用户管理和外部查询能力。适用于个人或团队进行赞助管理、订单同步、Webhook 处理等场景。

## 主要功能

-   多支付渠道扩展（如爱发电、可扩展其它渠道）
-   统一订单生命周期管理（创建、支付、过期、同步等）
-   支持 Webhook 自动同步订单
-   丰富的后台管理功能（订单、用户、商品方案管理）
-   邮箱注册、登录、第三方登录（如 Auth0）
-   API Key 机制，支持外部系统安全查询订单
-   支持多种推送方式（Server 酱、邮件、钉钉、企业微信、Telegram、Discord 等）
-   支持 Docker/Vercel 等部署方式

## 系统架构

-   前端：Nuxt 4 + Vue 3 + TypeScript + caomei-ui
-   后端：Node.js + TypeORM + PostgreSQL；认证基于 better-auth 数据库会话（bcrypt 兼容旧密码）并保留 Auth0/OAuth
-   邮件/推送：支持多种推送服务
-   部署：支持本地、Docker、云函数等多种方式
-   详细技术栈与版本见 [技术栈文档](./tech-stack.md)

## 快速开始

### 1. 克隆项目

```sh
git clone https://github.com/CaoMeiYouRen/afdian-linker.git
cd afdian-linker
```

### 2. 安装依赖

```sh
npm install
# 或 yarn
# 或 pnpm install
```

### 3. 配置环境变量

复制 `.env.example` 为 `.env`，根据实际情况填写：

-   `DATABASE_URL`：PostgreSQL 数据库连接字符串
-   `JWT_SECRET`：JWT 密钥（必填，至少 32 位随机字符）
-   `ADMIN_PASSWORD`：管理员初始密码（必填，至少 12 位随机字符）
-   `AFDIAN_USER_ID`、`AFDIAN_TOKEN`：爱发电 API 配置
-   `AFDIAN_WEBHOOK_TOKEN`：Webhook 安全令牌（必填且必须足够随机）
-   `AUTH_API_KEYS`：外部查询 API 的 Key，多个用英文逗号分隔
-   `TRUST_PROXY`：仅在可信反向代理后设为 `true`
-   邮件推送、第三方推送等可选配置

> 生产运行 `node .output/server/index.mjs` 时，Nuxt 只接受 `NUXT_` 前缀的运行时变量覆盖；
> `docker-compose.yml` 已把上述无前缀变量自动映射为对应的 `NUXT_` 变量。

### 4. 初始化数据库

首次运行会自动初始化数据库和管理员账号（用户名：`admin`）。请务必在 `.env` 中设置 `ADMIN_PASSWORD`；
未设置时会生成随机初始密码并输出到启动日志，请立即保存并在首次登录后修改。已有管理员不会被自动改密。

### 5. 启动开发环境

```sh
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000) 即可。

---

## Vercel 部署

点击下方按钮一键部署到 Vercel。

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FCaoMeiYouRen%2Fafdian-linker.git)

## Docker 部署

### 1. 配置环境变量

建议使用 `.env` 文件或在 `docker-compose.yml` 中设置环境变量。

### 2. 启动服务

```sh
docker-compose up -d
```

`docker-compose.yml` 会校验 `DATABASE_URL`、`JWT_SECRET`、`ADMIN_PASSWORD` 是否已设置，并自动把
`AFDIAN_*`、`SMTP_*`、`OAUTH_*` 等变量映射为 Nuxt 运行时需要的 `NUXT_` 前缀。

镜像支持 `linux/amd64` 与 `linux/arm64` 多架构，由 GitHub Actions 使用对应架构的原生 runner 构建并发布多架构 manifest。

> 不要在构建镜像时注入生产密钥。项目已通过 `.dockerignore` 排除 `.env`，请在运行时通过环境变量注入。

### 3. 访问服务

默认端口为 3000，可通过 `http://<服务器IP>:3000` 访问。

---

## 安全配置建议

-   `JWT_SECRET` / `BETTER_AUTH_SECRET`、`ADMIN_PASSWORD`、`AFDIAN_WEBHOOK_TOKEN` 必须使用随机生成的高强度值，不要使用示例值。
-   多实例 / Serverless 部署建议配置 `REDIS_URL`，否则限流与缓存只在单实例内生效（登录会话已存于数据库，可跨实例共享）。
-   仅在可信反向代理会覆盖 `X-Forwarded-For` 时设置 `TRUST_PROXY=true`；直接暴露端口时保持 `false`。
-   公共订单查询接口需要 `AUTH_API_KEYS`，未配置时默认拒绝。
-   构建镜像时不要注入生产密钥；`.dockerignore` 已排除 `.env`。

## 常用命令

-   `npm run dev`：本地开发启动
-   `npm run build`：编译生产环境
-   `npm run lint`：代码检查
-   `node .output/server/index.mjs`：运行生产构建（或 `pnpm preview`）

---

## API 简介

-   `/api/orders`：用户订单查询
-   `/api/admin/orders`：管理员订单管理
-   `/api/plans`：商品方案查询
-   `/api/user/info`：获取当前用户信息
-   `/api/auth/login`、`/api/auth/register`：登录/注册
-   `/api/afdian/webhook`：爱发电 Webhook 回调
-   `/api/afdian/sync`：手动同步爱发电订单

详细接口参数请参考源码。

---

## 常见问题

### 1. 如何修改管理员密码/邮箱？

首次启动会自动创建管理员账号。推荐在 `.env` 中设置 `ADMIN_PASSWORD` 后再首次启动；
登录后也可在后台修改密码。若首次启动时未设置，请从启动日志中获取随机初始密码并立即修改。

### 2. 邮件/推送收不到？

请检查环境变量配置，确认 SMTP/推送服务参数填写正确。

### 3. 数据库连接失败？

请确认 `DATABASE_URL` 配置正确，数据库已启动并允许连接。

---

## 规划与候选

- [规划文档索引](./plan/README.md)
- [当前阶段与切片（阶段 0～S6、T1、T2、T3、T4 均已完成）](./plan/todo.md)
- [技术栈与版本](./tech-stack.md)
- [T1 安全加固与账号治理（含 better-auth）](./plan/2026-12-22-t1-security-better-auth-plan.md)
- [T2 工程与发布治理](./plan/2026-12-23-t2-engineering-release-plan.md)
- [caomei-ui 迁移实施方案](./plan/2026-12-20-caomei-ui-migration-plan.md)
- [视觉基线与脚本说明](../tests/visual/README.md)
- [i18n 英文文案人工审校清单](./i18n-translation-review.md)
- [性能预算与观测/审计日志基线](./operations-observability.md)
- [下一阶段规划评估草案（2026-12-26，组合 A 已立项）](./plan/drafts/2026-12-26-next-stage-planning.md)
- [当前阶段 N2+N4 实施方案（组合 A）](./plan/2026-12-26-n2-engineering-n4-i18n-plan.md)
- [候选池](./plan/backlog.md)
- [better-auth 迁移评估（候选草稿）](./plan/drafts/2026-12-20-better-auth-migration-assessment.md)

## 贡献与支持

欢迎提交 PR、Issue 或建议！详细贡献指南见 [CONTRIBUTING.md](../CONTRIBUTING.md)。

---

如需更多帮助，请查阅主项目仓库或提交 Issue。
