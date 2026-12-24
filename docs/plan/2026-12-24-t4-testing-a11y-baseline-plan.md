# afdian-linker T4 数据迁移/测试/可访问性基线实施方案

> 日期：2026-12-24
> 状态：**用户 2026-12-24 授权开始推进 T4（横切阶段，原估 5–10 人日）；T4 已启动，按切片独立验收；T4a（迁移/备份/回滚）、T4b（认证/订单集成测试与关键 E2E）、T4c（axe/WCAG、移动/平板、完整 4 矩阵视觉与对比度）与 T4d（性能预算/观测审计基线）已全部完成，T4 收口；真实生产 DB 变更窗口/演练与真实发版仍为人工/生产项；不自动发布/发包，不改 AGENTS.md（除非另行授权）**
> 基线：`origin/master` `b99516e`（T1/T2/T3 及 i18n I1–I8b 已完成，工作区干净）
> 关联：[todo.md](./todo.md)、[backlog.md](./backlog.md)、[规划索引](./README.md)、[下一阶段规划候选草案](./drafts/2026-12-22-next-stage-planning.md)、[T1 方案](./2026-12-22-t1-security-better-auth-plan.md)、[T3 草案](./drafts/2026-12-23-t3-dark-i18n-plan.md)、[视觉基线说明](../../tests/visual/README.md)

## 1. 目标与边界

- **目标**：补齐 T4 横切质量基线——版本化数据库迁移与备份/恢复/回滚演练；认证/订单 API 集成测试与关键 E2E；axe/WCAG 自动化、移动/平板交互与完整 `en × 暗色` 视觉/对比度矩阵；性能预算与观测/审计日志基线。
- **边界**：不修改 `AGENTS.md`（需授权）；不操作 GitHub PR/issue；不连接或修改生产数据库/部署环境，不做生产 schema 数据变更；不自动发布/发包；不新增依赖前先确认（axe/浏览器等服务可能需用户裁定）；每切片独立 Review Gate（安全相关加 security-guardian 检查）、中文 Conventional Commits、推送并监控 CI。
- **回滚与风险控制**：迁移类改动只做本地/dry-run/假客户端测试，生产执行需用户另行授权备份与变更窗口；测试/门禁新增先保持低维护成本，可按提交回退。

## 2. 切片拆分与验收

| 切片 | 范围 | 验收 | 依赖/风险 | 估算 |
|:---|:---|:---|:---|:---|
| **T4a 版本化迁移与备份/恢复/回滚演练**（首个安全切片，已完成本地实现/单测/dry-run） | 新增 `scripts/migrations/versions.mjs` 版本注册（复用现有 T1 SQL 为 `001-t1-better-auth`）、`scripts/migrations/migrate.mjs`（`status`/`up`/`down`/`baseline`，`--dry-run`，真实执行需 `--yes`；`afdian_schema_migrations` 记录、checksum 防漂移、advisory lock、逐迁移事务）、`scripts/migrations/backup-drill.mjs`（pg_dump/psql 命令封装：默认只允许 loopback，远端需 `--allow-remote --yes`，密码仅走环境变量并脱敏，源/目标库不得相同，drill 步骤 precheck（目标空库）→backup→restore→verify）；补自动化单测（假 pg 客户端覆盖 up/幂等/drift/unknown/down/baseline/失败回滚/锁、backup-drill 安全校验/脱敏/步骤）；更新 `package.json` 脚本与运维说明 | `DATABASE_URL=<连接串> pnpm db:migrate up --dry-run` 输出迁移计划（`down`/`baseline`/`status` 同理；真实执行需 `--yes`；连接串仅通过 `DATABASE_URL` 环境变量提供）；单测覆盖 dry-run/事务回滚/校验和/回滚/基线/备份命令安全；现有 `db:migrate:t1` 行为与 T1 单测不回归；未连接任何真实数据库；Review Gate + security-guardian 通过 | 风险：与现有手工/同步 schema 冲突（通过 baseline 与 dry-run 缓解）、误操作生产（默认 loopback/`--yes`/不自动执行）、pg_dump 缺失（清晰报错）；回滚：新脚本独立提交，可删除/回退，不改旧 T1 脚本 | 1.0–1.5 人日（首切片先完成 runner + 命令封装 + 单测；真实 DB 备份/恢复演练需用户提供窗口与环境） |
| **T4b 认证/订单 API 集成测试与关键 E2E**（已完成合成 fixture/mock 子集；真实 CI Postgres service/浏览器依赖待裁定） | 补齐登录/注册/登出/改密/订单创建/订单权限/Admin 权限/Webhook 等真实路由与数据库层集成测试；关键 E2E（认证、下单、后台治理）纳入可复现脚本；评估测试 DB 容器/CI 服务 | 恶意与正常路径覆盖并进 CI；无生产依赖；测试稳定可重复 | 需裁定 CI 是否加 Postgres service/浏览器成本；测试维护成本 | 1.5–2.5 人日 |
| **T4c axe/WCAG、移动/平板交互、完整 en×暗色视觉/对比度矩阵**（已完成本地自动化与 4 矩阵基线；CI 浏览器/axe 成本默认不启用，本地可复现） | 引入 axe/WCAG 自动化（需确认依赖/CI 资源）、移动/平板交互探针；补齐 en×暗色与完整 en 18 页矩阵、浅色渠道/accent 对比度治理与阈值 | 可复现日志/阈值；关键页面无障碍/响应式/暗色通过；对比度残余清零或登记 | 需裁定新依赖（如 @axe-core/playwright）与 CI 浏览器开销；视觉基线更新纪律 | 1.5–3.0 人日 |
| **T4d 性能预算与观测/审计日志基线**（已完成本地基线/文档/审计覆盖与脱敏；外部 APM/日志服务未引入，待后续裁定） | 定义关键页面/API 性能预算与采集方式（本地/CI 可复现）、观测指标与审计日志基线（admin 审计覆盖、日志脱敏） | 基线报告与阈值；审计关键操作可追踪；不泄露敏感信息 | 需裁定 APM/观测工具与是否引入外部付费服务；避免过度工程 | 1.0–2.0 人日 |

- **估算汇总**：T4 合计 5–10 人日（与原规划一致），逐切片独立评审与验收。
- **当前进度**：T4a、T4b、T4c、T4d 全部完成（T4 收口）：T4a 迁移/备份演练脚本与单测；T4b 认证/订单集成测试与关键 E2E；T4c axe-core 本地自动化（68 扫描 0 violations）、对比度 token 修复与 4 矩阵 72 张视觉基线；T4d 性能预算脚本（`pnpm test:perf`，public/JS/CSS/API/pages 全部通过）、管理员审计覆盖与脱敏、观测基线文档 `docs/operations-observability.md`。遵循用户 2026-12-24 “全部剩余非人工审查切片一次性推进”指示，按推荐默认新增 `axe-core@4.14.1`（MPL-2.0，devDependency 本地注入），不引入外部 APM/日志服务，不把浏览器/axe/性能脚本加入 CI；真实生产 DB 变更窗口/演练、真实发版、外部观测付费服务及用户 locale 字段仍为人工/待裁定项。

## 3. 待用户裁定项

1. **生产数据库备份/变更窗口**：是否安排 staging/生产的一次真实备份→迁移→回滚→恢复演练（需停机/维护窗口、备份保存位置与责任人）？在授权前不连接生产 DB、不执行真实迁移。
2. **CI 浏览器与 axe 资源开销（部分已决）**：按用户 2026-12-24 指示已采用本地推荐默认——新增 `axe-core@4.14.1`（MPL-2.0 devDependency）与本地 `test:a11y` 脚本，暂不把 Playwright/性能脚本加入 CI；后续是否将浏览器/性能门禁纳入 CI 或夜间任务待裁定。
3. **集成测试数据库**：是否在 CI 增加 Postgres service container 运行迁移/API 集成测试，或保持 fake/mock + 本地可选真实 DB？
4. **性能与观测工具**：性能预算采用 Lighthouse/自定义指标/仅构建体积与响应时间基线？是否需要外部 APM/日志服务（付费/隐私评估）或仅本地日志/审计基线？
5. **用户 locale 偏好字段**：是否将语言偏好持久化到用户表（需迁移）？当前仅 cookie/URL 前缀，T3 已收口默认不强制。
6. **其他**：是否需要 2FA/细粒度 RBAC/OAuth 多身份/用户删除（T1 遗留候选）在本阶段一并评估？`AGENTS.md` 如需同步 T4 状态需另行授权。

## 4. 首切片（T4a）安全约束

- CLI 默认 `--dry-run` 可查看计划；`up`/`down`/`baseline` 实际执行必须显式 `--yes`，并明确 `DATABASE_URL` 来源；不打印连接密码。
- 回滚/迁移每个步骤在事务中执行；advisory lock 防止并发迁移；已应用迁移 checksum 漂移或存在未知已应用记录时 fail-closed。
- 旧 `scripts/migrations/migrate-t1-better-auth.mjs` 与 `pnpm db:migrate:t1` 保留兼容；已执行过 T1 脚本的库使用 `baseline 001-t1-better-auth --yes` 登记，不重复执行 SQL。
- `backup-drill.mjs` 默认仅允许 loopback 数据库；远端/生产目标必须 `--allow-remote --yes` 且显式 `sslmode=require/verify-*`；源与目标数据库必须不同（loopback 别名 `localhost/127.0.0.1/::1` 归一化）；密码仅通过子进程最小环境 `PGPASSWORD` 传递（不继承父进程 PGPASSWORD/PGSSLMODE），日志/计划/错误输出脱敏；真实演练先检查目标库为空（`pg_class` 非系统对象计数，覆盖表/视图/物化视图/序列/外部表），输出目录必须为无组/其他权限的目录（`chmod 0700`，校验 `mode & 0o077 === 0`）且备份路径不存在（含悬空符号链接一律拒绝）；再 backup（创建后 `chmod 0600`、超时/最大输出限制、失败清理半成品；restore/verify 失败保留已完成备份供排查）→restore→verify；子进程最小环境禁用 `~/.pgpass`（`PGPASSFILE=/dev/null`）。

## 5. T4a 首切片完成记录（2026-12-24）

- 新增 `scripts/migrations/versions.mjs`（`001-t1-better-auth` 复用既有 T1 SQL 与 down SQL）、`scripts/migrations/migrate.mjs`（`status/up/down/baseline`、`--dry-run`、`--yes`、`afdian_schema_migrations`、checksum 漂移/未知迁移 fail-closed、advisory lock、逐迁移事务回滚、`baseline` 仅登记）、`scripts/migrations/backup-drill.mjs`（loopback 默认、远端需 `--allow-remote --yes`、密码环境变量/脱敏、源目标隔离、backup→restore→verify 步骤）。
- `package.json` 增加 `db:migrate`、`db:migrate:status`、`db:backup:drill`；保留 `db:migrate:t1` 兼容。
- 自动化测试：`tests/unit/migrations.spec.ts`（注册/校验和、前缀校验、dry-run、事务/幂等、失败回滚、drift/unknown、缺失迁移表状态、down 步数/目标、baseline、CLI 参数）与 `tests/unit/backup-drill.spec.ts`（URL/脱敏/loopback/命令构造/源目标隔离/--yes/执行顺序/失败与备份校验）。
- 验证命令与证据（连接串均通过环境变量，不进入 argv/history）：`DATABASE_URL=<本地示例> pnpm db:migrate up --dry-run`、`down --dry-run`、`baseline 001-t1-better-auth --dry-run`、`up`（无 `--yes` 应拒绝）、未知参数 `--database_url=...` 仅回显参数名不回显值、`DATABASE_URL=... BACKUP_DRILL_TARGET_URL=... pnpm db:backup:drill --dry-run --output=/tmp/example-backup.sql`（含远端未 `--allow-remote` 拒绝）；日志 `/tmp/opencode/t4-migrate-dry.log`、`t4-migrate-down-dry.log`、`t4-migrate-base-dry.log`、`t4-migrate-noyes.log`、`t4-unknown-arg.log`、`t4-drill-dry.log`、`t4-drill-remote.log`；单测 32 文件/177 例通过。
- 未执行：任何真实数据库连接、真实 pg_dump/psql 备份/恢复、生产/测试库迁移；真实演练需用户确认备份/变更窗口与目标库。


## 6. T4a Review 与安全评估记录（2026-12-24）

- 独立 Review Gate：Pass（无 blocker；warning：子进程环境继承 PGPASSWORD、verify 仅 SELECT 1）→ 已在后续修复提交处理（最小环境、precheck 空库检查、verify 仍验连通性并依赖 `ON_ERROR_STOP=1`；备份/恢复校验范围已在文档明确）。
- Security Guardian 评估：**Pass with findings**（当前 dry-run/单测范围无 blocker；真实 DB 演练前强制修复 W1–W5）→ 已处理：
  - W1 凭据：移除 `--database-url/--source/--target`，连接串仅用环境变量（`DATABASE_URL`/`BACKUP_DRILL_TARGET_URL`）；未知参数错误仅回显参数名并统一 `redactSecrets`。
  - W2 同库别名：loopback 主机归一化比较，拒绝 `localhost` vs `127.0.0.1` 等同库；真实演练增加目标空库 precheck。
  - W3 备份文件安全：拒绝覆盖已存在路径/符号链接；备份文件成功后 `chmod 0600` 并校验非空；`spawnSync` 设置超时/`SIGKILL`/maxBuffer；失败清理半成品文件。
  - W4 计划/环境：计划对象不返回真实 env/密码；子进程使用最小环境且显式清空 PGPASSWORD/PGSSLMODE，不继承父进程凭据。
  - W5 URL 注入面：拒绝 dbname 含 `:/=?&#`/控制字符/空白/conninfo 形态；sslmode 白名单，远端强制 `require/verify-ca/verify-full`。
- Security Guardian 二次复评残余（R1–R5）已修复（含最终复核补充）：悬空符号链接/TOCTOU（`lstat` 拒绝任意已有条目 + 输出目录无组/其他权限校验）、目标 precheck 覆盖关系对象（表/分区表/视图/物化视图/序列/外部表；大对象/函数/类型/仅空 schema 不计入，真实演练前需确认新建空库）、migrate CLI 错误统一脱敏并移除陈旧 `--database-url` 提示、禁用 `.pgpass` 隐式凭据、主机尾点归一化（含 `localhost.` 按 loopback 处理）、`redactSecrets` 支持空用户名/含 `@` 密码与 query password；残余极小 TOCTOU 窗口通过无组/其他权限目录 + 用户确认新建空库降低；真实演练前仍建议确认目标库为全新空库。
- 真实数据库演练准入条件：上述项已完成；仍需用户裁定备份/变更窗口与目标空库后另开任务执行真实演练。未执行任何真实数据库连接/备份/恢复。


## 7. T4b 集成测试与关键 E2E 记录（2026-12-24）

- 新增测试基础设施：`tests/helpers/memory-db.ts`（内存 TypeORM 仓储替身，仅实现认证/订单路由所需查询/保存/事务/关联 enrich，不连接真实数据库）。
- 新增集成测试（合成 fixture/假 better-auth/假 DB，无生产或外部凭据）：
  - `tests/integration/auth-security.spec.ts`：注册→重复注册防枚举→邮箱验证→登录成功/错误凭据一致 401→封禁账号 403+吊销会话；登录后改密缺当前密码/当前密码错误/弱密码校验/成功并验证旧密码失效新密码可登录；重置密码有效/失效 token/弱密码、旧登录态接口（无会话 401、有会话隐藏密码）；登出跨站拒绝与成功本地化；登录接口真实限流 11 次触发 429 `RATE_LIMITED`。
  - `tests/integration/order-lifecycle.spec.ts`：订单创建服务端方案派生忽略篡改、拒绝停用方案/非法渠道/非法 UUID/跨站与未登录且不落库；用户订单列表/详情隔离与管理员跨用户查看且用户字段脱敏；公共 API Key 校验与白名单字段隐藏 PII；管理员超时订单处理只过期旧待支付；Webhook token fail-closed/幂等入库/本地化通知；同步接口管理员权限与错误回退。
  - `tests/e2e/auth-order-flows.spec.ts`：关键 E2E 全链路（真实 `0-limit`/`1-same-origin`/`auth` 中间件 → 会话解析 → 路由）：未登录/封禁/跨站/非管理员拒绝与页面重定向；中间件限流 429；已登录下单→列表隔离→详情越权 404→管理员查看→公共 API 白名单；不打印 token/secret；内存 DB 为 TypeORM 非等价子集（事务回滚/select:false/唯一约束/gte|not 等不模拟，未支持 FindOperator 显式抛错），相关语义需真实 Postgres service 覆盖；测试显式禁用 `REDIS_URL` 使用内存限流 store。
- 验证：`pnpm run typecheck`、`pnpm run lint`（0 error 0 warning）、`pnpm run lint:css`、`pnpm test`（35 文件/190 例）、`pnpm build` 通过；无可见 UI 改动，无需真实浏览器/视觉重跑；未连接真实数据库/外部服务；原 `db:migrate:t1` 与既有测试保持通过。
- 未做/待裁定：真实 Postgres service container（CI 资源裁定）、Playwright/浏览器版 E2E 纳入 CI（浏览器安装成本裁定）；axe/WCAG 与性能本地脚本已分别由 T4c/T4d 补齐（未加入 CI）。


## 8. T4c 无障碍/响应式/视觉矩阵完成记录（2026-12-24）

- 新增 `scripts/testing/a11y-audit.mjs` 与 `package.json` 脚本 `test:a11y`（需先 `pnpm build`，本地运行）：Playwright Chromium + 本地注入 `axe-core@4.14.1`（最小 devDependency，MPL-2.0，仅本地工具链）；对 light/dark × zh/en × 17 条关键路由执行 68 次 axe（wcag2a/2aa/21a/21aa/22aa）扫描，并输出 token 对比度矩阵、移动 390×844（light/zh）与平板 768×1024（dark/en）登录校验/导航抽屉/订单弹窗/无溢出/无 pageerror/console error 验证。
- 修复可达性缺陷：语言切换器当前项改用主色前景色（消除 3.78/2.33 对比失败）；欢迎用户名改用 `--caomei-color-primary-text`；成功/警告实心 token 调深为 `#2e7d32`/`#b45309`（白字 ≥4.5:1）；浅色渠道品牌色统一到与暗色一致的 AA 对比值；登录/注册/重置密码的密码显隐按钮点击目标 16px→24px（WCAG 2.2 target-size）；为认证/公共/回调页补齐 `usePageSeo` 与默认标题。
- 证据：`artifacts/ui-audit/t4c-a11y-responsive-audit.md/.json` 与 `screenshots/t4c-mobile-checkout-zh.png`、`t4c-tablet-orders-en-dark.png`；axe violations=0、contrastFailures=0、pageErrors=0、最小对比 4.60；`tests/unit/contrast.spec.ts` 在 CI 校验渠道/实心色 token 与 CSS 契约。
- 视觉矩阵：新增 12 张 en 浅色（补齐 18 页）与 18 张 en 暗色基线，并对 36 张 zh 浅/暗 + 6 张既有 en 浅色基线做对比度/点击目标/标题变更归因更新；共 18×4=72 张基线，zh/en × light/dark 连续两次各 18/18 PASS、diffPixels=0（日志 `/tmp/opencode/t4c-vis-*-pass1/2.log`）；阈值未放宽；`tests/visual/README.md` 已记录。
- 决策/残余：按用户指示采用推荐默认（本地 axe 自动化、4 矩阵基线、对比度修复、axe-core 最小 devDependency），未把浏览器/axe 加入 CI（CI 成本待后续需要时再裁定）；T4d（性能预算与观测/审计基线）已在 §9 完成；真实 DB 演练、人类审校/真实生产窗口/真实发版仍不在自动化范围。


## 9. T4d 性能预算与观测/审计日志基线完成记录（2026-12-24）

- 性能基线：新增 `scripts/testing/perf-budget.mjs` 与 `package.json` `test:perf`（需先 `pnpm build`，本地 Chromium，不加入 CI）；预算与实测：public 983,055 B ≤ 4 MiB、最大 JS 480,525 B ≤ 600 KiB、最大 CSS 50,185 B ≤ 80 KiB、公开 API p95 3.1–15.7 ms ≤ 250 ms、`/login` load 690 ms / `/about` 265 ms ≤ 3500 ms；输出 `artifacts/ui-audit/t4d-perf-budget.json` 与 `t4d-baseline-audit.md`（日志 `/tmp/opencode/t4d-perf4.log`）。
- 观测/审计基线：新增 `docs/operations-observability.md`（性能预算表与复现、`/api/health`/限流/迁移状态观测、审计覆盖清单、日志脱敏与运维约定、外部 APM/保留周期残余）；`server/utils/audit.ts` 新增递归 `sanitizeAuditMetadata`（敏感键 redacted、字符串 512/数组 50/深度 4 截断）与 action/UA 截断；管理员方案 create/update/delete、超时订单、验证码清理、爱发电同步补充 `recordAuditLog`（角色/封禁原有审计保留）。
- 测试：新增 `tests/unit/audit-log.spec.ts` 并更新 admin-api-i18n/order-lifecycle/boundary-api-i18n/order-api-i18n 断言；`pnpm test` 37 文件/194 例通过；lint/typecheck/build 通过。
- 决策：按用户“全部剩余非人工审查切片一次性推进”采用默认——本地性能预算/axe 脚本、审计写入 + 脱敏、文档基线，不引入外部付费服务/APM，不将浏览器脚本纳入 CI。T4 至此全部切片完成；剩余人工/生产项：真实 DB 备份→迁移→回滚→恢复演练窗口与目标空库、真实发版、外部 APM/日志/告警/保留周期策略、用户 locale 偏好字段迁移、2FA/RBAC/OAuth 多身份等 T1 遗留候选。
