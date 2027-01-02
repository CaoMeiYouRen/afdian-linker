# afdian-linker 下一阶段实施方案 — 组合 A（N2 工程门禁与依赖治理 + N4 国际化与体验收口）

> 日期：2026-12-26
> 状态：**已立项（用户 2026-12-26 通过收件箱决策卡 `dec_f0987720` 选择组合 A：N2+N4；按切片推进）**
> 基线：`master` HEAD `0ff9a51`（父 `6b2e084`，再前 `079f34f`；本地 `origin/master` 为 `7c02296`，ahead 3，工作区干净；本阶段不自动 push/发布/触发 release/打 tag）
> 前置：阶段 0/S1–S6、T1–T4、2026-12-25 UI 补丁、2026-12-26 周回归/UI/安全审计均已完成；规划评估见 [2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md)。
> 范围边界：**仅推进组合 A（N2 + N4）**；N1 账号治理（2FA/RBAC/OAuth 多身份/用户删除）与 N3 生产运维/外部观测（外部 APM/日志/告警、真实 DB 备份恢复演练）**未纳入/未授权**。涉及付费外部服务、CI 成本/账户设置、DB 破坏性变更、真实凭据/生产数据、人工审校确认、外部 PR 合并/关闭等需用户裁定的项目跳过并登记，不阻塞其他条目。不改 `AGENTS.md`、不改下游仓库、不自动发布/打 tag/触发 release、不自动 push。

## 1. 现状与依据

- 质量基线：`pnpm test` 38 文件/198 例（2026-12-26 安全头修复后）；`pnpm run typecheck`、ESLint/Stylelint（无 `--fix`）、`pnpm build`、lint-md 通过；CI `Test` / `Publish Docker Image` 在 `7c02296` success。
- UI/安全基线：72 张 zh/en × light/dark 视觉基线四矩阵各 19/19 PASS；68 次 axe 扫描 0 violations；对比度 4.60–21；真实浏览器探针 88 项通过；性能预算通过（首次 `/login` TTFB 单次抖动已登记 UI-W02）；安全审计 Pass（基础安全响应头已由 `6b2e084` 加固；Code Scanning 404 与 Dockerfile latest 等已登记 deferred）。
- 规划依据：[2026-12-26-next-stage-planning.md](./drafts/2026-12-26-next-stage-planning.md) §3–§6；审计依据：[weekly-2026-12-26-ui-audit.md](../../artifacts/ui-audit/weekly-2026-12-26-ui-audit.md)、[2026-12-26-security-audit.md](../../artifacts/security-audit/2026-12-26-security-audit.md)。

## 2. 切片与可证伪验收

| 切片 | 范围 | 可证伪验收 | 依赖/前置 | 风险与放弃条件 | 状态 |
|:---|:---|:---|:---|:---|:---|
| **N2-1 CI 工程门禁加固** | `.github/workflows/test.yml`：补充最小权限 `permissions: contents: read`；将 `actions/checkout` / `pnpm/action-setup` / `actions/setup-node` 从版本 tag 钉定为与 `release.yml` 一致的具体 commit SHA（保留版本注释）；不新增/触发 `workflow_dispatch`、不触发 release | YAML 可解析且 workflow 结构有效；三个 Action SHA 与 `docker.yml`/`release.yml` 已钉定版本一致；本地质量门（lint/stylelint/typecheck/test/build/lint-md）通过；独立 Review Gate Pass；不引入新成本/凭据 | 无外部依赖；仅本地配置修改与静态验证（不 push 故不触发 CI/workflow） | 风险：SHA 版本与注释不一致会降低可维护性；**放弃条件**：若无法验证 SHA 对应版本或误改触发条件则回退至 tag 并登记 | **已完成（2026-12-26）** |
| **N2-2 CI Postgres service 集成测试** | 在 CI Test job 增加固定 digest Postgres service，隔离 schema 创建最小 T1 前遗留基线后执行真实迁移/约束/幂等/回滚集成测试（当前迁移链 001 假设既有 `afdian_user`，不越界改 schema），保留本地 fake/mock 快测；PR 并发取消旧运行控制成本 | 本地 Docker Postgres 真实测试 4/4 通过；本地 `pnpm test` 198 passed +4 skipped；YAML/质量门通过；新 CI run 日志待用户授权 push 后确认（Postgres service/迁移/集成测试通过且总时长 ≤10 分钟）；本地复现命令已写入测试与成本记录 | **2026-12-29 获授权实现；2026-12-30 推送后真实 CI run（52760801084）成功** | 风险：CI 时长/稳定性/成本、GitHub runner service 差异；**放弃条件**：真实 CI 超 10 分钟/不稳定且无法优化则保留本地脚本并登记 | **已完成（2026-12-29 实现；2026-12-30 推送后 Test run success，Postgres 迁移集成测试通过，总时长约 98 秒）** |
| **N2-3 浏览器/性能/axe/视觉门禁接入** | 新增 `browser-audit.yml`：仅每周一 02:00 Asia/Shanghai（`cron 0 18 * * 0`）+ 手动 `workflow_dispatch`（未触发），不随 push/PR；concurrency 取消、timeout 30、actions/cache 缓存 Playwright、pnpm 缓存、artifact 14 天；依次 build/test:a11y/test:perf/4 矩阵视觉并上传证据 | 本地脚本既有 4 矩阵 19/19、a11y 68 扫描通过（历史证据）；YAML/Action SHA 静态校验通过；受控 workflow 真实运行成功、证据上传与连续 3 次稳定待用户授权 push 后确认；≤30 分钟/次、≤1 次/周 | **2026-12-29 获授权实现；workflow 仅定时/手动，未随 push 触发** | 风险：浏览器/字体安装成本、首次下载/视觉字体差异/性能抖动；**放弃条件**：成本或稳定性不达阈值（>15 分钟典型或连续 2 次失败）则降级本地脚本并登记 | **已实现（2026-12-29）；首个定时 run 待周一 02:00 CST 窗口验证** |
| **N2-4 依赖/Docker/Actions 后续治理** | Sentry 11/TypeORM 1.1.4 大版本兼容评估与分步升级；陈旧 PR #417/#353 处理；Docker 基础镜像 digest/非 root/HEALTHCHECK；其余 Actions 钉定复核 | Docker 基础镜像版本标签/非 root/HEALTHCHECK 已实现并本地冒烟（`1e44ea1`），推送后 CI Test/Publish Docker Image 多架构（amd64/arm64）success；Actions 44 处全部 SHA 钉定；**2027-01-01 按用户 2026-12-31 裁定处置全部 4 个 open PR**（#417/#353 已过时冲突关闭；#571 Sentry 11/#544 TypeORM 1.1.4 TypeCheck 失败关闭并记录证据），当前 open PR 0；registry digest 固定与大版本迁移仍留后续授权 | 大版本升级需单独授权与迁移/回滚切片；PR 处置已获 2026-12-31 用户授权执行（未 force/未绕门禁）；digest 需 Docker Hub 可达 | 风险：大版本破坏运行/类型、Docker digest 拉取失败；**放弃条件**：上游不兼容/无 registry/用户未授权则保留现状并登记 | **部分完成（2026-12-30 Docker/Actions/评估；2026-12-30 推送 CI 多架构 success；2027-01-01 open PR 全部处置关闭；残余 digest 固定与大版本升级待后续授权）** |
| **N4-1 en-US 人工审校落地** | 按 `docs/i18n-translation-review.md` 逐项确认术语/语法/长度并同步 JSON 与服务端镜像；en 视觉子集验证 | 用户 2026-12-31 要求完成 en-US 审校检查；2027-01-01 已对照 zh-CN 535 key 与术语表逐项检查并修复 12 项明确问题，JSON/服务端镜像/受影响测试同步，en 视觉基线归因更新且连续两次 PASS；人工签署未完成（如实标注，未伪造） | 用户 2026-12-31 授权执行审校检查；人工签署仍需人工审校者 | 风险：人工签署延迟/译文变动导致基线更新；**放弃条件**：无人工审校资源则保持草稿与默认 zh-CN | **审校检查完成（2027-01-01）；人工签署未完成（如实标注）** |
| **N4-2 用户 locale 偏好字段（设计/契约）** | 起草 locale 偏好持久化设计契约（字段、API/SSR 读取、cookie 回退、迁移与回滚、接口边界）；**不实施 schema/迁移/DB 变更** | 设计文档明确字段/接口/迁移 dry-run 与回滚/兼容策略；若用户未确认则不进入实现 | 需用户确认是否接受 schema 迁移与迁移窗口；本轮只做设计/契约（如推进） | 风险：迁移影响登录/SSR 语言回退；**放弃条件**：用户不接受迁移则继续 cookie/URL 前缀 | **设计/契约已完成（2026-12-26）；实施待用户确认** |
| **N4-3 caomei-ui 上游缺口复测** | 对当前安装 `caomei-ui@1.9.0` 及本仓页面用法复测既有缺口（Switch loading、Textarea counter、ProgressSpinner 任意 size、Dialog busy、Toast 去重、reduced-motion/DataTable 等），只读记录仍存/已修复/不适用与建议，不改下游仓库、不引入 fork/桥接 | 复测报告逐项有当前版本证据（文件/组件源码/属性检查）与结论；不改运行代码；必要时仅更新候选/文档；独立 Review Gate Pass | 只读本仓与 `node_modules/caomei-ui@1.9.0`；不依赖外部网络/凭据 | 风险：上游版本/文档与安装包不一致，结论需注明版本；**放弃条件**：无法确认上游发布状态则标注待核，不修改本仓实现 | **已完成（2026-12-26）** |
| **N4-4 小型 UI 收口（由 N4-3/审校决定）** | 仅对 N4-3 或 en 审校确认的低风险缺陷做最小修复；UI 改动必须真实浏览器验证并留存证据，不批量更新基线 | 真实浏览器/a11y/视觉归因证据齐全；质量门与 Review Gate Pass | 依赖 N4-3/N4-1 结论；无明确缺陷则不扩大范围 | 风险：无依据扩范围/基线漂移；**放弃条件**：无确认缺陷或预算不足则不实施 | **按需（不默认启动）** |

### 2.1 已执行记录 — N2-4 部分推进：Docker 加固与依赖/PR 评估（2026-12-30）

- 详情/证据见 [2026-12-30-n2-4-dependency-docker-assessment.md](./2026-12-30-n2-4-dependency-docker-assessment.md)。
- Docker 提交 `1e44ea1 build(docker): 固定基础镜像版本并增加非 root 与健康检查`：Dockerfile 基础镜像由 `:latest` 改为 `26.15.1-alpine3.23` 固定标签（与 caomei-auth 对齐，支持 build-arg）；移除冗余 npm install pnpm；runtime 非 root `USER 1000:1000`、`/app/.output` chown 1000、HEALTHCHECK 调 `/api/health`（PORT 环境变量）。
- 本地验证：Docker Hub 本机不可达，用缓存等价基础镜像 `26.15.0-alpine3.23` + `minimize:verify` 通过 build-arg `docker build` 成功；容器 uid=1000、`/api/health` 200、Docker healthcheck 4 秒内 healthy；临时容器已清理。残余：默认 26.15.1 标签/digest/amd64+arm64 CI 构建待 registry 可达与推送后验证；runtime 最小镜像无 UID 1000 passwd 条目、`/app/logs` 卷权限需部署留意（当前应用不写日志文件）。
- Actions 复核：4 个 workflow 共 44 处 `uses:` 全部 40 位 SHA 钉定，无 drift。依赖/PR 只读评估：#545 Sentry 11.28.0 与 #544 TypeORM 1.1.4 均 OPEN/MERGEABLE/UNSTABLE 且 Test fail（不合并/不升级，待用户授权后单独兼容切片）；#417/#353 仍 CONFLICTING（需授权处理）；本轮不改依赖/PR。
- N4 阻塞：N4-1 人工审校无人工资源（不 AI 自审）；N4-2 实施待用户确认 schema/迁移窗口；N4-4 无确认 UI 缺陷不启动。Review Gate Pass（full，含安全视角；本地 smoke 与残余已记录）。

### 2.2 已执行记录 — N2-2 / N2-3 CI 成本方案（2026-12-29 用户授权）

- 详情/成本依据/本地证据见 [2026-12-29-n2-2-n2-3-ci-cost-plan.md](./2026-12-29-n2-2-n2-3-ci-cost-plan.md)。
- N2-2：`.github/workflows/test.yml` 新增 PR-only `concurrency` 取消与 `postgres:16-alpine@sha256:0cefaabd...`（16.15）service + health-cmd、测试占位凭据、迁移集成测试步骤；新增 `tests/integration/postgres-migrations.spec.ts`（`TEST_POSTGRES_URL` 时运行，独立 schema 最小 T1 前基线→真实迁移/约束/幂等/回滚，本地 Docker Postgres 4/4 通过 594ms；无 env 本地 `pnpm test` 198 passed +4 skipped）。
- N2-3：新增 `.github/workflows/browser-audit.yml`（每周一 02:00 CST 定时 + 手动 dispatch 未触发；不随 push/PR；`timeout-minutes: 30`、concurrency、Playwright browser cache v6.1.0、pnpm 缓存、artifact 14 天；运行 a11y/perf/4 矩阵视觉并上传证据）。
- 成本：Test workflow 复用同 job，预计 +10–15 秒/次，PR 并发取消可抵消；Browser Audit 0→最多 1 次/周（月约 30–50 分钟估算），无外部付费服务/新依赖；未改无关 CI/安全降级/发布触发。真实 GitHub run 待用户另行授权 push 验证。

### 2.3 已执行记录 — caomei-ui 1.9.1 升级适配（2026-12-26，用户派发升级）

- 升级提交 `174655e`：`package.json` `caomei-ui ^1.9.0→^1.9.1`、`pnpm-lock.yaml` `1.9.1`（上游必需 `@tanstack/vue-table`/`table-core` 9.3.4）、`pnpm-workspace.yaml` 自动加入 `minimumReleaseAgeExclude: [caomei-ui@1.9.1]`；`pnpm i --frozen-lockfile` 通过，无无关依赖升级、无源码/基线/CI 改动。
- 1.9.1 变更与本仓 workaround 核对：DataTable 非受控分页回写修复、Button reduced-motion 加载指示；N2/N3/N4/N9/N10/N11 按 Phase 68 M2-1 仍留上游 Backlog，本仓现有 workaround（Switch disabled+spinner、Textarea 手动计数、7 处 ProgressSpinner CSS 变量、Select 全宽业务覆盖）保留；N7/N13 对应修复已更新至 N4-3 复测报告 §3。
- 验证：ESLint/Stylelint（无 `--fix`）、typecheck、Vitest 38 文件/198 例、build、frozen install 通过；四矩阵视觉各 19/19 PASS（72 基线未改）、a11y 68 扫描 0 violations；性能脚本受宿主高负载影响 TTFB 抖动记录为残余并待空闲复测（未改阈值）。详情见 [升级记录](./2026-12-26-caomei-ui-1.9.1-upgrade.md)；Review Gate Pass。

### 2.4 已执行记录 — N4-2 用户 locale 偏好字段设计/契约（2026-12-26）

- 设计文档：[2026-12-26-user-locale-preference-design.md](./2026-12-26-user-locale-preference-design.md)：字段 `afdian_user.locale varchar(10) NULL`（不预填/不回填）、独立迁移与回滚/备份演练要求、`POST /api/user/locale`（白名单校验/仅当前用户/requireAuth/同源）、读取与 URL/cookie 回退优先级、可证伪验收、风险与放弃条件、2–4 人日估算。
- **未实施 schema/迁移/DB/运行代码变更**；需用户确认是否接受新字段与迁移窗口后才能另立实施切片；若用户不接受则保持 cookie/URL 前缀现状。Review Gate Pass（2026-12-26）。

### 2.5 已执行记录 — N4-3 caomei-ui 上游缺口只读复测（2026-12-26）

- 复测报告：[caomei-ui-gap-recheck-2026-12-26.md](../../artifacts/ui-audit/caomei-ui-gap-recheck-2026-12-26.md)，基于安装包 `caomei-ui@1.9.0` 与当前页面用法，逐项记录 N2/N3/N4/N10/N11/N13/N7 的现状证据与结论（N2/N3/N4/N10/N11 仍待上游；N13 部分覆盖/具体上游修复待核；N7 待核；本仓保留现有 workaround/CSS 变量，不新增桥接）。
- 未修改运行代码/视觉基线/下游仓库；Review Gate Pass（2026-12-26）。

### 2.6 已执行记录 — N2-1 CI 工程门禁加固（2026-12-26）

- `.github/workflows/test.yml` 增加顶层 `permissions: contents: read`，checkout 设置 `persist-credentials: false`；三个 `uses` 与 `release.yml`/`docker.yml` 保持一致 SHA 注释：`actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`、`pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1`、`actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0`；触发条件未改。
- 验收：YAML 解析通过；三组 Action SHA 与 `release.yml`/`docker.yml` 完全一致；本地质量门（ESLint/Stylelint/typecheck/Vitest/build/lint-md）通过；独立 Review Gate Pass（2026-12-26，含 persist-credentials 复核）。

### 2.7 已执行记录 — open PR 处置与 N4-1 en-US 审校检查（2027-01-01，用户 2026-12-31 裁定）

- PR 处置（仅本仓 Dependabot PR，未合并、未 force、未绕门禁）：#417 `@nuxt/eslint` 1.16→1.17.0 与 #353 `typescript` 5.9.3→6.0.3 已过时（master `cf60488` 已分别包含 `^1.17.0`/`^6.0.3`）且 CONFLICTING/DIRTY，关闭并说明；#571 `@sentry/nuxt` 10.73→11.29.0 在 Test typecheck 失败（`sourceMapsUploadOptions`/`sendDefaultPii` 在 Sentry 11 不存在，run 53048765042），大版本破坏性 API 变更，关闭并记录待单独迁移；#544 `typeorm` 0.3.31→1.1.4 在 Test typecheck 失败（`FindOptionsRelations` 不接受 `string[]`，4 处，run 53047550936），关闭并记录待单独迁移。当前 open PR 0；证据见 [N2-4 评估记录 §7](./2026-12-30-n2-4-dependency-docker-assessment.md)。
- N4-1 en-US 审校检查：详见 [i18n 英文审校清单执行记录](../i18n-translation-review.md)。535 key 与 zh-CN 一一对应、占位符一致、无 CJK 残留；修复 12 项明确问题（术语统一 `sign-in`/`sign-in page`、`common.remark`=Remark、`pageInvalid` 语法、`syncDone`/`cleanupDesc` 语义、`verifyFallback` 补全、`checkout.note4` 自然度、`canceled` 拼写等），同步服务端镜像与 3 个单测断言；en 关于页 4 张基线因 `about.feature5` 单行文案变化归因更新，连续两次 light/dark 3/3 PASS；人工签署未完成已如实标注。
- 未改 zh-CN 源/功能/依赖/CI；质量门与 Review Gate 见任务回执；推送按用户授权在 git log 审计后执行（未手动触发 release/tag/workflow_dispatch）。

### 2.8 已执行记录 — caomei-ui 1.9.2 升级适配（2027-01-02，用户派发升级）

- 详情/证据见 [2027-01-02-caomei-ui-1.9.2-upgrade.md](./2027-01-02-caomei-ui-1.9.2-upgrade.md)。
- 依赖升级提交 `0ddc18e build(deps): 升级 caomei-ui 至 1.9.2`：`package.json` `caomei-ui ^1.9.1→^1.9.2`、`pnpm-lock.yaml` `1.9.2`（上游必需 `@tanstack/vue-table`/`table-core` 9.3.8、`reka-ui` 2.13.1）、`pnpm-workspace.yaml` 追加 `minimumReleaseAgeExclude: caomei-ui@1.9.2`；无源码/基线/CI 改动。
- 变更核对：1.9.2 修复 FormItem 标签点击跳过隐藏控件并聚焦可见控件、SelectButton/Slider 窄屏边界；本仓无 SelectButton/Slider 用法，FormItem+Select 用法受益且无需源码适配；既有 workaround（Switch/Textarea/ProgressSpinner/Select 全宽）保留。
- 验证：frozen install、ESLint/Stylelint、typecheck、Vitest 38 文件/198 例、build 通过；四矩阵视觉各 18 captures + theme tokens（19 项）PASS（72 基线 0 diff）；a11y 68 扫描 0 violations；构建体积 981,960 / 475,600 / 52,446 B 低于预算且较 1.9.1 无回归；性能脚本体积/API 通过，`/login` TTFB 在宿主高负载下抖动登记残余（未改阈值）；Review Gate Pass。

## 3. 推进顺序与门禁

1. **N2-1 CI 工程门禁加固**（首个可落地切片，无外部依赖）：只改 `test.yml` 权限与 Action SHA 钉定；静态校验 YAML/SHA 一致性；运行质量门；独立 Review Gate Pass；本地中文 Conventional Commit。
2. **N4-3 caomei-ui 上游缺口复测**（只读、无外部依赖）：输出逐项复测结论；如发现需本仓最小修复的确认缺陷，按 N4-4 走真实浏览器验证与 Review Gate；否则仅文档登记。
3. N4-2 只做设计/契约（不触碰 DB/迁移），等待用户确认；**N4-1 于 2027-01-01 按用户 2026-12-31 要求完成 en-US 审校检查（人工签署未完成如实标注）**；**N2-2/N2-3 已于 2026-12-29 获授权实现，2026-12-30 推送后真实 CI run 成功**；**N2-4 于 2027-01-01 按授权关闭全部 4 个 open Dependabot PR**，残余 digest 固定与大版本升级待后续授权。
4. N1/N3 未纳入本阶段；如后续用户另行立项再启动，不发散到本阶段。

质量门：ESLint、Stylelint、typecheck、Vitest、build、文档 lint-md；涉及 UI 时执行真实浏览器/axe/视觉证据；每切片独立 Review Gate Pass；本地中文 Conventional Commit（每批 ≤10 文件/≤800 行，无 `!`/`BREAKING CHANGE`/`Breaking-Review`）；不 push/发布/触发 release/打 tag；不改 `AGENTS.md`。

## 4. 风险与回滚

- N2-1 仅改 CI 配置：回滚为单文件 revert；不改运行时/发布触发条件。若 SHA 版本与现有 workflow 不一致，回退到原 tag 并登记待核。
- N2-2/N2-3 于 2026-12-29 获授权后按成本方案实现（concurrency/缓存/每周定时/超时/丢弃条件）；真实 CI run 待用户授权 push 后观察，超成本或稳定性阈值则按放弃条件降级本地脚本并登记；Docker/大版本依赖（N2-4）仍需单独授权与回滚路径。
- N4 文档与只读复测不改运行时；若 N4-4 需 UI 改动，按 UI 规范真实浏览器验证并保留 before/after；不确定项登记 deferred/待核，不伪造审校结论。2027-01-01 N4-1 审校检查已修复 en-US 文案并归因更新 4 张 en 基线；人工签署仍待人工。
- 本阶段不处理 `AGENTS.md` 审计策略声明（待用户授权，见 SEC-W02）。

## 5. 相关链接

- [下一阶段规划评估草案（2026-12-26）](./drafts/2026-12-26-next-stage-planning.md)
- [用户 locale 偏好字段设计/契约（N4-2）](./2026-12-26-user-locale-preference-design.md)
- [caomei-ui 1.9.1 升级适配记录](./2026-12-26-caomei-ui-1.9.1-upgrade.md)
- [caomei-ui 1.9.2 升级适配记录](./2027-01-02-caomei-ui-1.9.2-upgrade.md)
- [N2-2 / N2-3 CI 成本方案与实施记录](./2026-12-29-n2-2-n2-3-ci-cost-plan.md)
- [N2-4 Docker 加固与依赖/PR 评估（2026-12-30）](./2026-12-30-n2-4-dependency-docker-assessment.md)
- [当前待办](./todo.md)
- [候选池](./backlog.md)
- [2026-12-26 UI 审计报告](../../artifacts/ui-audit/weekly-2026-12-26-ui-audit.md)
- [2026-12-26 安全审计报告](../../artifacts/security-audit/2026-12-26-security-audit.md)
- [T4 实施方案](./2026-12-24-t4-testing-a11y-baseline-plan.md)
