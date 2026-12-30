# afdian-linker T2 工程与发布治理实施方案与记录

> 日期：2026-12-23
> 状态：**T2 已完成**（用户 2026-12-23 裁定：按 T1→T2→T3→T4 顺序推进，批准 T2 工程与发布治理轻量并行；本轮不启动 T3/T4；已完成本地验证、独立 Review Gate、推送与 CI 验证）
> 基线：`0ea0ead`（T1 已完成并推送，`origin/master` 同步）
> 关联：[todo.md](./todo.md)、[backlog.md](./backlog.md)、[下一阶段规划候选草案](./drafts/2026-12-22-next-stage-planning.md)、[技术栈文档](../tech-stack.md)
> 约束：用户本轮授权同步 `AGENTS.md`（仅必要章节）；未修改 `.env`、未自动发布/合并 PR/issue、未 force push。

## 1. 范围与裁定

- 用户 2026-12-23 批准 T2 轻量并行范围（对应规划草案 §3.1 T2 与 §4.1），要求：
  - CI 质量门接入 `pnpm test`（Test workflow 与 Docker workflow Test job），评估 coverage/视觉基线入 CI 成本与稳定性并记录结论，核对 CI Node 版本与 `package.json` engines。
  - `AGENTS.md` 删除过期细粒度 patch 版本号与旧栈“迁移中”描述，只保留大版本/文档链接；详细技术栈版本写入 docs 并在 AGENTS 引用；同步 `docs/plan/todo.md` 与 docs 指针、历史“未获授权”措辞。
  - `release.yml` 定时运行无新 tag 时不再按旧 HEAD 重建/覆盖 `latest`；统一 Docker Hub README 同步策略；检查 Dockerfile/镜像配置。
  - 基础镜像固定/digest、非 root USER、HEALTHCHECK、Actions 完整 SHA 钉定均为**可选加固、低优先**；仅成本低且能完成验证时实施，否则跳过并记录理由。
  - 清理 `minimumReleaseAgeExclude` 过期条目与明显双实例遗留；不展开后续大版本（TS 7 等继续暂缓）。
- 非目标：T3 暗色/i18n、T4 测试/迁移/可访问性基线扩展；不引入 Playwright/axe 到 CI；不升级大版本；不手动触发 Release/npm 发布；不合并/关闭 PR/issue。

## 2. CI 质量门

### 2.1 变更

- `.github/workflows/test.yml`：`pnpm test` 加入 push/PR/手动触发的 Test workflow（install → typecheck → lint → test → build）。
- `.github/workflows/docker.yml`：Test job 同步加入 `pnpm test`，test 通过后才进入 amd64/arm64 构建与发布。
- `.github/workflows/release.yml`：Release job 质量门同步加入 `pnpm test`（与 Test/Docker 一致；Release 仍只由手动/定时触发）。
- 已确认 CI Node 版本与 engines 一致：`package.json` `engines.node = ^22.22.2 || ^24.15.0 || >=26.0.0`；workflow 使用 `node-version: "lts/*"`（浮动 tag，当前解析到 Node 26 LTS 主版本，后续偶数 LTS 仍满足 `>=26.0.0`；本地 Node v26.13.1 全量质量门通过）；不改为固定旧版本。

### 2.2 coverage / 视觉基线入 CI 评估结论

- **`pnpm test`: 已进入 CI**（16 文件/83 例，耗时约 3s，符合 Test job 10 分钟超时；无外部服务/浏览器依赖）。
- **coverage：暂不设为 CI 阻断门禁，保留 `pnpm test:coverage` 本地按需执行**。理由：
  - 当前 coverage 仅统计测试加载到的 server 子集（Statements 66.92%，528/789），不代表全仓口径，且项目未定义覆盖率阈值；作为门禁会给出误导性“达标”信号。
  - 运行成本低（约数秒），可在 T4 建立统一口径与阈值后再接入 CI；本轮先在质量门保留本地命令并记录基线。
- **视觉基线：不进入 CI**。理由：
  - 依赖 Chromium 二进制（当前使用本地缓存 Chromium 1259），CI 需额外下载/安装浏览器与系统依赖，增加不稳定与耗时；
  - 截图对比受字体/渲染环境影响，且维护更新需人工归因（`tests/visual/README.md` 已明确纪律）；继续作为本地 UI 改动质量门。
  - 后续如要入 CI，建议在 T4 以独立可选 workflow + artifact 差异输出方式引入，先非阻断观察。
- 保持现有 `.github/workflows/test.yml`/`todo.yml` Actions tag 与 docker/release 完整 SHA 钉定的现状说明见 §5。

## 3. 文档与 AGENTS 同步

- 新增 [docs/tech-stack.md](../tech-stack.md)：记录当前运行环境、框架/UI/后端/数据/认证、质量与发布工具的实际版本，以及暂缓大版本/双实例现状；作为技术栈版本的唯一详细事实来源。
- 更新 [AGENTS.md](../../AGENTS.md)（用户授权，仅必要章节）：
  - 项目现状只写大版本与事实（Nuxt 4 + Vue 3 + TypeScript、pnpm 11、caomei-ui 唯一 UI、better-auth 会话 + Auth0/OAuth、管理员角色/封禁/审计），详细版本链接 `docs/tech-stack.md`；
  - 删除 `Nuxt 4.6.4`/`Vue 3.5.46`/Vuetify/PrimeVue“迁移中”与 better-auth“未获实施授权”等过期描述；
  - 旧“迁移约束”收敛为“UI 与迁移约束”（caomei-ui 唯一栈、不引入第二 UI 栈/桥接层、视觉基线纪律、暗色/i18n 后置、禁止擅自改全局配置/其他项目与越权 push）；
  - 验证与证据新增技术栈文档同步要求；未做格式重排。
- 同步 `docs/plan/todo.md`：新增 T2 已完成记录；更新阶段/规划指针；清理“AGENTS.md 同步需授权”“本轮 push/发布未授权”等历史措辞，改为当前授权边界（已授权推送已审改动并监控 CI；不手动触发 Release/npm 发布，不合并/关闭 PR/issue）；Docker 基础镜像固定等记录为 T2 评估后跳过的可选加固。
- 同步 `docs/plan/README.md`、`docs/plan/backlog.md`、`docs/README.md` 与规划草案状态（T1/T2 已完成，T3/T4 待后续；T2 方案链接）。
- 同步 `docs/README.md` 安全说明：会话已由 better-auth 数据库存储（多实例共享），未配置 `REDIS_URL` 时仅限流/缓存在单实例生效（不再写“会话吊销只在单实例生效”）。

## 4. Docker 与发布治理

### 4.1 release.yml 定时无新 tag 不重建/覆盖 latest

- 问题：原 `release` job 在语义化发布后使用 `git describe --tags --exact-match HEAD` 获取 HEAD 上的 tag。定时触发（每周六）没有新提交时，HEAD 可能仍指向上一次已发布 tag 的提交，从而被误判为有 tag 并按旧 HEAD 重建/覆盖 `latest`。
- 修复：
  - release job checkout 使用 `fetch-depth: 0` 拉取完整历史与既有 tag；
  - semantic-release 之前记录 `git tag --points-at HEAD`（`before_tag` 输出）；
  - release 之后只接受“HEAD 上新增且不在 before 集合中的 tag”写入 `git_tag` 输出；无新 tag 输出为空，`build`/`publish` 的 `if: needs.release.outputs.tag != ''` 自动跳过，不重建镜像、不覆盖 `latest`。
- 逻辑已用临时 git 仓库模拟验证：无新 tag 场景输出空、新增 tag 场景正确输出新 tag；actionlint 校验通过。

### 4.2 Docker Hub README 同步策略

- 统一为：**仅 `.github/workflows/docker.yml` 的 `publish` job 在 master push / 手动触发时同步 Docker Hub README 与 description**（仓库级元数据，与镜像 tag 无关）。
- `release.yml` 只负责发布带版本号的镜像 manifest（semver/日期/sha/latest），不再重复同步 README，避免两个工作流并发覆盖和内容来源分叉；已在两个 workflow 注释中写明策略。

### 4.3 Dockerfile / 镜像配置检查与可选加固取舍

- 检查结果：`Dockerfile` 三阶段构建（builder 安装并构建 → docker-minifier 仅复制 `.output` → runtime 运行 `node .output/server/index.mjs`），`.dockerignore` 排除 `.env`、`node_modules`、`.output`、`docs`、`tests` 等；多架构发布由 `docker.yml`/`release.yml` 的原生 amd64/arm64 runner + push-by-digest + `imagetools create` 负责；现运行正常（最近 master 推送 CI 构建/发布成功）。
- 本轮**未实施**以下低优先可选项，理由：
  - **基础镜像固定 tag/digest**：T2 当时因 Docker Hub 不可达未固定；**2026-12-30 N2-4 已将 `:latest` 改为固定 `26.15.1-alpine3.23` 标签**（与 caomei-auth 对齐），digest 固定与 amd64/arm64 远端验证仍待 registry 可达/CI 构建；详见 [N2-4 评估记录](./2026-12-30-n2-4-dependency-docker-assessment.md)。
  - **非 root USER / HEALTHCHECK**：T2 当时未实施；**2026-12-30 N2-4 已按后续授权本地实现**：Dockerfile 固定 `26.15.1-alpine3.23` 基础镜像、`USER 1000:1000` 与 `HEALTHCHECK`（本地等价缓存镜像 build/run 冒烟通过；默认标签/digest/多架构 CI 待 registry 可达验证），详见 [N2-4 评估记录](./2026-12-30-n2-4-dependency-docker-assessment.md)。
  - **Actions 完整 SHA 钉定**：T2 当时 `docker.yml`/`release.yml` 已钉完整 SHA，`test.yml` 后续已在 N2-1（2026-12-26）钉定，仓库已无 `todo.yml`；2026-12-30 N2-4 复核 4 个 workflow 共 44 处 `uses:` 全部为 40 位 SHA（0 处未钉定）；Dependabot 升级时需继续维持 SHA + 版本注释同步。

## 5. 依赖与工具链清理

- 清理 `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude`：移除已超过发布窗口的 `caomei-ui@1.9.0`（2026-12-20 发布）与 `eslint-plugin-vue@10.14.0`（2026-12-21 发布）；`pnpm install --frozen-lockfile --registry=https://registry.npmjs.org` 通过 supply-chain 策略校验。
- 消除 `@typescript-eslint` 双实例（8.69.0/8.76.0）：通过 overrides 将 `@typescript-eslint/eslint-plugin`、`parser`、`types`、`utils` 统一到 `^8.76.0`，与 `@nuxt/eslint-config`（`^8.66.0`）和 `eslint-config-cmyr`（`^8.76.0`）声明范围兼容；lock 中 `@typescript-eslint/*` 已统一为 8.76.0，lint/typecheck/test 通过。
- `@stylistic/eslint-plugin` 仍为 5.10.0 + 6.1.0 双实例：分别由 `@nuxt/eslint-config@1.17.0`（`^5.10.0`）与 `eslint-config-cmyr@3.0.0`（`^6.1.0`）声明，主版本范围互斥；强行 override 到 6.x 可能破坏 Nuxt ESLint 配置，本轮不处理并记录为上游约束，待上游对齐后清理。
- 未升级后续大版本：TypeScript 7、@sentry/nuxt 11、ioredis 6、sass 2、typeorm 1、commitlint-config-cmyr 2 继续暂缓。

## 6. 验证与证据

- 质量门（日志 `/tmp/opencode/t2-install-final.log`、`t2-tc-final.log`、`t2-lint-final.log`、`t2-test-final.log`、`t2-style-final.log`、`t2-cov-final.log`、`t2-build-final.log`）：`pnpm install --frozen-lockfile --registry=https://registry.npmjs.org`、`pnpm run typecheck`、`pnpm run lint`、`pnpm test`（16 文件/83 例）、`pnpm run lint:css`、`pnpm test:coverage`（Statements 66.92%）、`pnpm build` 全部通过；`pnpm peers check` 无 peer 依赖问题。
- 视觉验证：**V 跳过：无 UI 影响**（本轮仅 CI/workflow、依赖、配置文案与文档改动，无页面/组件/样式改动；未更新视觉基线）。
- Workflow 校验：`actionlint 1.7.12` 对 `.github/workflows/*.yml` 通过；release tag 逻辑用临时 git 仓库模拟无新 tag/新 tag 两场景通过（`/tmp/opencode/t2-tag-sim`）；YAML 经 `git diff --check` 检查。
- 容器冒烟：本地 `docker build --platform linux/amd64`（使用本地缓存基础镜像）成功（`/tmp/opencode/t2-docker-build.log`）；启动容器后实测 `/api/health` 200（含健康检查响应 body）与 `/login` 200（含 HTML 响应前缀），完整输出见 `/tmp/opencode/t2-docker-smoke.log`。arm64 本地不可构建，由 CI 原生 runner 负责；基础镜像 digest 固定因 Docker Hub Registry 不可达未做。
- 文档校验：`lint-md`（`@lint-md/core`）对 AGENTS/新增/修改文档 0 error；相对链接检查通过。
- CI 验证（`ba37233` push）：Test workflow run `51144436419` success（`Run pnpm test`：16 文件/83 例通过）；Publish Docker Image run `51144422553` success（Test job 实际执行 `Run pnpm test`：16 文件/83 例通过，amd64/arm64 构建与多架构 manifest 发布成功）；Run TODO to Issue run `51144422565` success；未手动触发 Release/npm 发布。

## 7. 遗留事项

- T3 暗色/i18n、T4 数据迁移/测试/可访问性基线按用户裁定后续另行推进。
- 可选加固（基础镜像 digest/非 root/HEALTHCHECK、Actions SHA 统一、视觉/coverage 入 CI）未实施，按 §4.3/§2.2 记录取舍。
- `@stylistic/eslint-plugin` 双实例待上游 `@nuxt/eslint-config` 允许 6.x 后清理。
- T1 遗留的 Redis 提示文案已同步（`docs/README.md`、`.env.example`、`server/utils/security.ts`）：登录会话已存于数据库跨实例共享，未配置 `REDIS_URL` 时仅限流/缓存为单实例生效。
- Release 部分失败恢复：若 semantic-release 已创建/推送 tag 但镜像 build 或 publish 失败，当前 before/after “新 tag”判定在重跑 workflow 时不会重复构建（tag 已不再算新增）；需要人工补救（如处理该 tag 后重跑，或后续增加 `workflow_dispatch` 显式重建已有 tag 的入口）。本轮按轻量原则未新增该入口，保留为后续改进项。
