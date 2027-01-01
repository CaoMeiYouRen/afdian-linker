# N2-4 部分推进：Docker 加固与依赖/PR 兼容评估（2026-12-30）

> 授权/范围：用户 2026-12-30 指示继续推进当前阶段 N2+N4（组合 A），仅做当前阶段可执行项；N1/N3 未授权、不启动；不 push/不发布/不触发 release/tag/workflow_dispatch、不重启。
> 基线：`master` HEAD `b0b2612`（先从 `11848a1` fast-forward 同步 `origin/master` 的依赖更新；`git status` 干净）；本轮 Docker 提交 `1e44ea1 build(docker): 固定基础镜像版本并增加非 root 与健康检查`（本地，未 push）。
> 本记录覆盖 N2-4 的可执行部分（Docker 加固、Actions 钉定复核、依赖大版本/陈旧 PR 只读评估）以及 N4 剩余项阻塞说明；2026-12-30 当时未越界改 N2-4 大版本依赖或外部 PR。
> **2027-01-01 后续**：用户 2026-12-31 裁定处理 open PR 并完成英文审校检查后收尾；PR 最终处置见 §7，N4-1 审校检查结果见 [i18n 英文审校清单](../i18n-translation-review.md)。

## 1. Docker 加固（已实施并本地冒烟）

改动（`Dockerfile`，提交 `1e44ea1`）：

- 基础镜像去 `:latest`：`ARG NODE_IMAGE=caomeiyouren/alpine-nodejs:26.15.1-alpine3.23`、`ARG RUNTIME_IMAGE=caomeiyouren/alpine-nodejs-minimize:26.15.1-alpine3.23`（与同组织 caomei-auth 固定版本对齐），可用 build-arg 覆盖；Docker Hub 可达后再补不可变 digest。
- 构建阶段移除冗余 `npm install -g pnpm@11`：固定基础镜像已内置 pnpm 11（本地等价镜像实测 `pnpm 11.29.1`），保留 frozen install/build 流程。
- 生产阶段 `COPY --from=docker-minifier --chown=1000:1000 /app /app`、`USER 1000:1000` 非 root 运行；`HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD wget -q -T 3 -O /dev/null http://127.0.0.1:${PORT:-3000}/api/health || exit 1`（`/api/health` 默认不依赖 DB；runtime 最小镜像实测含 busybox wget）。

本地验证证据（`/tmp/opencode/n2-4-docker-build.log` 与运行冒烟）：

- 本机 Docker Hub `manifest/pull` 超时（无法拉取默认 26.15.1 标签），使用本机已缓存等价基础镜像 `caomeiyouren/alpine-nodejs:26.15.0-alpine3.23` + `caomeiyouren/alpine-nodejs-minimize:verify` 通过 `--build-arg` 完成 `docker build`（exit 0），产出 `afdian-linker:n24-local-smoke`。
- 容器冒烟：`id` 为 `uid=1000 gid=1000`；`/app/.output` 属主 `1000:1000`；`curl http://127.0.0.1:3300/api/health` 返回 200；Docker Healthcheck 4 秒内 `healthy`（ExitCode 0，`wget` 可执行）；临时容器已移除。冒烟输出记录在任务回执与本地执行日志（未入库，不伪造 CI 结果）。
- 残余（需 registry/CI 验证，未伪造）：默认 `26.15.1-alpine3.23` 两个标签的远端存在性、amd64/arm64 多架构构建、不可变 digest 固定需在 Docker Hub 可达/推送后 CI 验证；runtime 最小镜像无 UID 1000 的 `/etc/passwd` 条目（当前应用与健康检查不调用 `os.userInfo()`，已知限制；基础镜像升级清单需复核 `wget`/`sh`/pnpm）；`docker-compose.yml` 的 `./logs:/app/logs` 宿主机目录通常为 root 属主，当前代码未写 `/app/logs`，部署如启用写入需调整挂载权限；`/app` 目录本身 root 属主，仅 `.output` 属 1000，应用只读运行无问题。
- 未改 `docker.yml`/`release.yml`/compose/数据卷/业务逻辑；未执行 push/触发 Docker workflow。

## 2. Actions 完整 SHA 钉定复核（只读）

- 扫描 `.github/workflows/*.yml` 全部 `uses:`：共 **44** 处，全部为 40 位 commit SHA（0 处 tag/branch 未钉定）；覆盖 `test.yml`、`docker.yml`、`release.yml`、`browser-audit.yml`；无需改动。
- 复核动作版本注释与上轮 Review 一致（checkout v7.0.1、pnpm/action-setup v6.1.1、setup-node v7.2.0、cache v6.1.0、upload-artifact v7.0.2 等）；未新增 action。

## 3. 依赖大版本与陈旧 PR 只读评估（2026-12-30 快照；最终处置见 §7）

| 项 | 当前状态（2026-12-30 只读） | 评估/处理 |
|:---|:---|:---|
| Open PR #545 `@sentry/nuxt` 10.73.0→11.28.0 | OPEN / MERGEABLE / UNSTABLE；Test 检查 fail（run `51347902307` job `158635641619`）；上游 11.x 有 Important Changes | **不合并/不升级**；需用户授权后单独做兼容评估、适配测试与产物冒烟，保留回滚；按大版本先 beta/草稿跟踪 |
| Open PR #544 `typeorm` 0.3.31→1.1.4 | OPEN / MERGEABLE / UNSTABLE；Test 检查 fail（run `51347850905` job `158635460261`）；数据层大版本变更 | **不合并/不升级**；需用户授权后单独评估迁移/实体/查询兼容、迁移演练与回滚；不混入本阶段其他切片 |
| 陈旧 PR #417 `@nuxt/eslint` 1.16→1.17.0、#353 `typescript` 5.9.3→6.0.3 | OPEN / CONFLICTING（DIRTY）；当前主分支已包含对应版本（`@nuxt/eslint ^1.17.0`、`typescript ^6.0.3`） | 外部 PR 默认只读；关闭/合并需用户授权，本轮未操作 |
| 当前版本基线 | `@sentry/nuxt ^10.73.0`、`typeorm ^0.3.31`、`nuxt ^4.7.1`、`vue ^3.5.48`、`typescript ^6.0.3`、`caomei-ui ^1.9.1`；2026-12-26 安全审计记录 `pnpm audit` full/prod 0 漏洞（[安全审计记录](../../artifacts/security-audit/2026-12-26-security-audit.md)） | 无本仓依赖升级/配置文件改动（除已完成的 Dockerfile） |

## 4. N4 剩余项阻塞与边界

- **N4-1 en-US 人工审校**：2026-12-30 时为阻塞；**2027-01-01 已按用户 2026-12-31 要求完成审校检查与最小修复**（详见 [i18n 英文审校清单](../i18n-translation-review.md)）；人工签署仍未完成，未伪造。
- **N4-2 用户 locale 字段实施**：设计/契约已备（`2026-12-26-user-locale-preference-design.md`），实施涉及 schema 迁移与窗口，需用户明确确认后才能另立切片；本轮未改 DB/迁移/运行代码。
- **N4-4 小型 UI 收口**：N4-3 复测未确认本仓应修缺陷、N4-1 审校检查已完成（2027-01-01；人工签署未完成）且无确认 UI 缺陷，按计划不启动。
- **N2-4 未完成部分**：陈旧 PR 已于 2027-01-01 按授权处置关闭（§7），大版本依赖升级仍待单独授权迁移切片；Docker 默认标签/多架构 CI 已在 2026-12-30 推送后验证成功（Test run [52760801084](https://github.com/CaoMeiYouRen/afdian-linker/actions/runs/52760801084)、Publish Docker Image run [52760801293](https://github.com/CaoMeiYouRen/afdian-linker/actions/runs/52760801293)，amd64/arm64/manifest success；证据为 GitHub Actions run 页面与当时 `gh run view` 任务回执），不可变 digest 固定仍待 registry 可达后补充。

## 5. 验证与残余（2026-12-30 当轮）

- Dockerfile 已本地构建/运行冒烟（使用缓存等价基础镜像，原因见 §1）；主机质量门（ESLint/Stylelint/typecheck/Vitest/build）与文档 lint-md 通过（日志 `/tmp/opencode/`，由本轮任务回执记录）。
- 2026-12-30 当轮未 push、未发布、未触发 release/tag/workflow_dispatch、未重启服务；未读取/打印真实 secret/.env。（2026-12-30 后续按用户授权推送，Test run 52760801084 与 Publish Docker Image run 52760801293 均 success；证据为 GitHub Actions run 页面与当时 `gh run view` 任务回执，见 §4/§7。）
- 本仓无 `docs/plan/roadmap.md`，状态同步落在 `docs/plan/todo.md`、`backlog.md`、方案与 T2 方案备注。

## 6. 相关链接

- [N2+N4 实施方案](./2026-12-26-n2-engineering-n4-i18n-plan.md)
- [当前待办](./todo.md)
- [候选池](./backlog.md)
- [用户 locale 偏好字段设计/契约（N4-2）](./2026-12-26-user-locale-preference-design.md)
- [i18n 英文审校清单](../i18n-translation-review.md)

## 7. 2027-01-01 补充：open PR 最终处置（用户 2026-12-31 裁定）

> 依据：用户 2026-12-31 裁定「open PR 该关的关、该处理的处理；英文版审查检查后收尾」；所有操作仅针对 Dependabot PR，未 force、未绕门禁、未合并，当前 open PR 为 0。最终基线：master `cf60488`（先 fast-forward 同步 21 个上游依赖提交）。

| PR | 来源/状态（2027-01-01） | 失败/冲突证据 | 处置与理由 |
|:---|:---|:---|:---|
| #417 `@nuxt/eslint` 1.16.0→1.17.0 | app/dependabot；OPEN/CONFLICTING/DIRTY（head `4e73e69`） | 旧 Test 检查失败（run 41016044125）；master `package.json` 已为 `@nuxt/eslint ^1.17.0` | **关闭**：目标版本已包含且 PR 冲突，已过时 |
| #353 `typescript` 5.9.3→6.0.3 | app/dependabot；OPEN/CONFLICTING/DIRTY（head `d2b16f3`） | 旧 Test 检查失败（run 33799811997）；master `package.json` 已为 `typescript ^6.0.3` | **关闭**：目标版本已包含且 PR 冲突，已过时 |
| #571 `@sentry/nuxt` 10.73.0→11.29.0 | app/dependabot；OPEN/MERGEABLE/UNSTABLE（head `40c62ff`） | Test run 53048765042（job 164265748897）typecheck 失败：`nuxt.config.ts(143,9)` TS2353 `sourceMapsUploadOptions` 不存在；`plugins/sentry.client.config.ts(7,13)` TS2353 `sendDefaultPii` 不存在（Sentry 11 破坏性 API 变更） | **关闭**：大版本不兼容且 Test 失败；待后续单独授权兼容迁移切片（适配/回归/产物冒烟/回滚） |
| #544 `typeorm` 0.3.31→1.1.4 | app/dependabot；OPEN/MERGEABLE/UNSTABLE（head `1844c50`） | Test run 53047550936（job 164261760454）typecheck 失败：`server/api/admin/verification-codes.get.ts(26,13)`、`server/api/user/email-verify-callback.get.ts(46,13)`、`server/api/orders/[id].get.ts(27,9)`、`server/utils/query/order.ts(52,9)` TS2559 `string[]` 不符合 `FindOptionsRelations<...>`（TypeORM 1.x 关系 API 变更） | **关闭**：大版本不兼容且 Test 失败；待后续单独授权 TypeORM 1.x 迁移切片（实体/查询兼容、迁移演练、回滚与真实 Postgres 集成验证） |

- 关闭评论与证据链接已写入各 PR；后续若需升级由 Dependabot 基于最新 master 重新发起或另立迁移切片；未改当前依赖版本（保留 `@sentry/nuxt ^10.73.0`、`typeorm ^0.3.31`）。
