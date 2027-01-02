# UI 审查报告 — 2027-01-02 发布前周检查

## 结论

- 结论：**Pass**（无 blocker；无新增 UI warning；既有 deferred 项保持不变）
- audit-depth：**deep**（跨路由、主题、i18n、响应式、真实浏览器与性能基线）
- 审查基线：远端 `0c0ccd2` + 本地安全修复 `ff06ddf`（glob override，未 push）；当前工作树干净构建
- 审查范围：全部公开认证页（`/login`、`/register`、`/forgot-password`、`/reset-password`）、公开页 `/about`、登录后用户页（`/`、`/checkout`、`/profile`、`/orders`）、管理页（`/admin/orders`、`/admin/plans`、`/admin/users`、`/admin/verification-codes`、`/admin/webhook-logs`）与订单详情弹窗
- 覆盖矩阵：zh-CN/en × light/dark × 1440 视觉基线（72 张）；每主题/语言矩阵 17 次 axe 扫描（16 个不同路径，`/about` 登录前后各 1 次），共 68 次；390×844 移动（light/zh-CN）+ 768×1024 平板（dark/en）响应式；11 路由 × 320×640/1920×1080 × light/dark × zh-CN/en 真实浏览器探针（88 项）；性能预算（构建体积/API p95/页面 TTFB/DCL/load/资源）
- 未覆盖边界：真实第三方 Auth0/OAuth 提供商跳转、Firefox/WebKit 与真机触控、RTL、离线/弱网、200% 缩放、读屏人工走查、生产真实数据库数据（使用确定性 mock）
- 证据留存：本报告与 `weekly-2027-01-02-ui-audit.json`；基线 `tests/visual/__screenshots__/`；原始日志 `/tmp/opencode/pre-release-2027-01-02/`（final-visual-*.log、final-a11y.log、final-a11y-results.json、final-perf.log、final-perf-results.json、final-ui-probe.log、ui-probe.json；本地产物不纳入提交）

## Findings

### blocker

无。

### warning

无新增 warning。沿用 2026-12-26 周审计 deferred 项：

| ID | 域 | 位置 | 期望 | 实际 | 证据 | 修复方向 | 状态 |
|:---|:---|:---|:---|:---|:---|:---|:---|
| UI-W01 | V（证据） | `scripts/testing/a11y-audit.mjs` `auditResponsive` | 侧栏抽屉断言失败应显式报错，截图名与实际页面一致 | 抽屉断言 `.catch(() => undefined)` 吞错；`t4c-mobile-checkout-zh.png` 命名与实际页面不一致 | 脚本源码 | 后续测试脚本维护批次改为硬断言并修正命名 | deferred（不影响本轮 0 溢出/0 console error/axe 结论） |
| UI-W02 | V/性能 | `scripts/testing/perf-budget.mjs` `/login` | 页面 TTFB ≤ 800 ms 且 DCL/load/资源均达标 | 2026-12-26 首次冷启动 TTFB 899 ms 单次超预算，后续通过；本轮 perf 全部 PASS（`/login` TTFB 386 ms、DCL 585 ms、load 599 ms） | `final-perf-results.json` | 保持阈值不放宽；如再复现先检查预热/系统负载 | deferred（本轮未复现） |

### suggest

| ID | 位置 | 建议 | 状态 |
|:---|:---|:---|:---|
| UI-S01 | 认证/布局页 | 动态视口高度 `100vh` 后续可评估 `dvh/svh` | deferred |
| UI-S02 | 视觉/探针覆盖 | 320/1920/auto 暗色仍主要靠探针覆盖，无固定像素基线 | deferred |

## 覆盖矩阵

| 范围 | 主题 | 视口 | 语言 | 结果 | 证据 |
|:---|:---|:---|:---|:---|:---|
| 18 页面（含 login-mobile） | light/dark | 1440×900（login-mobile 390×844） | zh-CN/en | 四矩阵各 18 captures + theme tokens（19 项）PASS，`diffPixels=0`，72 基线未修改 | `final-visual-*.log` |
| 16 个不同路径（17 上下文） | light/dark | 1440×900 | zh-CN/en | 68 次 axe 扫描 0 violations；token 对比度失败 0；pageErrors 0；对比度 4.60–21 | `final-a11y-results.json` |
| 6 路由 + 登录校验/订单弹窗 | mobile light zh / tablet dark en | 390×844 / 768×1024 | zh-CN/en | 两组合通过，无横向溢出、无 console error | `final-a11y-results.json` |
| 11 路由（公开/登录后/后台） | light/dark | 320×640 / 1920×1080 | zh-CN/en | 88 项 0 失败、0 横向溢出、0 pageerror、0 console error | `ui-probe.json` |
| 构建/API/页面预算 | — | — | — | public 981,960 B、max JS 475,600 B、max CSS 52,446 B；API p95 2.6–26.6 ms；`/login` load 599 ms、`/about` load 219 ms，全部 PASS | `final-perf-results.json` |

## 验证证据

- 质量门（同一基线，修复后复跑）：ESLint/Stylelint（无 `--fix`）、`nuxt typecheck --noEmit`、Vitest 38 passed + 1 skipped 文件 / 198 passed + 4 skipped 用例、`pnpm build`、docs lint-md 22 文档 0 error 全部通过；`pnpm test:coverage` 通过（Statements 78.58%、Branches 68.71%、Functions 73.97%、Lines 79.30%）。
- 静态扫描：`transition: all` 0、`outline: none` 0、`user-scalable=no` 0；未发现新增截断/溢出/焦点缺失。
- 真实浏览器：Playwright Chromium（Chromium 1260）生产构建；四矩阵视觉与 a11y/探针均无 pageerror/console error；断言在未改阈值、未改基线下通过。
- 发布状态：未发布、未打 tag、未触发 release/npm/Docker 发布 workflow；正式发布需用户再次授权。
