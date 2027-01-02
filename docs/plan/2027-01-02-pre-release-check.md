# afdian-linker 发布前检查记录（2027-01-02）

> 触发：用户 2027-01-02 指示 caomei-ui 1.9.2 升级完成后为 downstream 发布做发布前检查（周回归、UI 审查、安全审查）。
> 约束：本轮**不发布**——不打 tag、不触发 release/npm/Docker 发布类 `workflow_dispatch`；正式发布需用户再次授权。本仓 `AGENTS.md` 未修改。
> 基线：`master` 远端 `0c0ccd2`（caomei-ui 1.9.2 升级已完成）；本地安全修复 `ff06ddf`（未 push）；工作区干净起始。

## 1. 三方检查结论

| 检查 | 结论 | 关键证据 |
|:---|:---|:---|
| 周回归 | **Pass** | frozen-lockfile；ESLint/Stylelint（无 `--fix`）、typecheck、Vitest 38 passed + 1 skipped 文件 / 198 passed + 4 skipped 用例、coverage（Statements 78.58%、Branches 68.71%、Functions 73.97%、Lines 79.30%）、build、docs lint-md 22 文档 0 error 全部通过 |
| UI 审查 | **Pass（deep）** | 72 张视觉基线四矩阵各 19/19（18 captures + theme tokens）diff 0；68 次 axe 0 violations、对比度 4.60–21、390/768 响应式通过；88 项真实浏览器探针 0 失败（320/1920 × light/dark × zh/en）；性能预算全 PASS（见 UI 报告） |
| 安全审查 | **Pass（含本地上游修复与 3 项 deferred）** | `pnpm audit` 修复前 2 条 glob（moderate/low）→ override `glob ^15.0.14` 后 full/prod 0；安全头实测通过；secret scanning 0、跟踪密钥 0、open PR 0；SEC-W02/W03/W04 需发布前用户确认/豁免；见安全报告 |

报告：[UI 审计报告](../../artifacts/ui-audit/weekly-2027-01-02-ui-audit.md) / [JSON](../../artifacts/ui-audit/weekly-2027-01-02-ui-audit.json)、[安全审计报告](../../artifacts/security-audit/2027-01-02-security-audit.md) / [JSON](../../artifacts/security-audit/2027-01-02-security-audit.json)。

## 2. 本轮最小修复与提交

- `ff06ddf fix(security): 升级 glob 覆盖以修复依赖安全告警`（`pnpm-workspace.yaml`、`pnpm-lock.yaml`；+33/−28）：将 `glob` override 从 `^14.0.6`（14.0.9）抬升至 `^15.0.14`（解析 15.0.21，传递 `path-scurry@4.1.8`、`minimatch@11.0.33`），修复 `GHSA-ph72-6qx5-m2gq`（moderate）与 `GHSA-w4g8-mp59-hhc3`（low）；修复后 `pnpm audit` full/prod 0，质量门、四矩阵视觉/a11y/perf/88 探针复跑通过；独立 Review Gate（full，security 视角）Pass。
- 审计文档提交：本记录与上述 UI/安全审计报告、todo/README 同步；本地提交，**尚未 push**。

## 3. 发布预备信息

- 上一发布：`v1.6.0`（tag commit `0cb614a`，2026-12-26 12:04 UTC；GitHub Release `v1.6.0`）。
- 自 `v1.6.0` 以来提交（截至本批前 40 个）：`fix` 3、`build` 25、`docs` 8、`ci` 3、`test` 1；无 `feat`、无 `!`/`BREAKING CHANGE`/`Breaking-Review:`。主要变更：安全响应头中间件、en-US 审校修正与视觉基线、N2-2 Postgres CI 集成、N2-3 每周 Browser Audit workflow、N2-4 Docker 固定版本标签/非 root/HEALTHCHECK、caomei-ui 1.9.1/1.9.2 升级、Dependabot 依赖批量升级、PR 处置关闭。
- 预期下一版本：**v1.6.1（patch）**——`semantic-release-cmyr-config` 的 `whatBump` 对无 breaking/feat 的提交给出 patch（有 fix 提交），未手动计算/打 tag。
- Release notes/changelog 生成方式：`release.config.js` 继承 `semantic-release-cmyr-config`（commit-analyzer/release-notes-generator/changelog/npm/github/git，资产 `CHANGELOG.md`、`package.json`）；预计 Bug Fixes 段包含 `ad18ea3` 安全头、`6d941f5` en-US 审校、`ff06ddf` glob 安全修复；其余 build/deps/docs/ci 提交按配置分组/隐藏。
- 发布前置门禁状态：
  - 远端 `0c0ccd2` CI：Test `53288334560` 与 Publish Docker Image `53288334622` success；本地新增提交 `ff06ddf` 与本批文档提交需 push 后重跑 CI。
  - 高/严重安全告警：0；`pnpm audit` 本地修复后 0；远端 Dependabot `#368/#373` 待 push 后平台重新评估关闭。
  - 仍待用户确认/豁免：SEC-W02（AGENTS 审计策略未声明）、SEC-W03（Code Scanning 404 fail-closed）、SEC-W04（Docker 基础镜像 digest 未钉定；版本标签/非 root/HEALTHCHECK 已完成）。
  - 定时 Release 事件：2027-01-02 12:02:45 UTC `schedule` 触发的 Release run `53294591242`（head `0c0ccd2`）在启动后已被取消（未产生 tag/Release），以遵守本轮“不发布、正式发布需另行授权”；下一次每周六 20:00 CST 定时仍可能自动触发，需用户决定是否调整/授权。

## 4. 未执行事项与待用户确认

- **尚未发布**：未打 tag、未触发 Release/npm/Docker 发布类 `workflow_dispatch`，最新 tag/Release 仍为 `v1.6.0`。
- **尚未 push**：本地有 `ff06ddf`（安全修复）与本批审计文档提交；push master 将自动触发 Test 与 Publish Docker Image（自动镜像发布，不触发 Release/tag），按本轮要求需用户确认后再 push。
- 正式发布（Release workflow/标签/npm/多架构版本镜像）需用户另行明确授权并完成推送前 git log 审计。
