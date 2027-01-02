# afdian-linker 技术栈与版本

> 更新日期：2027-01-02（caomei-ui 1.9.2 升级）
> 说明：本文记录当前实际使用的主要技术栈与版本；`AGENTS.md` 只保留大版本/链接，不写细粒度 patch 版本号。版本以 `package.json`、`pnpm-lock.yaml` 与 `node_modules` 为准，升级后请同步更新本文。

## 运行时与包管理

| 项目 | 当前版本/范围 | 说明 |
|:---|:---|:---|
| Node.js | `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`（本地验证 v26.13.1） | `package.json` `engines.node`；CI `node-version: "lts/*"` 为浮动 tag，当前解析到 Node 26 LTS 主版本，后续偶数 LTS 仍满足 `>=26.0.0`；本地 v26.13.1 质量门通过 |
| pnpm | 11（CI `version: "11"`，本地 11.28.5） | `--frozen-lockfile` 安装；`pnpm-workspace.yaml` 管理 overrides/构建白名单 |
| 框架 | Nuxt 4.7.1、Vue 3.5.48、Vue Router 5.7.5 | 全栈 SSR/CSR；Nuxt 4 目录结构 |
| 语言 | TypeScript 6.0.3（严格模式） | TS 7 暂缓；`nuxt typecheck --noEmit` |
| 构建 | Vite 8.4.4、Nitro/Nitropack 2.14.0 | `pnpm build` 产出 `.output/` |
| 样式 | 原生 CSS + SCSS（sass 1.109.0） | 不使用 UnoCSS/Tailwind；sass 2 暂缓 |

## UI 与前端

| 项目 | 当前版本 | 说明 |
|:---|:---|:---|
| caomei-ui | 1.9.2 | 唯一 UI 组件库（Nuxt 模块，prefix `Caomei`）；1.9.2 含 FormItem 标签点击跳过隐藏控件修复与 SelectButton/Slider 移动端窄屏边界修复，无公共 API/BREAKING 变更；运行时传递依赖 reka-ui 2.13.1、@tanstack/vue-table 9.3.8、@lucide/vue 1.96.0 |
| @lucide/vue | 1.96.0 | 图标（caomei-ui 1.9.2 依赖 ^1.48.0，lock 解析 1.96.0） |
| 状态/工具 | Pinia 4.1.1、@pinia/nuxt 1.0.3、@vueuse/core 15.1.0、dayjs | 状态与组合式工具 |
| 旧 UI 栈 | 已移除 | Vuetify/PrimeVue/@mdi/font/primeicons 及相关配置已清理（S6） |

## 后端与数据

| 项目 | 当前版本 | 说明 |
|:---|:---|:---|
| 服务端 | Nuxt server routes (Nitro) | API 路由位于 `server/api/` |
| 数据库 | PostgreSQL + TypeORM 0.3.31、pg 8.23.1 | 生产环境不启用 TypeORM `synchronize`，使用迁移脚本 |
| 认证 | better-auth 1.7.31、bcrypt 6.0.0 | better-auth 数据库会话 + 账号/验证/审计表；bcrypt 兼容旧密码；保留 Auth0/OAuth 登录 |
| 其他 | jsonwebtoken 9.0.3、jwks-rsa 4.0.1、Auth0 SDK 7.11.0 | Auth0 id_token 校验、既有 OAuth 流程 |
| 国际化 | @nuxtjs/i18n 10.8.0（T3 Phase I 引入） | zh-CN 默认无前缀 + `/en` 前缀、cookie `afdian_locale`、Accept-Language/query locale 检测（`getRequestLocale`/`getWebRequestLocale`）、hreflang；页面/后台/API 错误与校验/邮件模板/Webhook 通知 zh/en 抽取已完成（I1–I7），static CJK 门禁与 i18n 路由/主题 E2E（I8a）、6 张 en 浅色视觉基线（I8b）已完成；i18n-messages 生成文件已定向豁免 ESLint max-lines；en 人工审校清单见 `docs/i18n-translation-review.md`，`en` 暗色/完整 en 矩阵与对比度等留 T4 |
| 校验/工具 | zod 4.6.7、lodash-es 4.18.1、lru-cache 11.6.0、nodemailer 10.6.7 | 请求校验、缓存/限流、SMTP 发信 |
| 缓存/队列 | ioredis 5.11.1（可选） | 配置 `REDIS_URL` 后多实例共享限流/缓存；ioredis 6 暂缓 |

## 质量与发布工具

| 项目 | 当前版本 | 说明 |
|:---|:---|:---|
| 测试 | Vitest 5.1.2、@vitest/coverage-v8 5.1.2、happy-dom 21.0.4 | `pnpm test` / `pnpm test:coverage`；CI Test/Docker/Release 质量门运行 `pnpm test` |
| Lint | ESLint 10.17.0、eslint-config-cmyr 3.0.0、@nuxt/eslint 1.17.0、eslint-plugin-vue 10.14.0 | 共享配置复用；`pnpm run lint` |
| 样式检查 | Stylelint 18.2.0、stylelint-config-cmyr 1.1.0 | `pnpm run lint:css` |
| 视觉基线 | Playwright-core 1.66.1（Chromium 1259 本地缓存） | `pnpm test:visual` / `pnpm test:visual:update`；默认本地执行，N2-3 起由每周定时（周一 02:00 CST）+ 手动 `browser-audit.yml` 在 CI 执行（不随 push/PR，成本见 [CI 成本方案](./plan/2026-12-29-n2-2-n2-3-ci-cost-plan.md)）；T4c 补齐 zh/en × light/dark 4 矩阵 72 张基线 |
| 性能预算 | Node/Playwright 本地脚本（无新增依赖） | `pnpm test:perf`（需先 `pnpm build`）校验 `.output/public` 体积、最大 JS/CSS chunk、公开 API p95 与页面加载预算；输出 `artifacts/ui-audit/t4d-perf-budget.json`；默认本地执行，N2-3 起每周定时/手动 `browser-audit.yml` 执行并上传证据（不随 push/PR） |
| 无障碍审计 | axe-core 4.14.1（MPL-2.0，devDependency） | `pnpm test:a11y`（需先 `pnpm build`，本地 Playwright 注入执行 68 次 WCAG 2.2 A/AA 扫描与对比度/响应式审计）；默认本地执行，N2-3 起每周定时/手动 `browser-audit.yml` 执行并上传证据（不随 push/PR）；不打入运行时产物 |
| 提交与发布 | semantic-release 26.0.2、semantic-release-cmyr-config 1.1.1、commitlint-config-cmyr 1.0.1、commitizen 6.1.0、husky 9.0.11、lint-staged 17.7.0 | Conventional Commits；Release 由 `.github/workflows/release.yml` 手动/定时触发 |
| 监控 | @sentry/nuxt 10.73.0 | @sentry/nuxt 11 暂缓 |

## 依赖治理备注

- `minimumReleaseAgeExclude` 的过期条目已清理（`caomei-ui@1.9.0`、`eslint-plugin-vue@10.14.0` 发布已超过窗口）。
- `@typescript-eslint` 已通过 overrides 统一到 8.76.0，消除 8.69/8.76 双实例。
- `@stylistic/eslint-plugin` 仍并存 5.10.0（`@nuxt/eslint-config` 声明 `^5.10.0`）与 6.1.0（`eslint-config-cmyr` 声明 `^6.1.0`），属于上游主版本范围冲突，不强行 override；待上游对齐后清理。
- 后续大版本暂缓：TypeScript 7、@sentry/nuxt 11、ioredis 6、sass 2、typeorm 1、commitlint-config-cmyr 2。

## 相关文档

- [项目约定（AGENTS.md）](../AGENTS.md)
- [使用说明](./README.md)
- [T1 安全加固与账号治理方案](./plan/2026-12-22-t1-security-better-auth-plan.md)
- [T2 工程与发布治理方案](./plan/2026-12-23-t2-engineering-release-plan.md)
- [视觉基线与脚本说明](../tests/visual/README.md)
- [i18n 英文文案人工审校清单](./i18n-translation-review.md)
- [性能预算与观测/审计日志基线](./operations-observability.md)
