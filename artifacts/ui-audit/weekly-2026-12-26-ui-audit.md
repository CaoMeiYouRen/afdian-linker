# UI 审查报告 — 2026-12-26 周审计

## 结论

- 结论：**Pass**（无 blocker；2 项 warning 已登记 follow-up，覆盖矩阵满足，证据可定位）
- audit-depth：**deep**（跨路由、主题、i18n、响应式、真实浏览器与性能基线）
- 审查范围：全部公开认证页（`/login`、`/register`、`/forgot-password`、`/reset-password`）、公开页（`/about`）、登录后用户页（`/`、`/checkout`、`/profile`、`/orders`、`/orders/order-1`）、管理页（`/admin/orders`、`/admin/plans`、`/admin/users`、`/admin/verification-codes`、`/admin/webhook-logs`）与订单详情弹窗
- 本轮轮次：第 1 轮（2026-12-26）
- 覆盖矩阵：zh-CN/en × light/dark × 1440 视觉基线；每个主题/语言矩阵 17 次扫描（覆盖 16 个不同路径，`/about` 登录前后各 1 次），共 68 次 axe；390 移动 + 768 平板响应式；320/1920 × light/dark × zh/en 真实浏览器探针；性能预算（构建体积/API p95/页面 TTFB/DCL/load/资源）
- 未覆盖边界：真实第三方 Auth0/OAuth 提供商跳转（本地 mock 配置未启用）、Firefox/WebKit 与真机触控、RTL、离线/弱网、200% 浏览器缩放、无障碍读屏人工走查、生产真实数据/真实数据库会话（使用确定性 mock）
- 证据留存：`artifacts/ui-audit/weekly-2026-12-26-ui-audit.md` / `artifacts/ui-audit/weekly-2026-12-26-ui-audit.json`；既有基线与截图 `tests/visual/__screenshots__/`、`artifacts/ui-audit/screenshots/`；原始日志 `/tmp/opencode/weekly-2026-12-26/`（本地临时日志，关键结果已落盘至本摘要与 JSON）
- 审计基线：`079f34f`（审计开始时工作区干净，`origin/master` 为 `7c02296`、本地 ahead 1）；低风险安全响应头修复提交 `6b2e084` 后复跑 a11y/视觉/性能/探针，结果一致

## Findings

### blocker

| ID | 域 | 位置 | 期望 | 实际 | 证据 | 修复方向 | 状态 |
|:---|:---|:---|:---|:---|:---|:---|:---|
| — | — | — | — | 未发现 blocker | — | — | — |

### warning

| ID | 域 | 位置 | 期望 | 实际 | 证据 | 修复方向 | 状态 |
|:---|:---|:---|:---|:---|:---|:---|:---|
| UI-W01 | V（证据） | `scripts/testing/a11y-audit.mjs` `auditResponsive` | 侧栏抽屉打开/关闭断言失败应显式报错，截图名与实际页面一致 | `.waitFor(...).catch(() => undefined)` 吞掉抽屉失败；`t4c-mobile-checkout-zh.png` 实际在 `/orders` 关闭弹窗后截取（T4c 已知项） | 脚本源码与审查记录 | 将抽屉断言改为硬断言并把失败写入 JSON；修正截图命名或路由（后续小批） | deferred（不影响本次 0 溢出/0 console error/axe 结论；载体：测试脚本维护批次） |
| UI-W02 | V/性能 | `scripts/testing/perf-budget.mjs` `/login` | 页面 TTFB ≤ 800 ms 且 DCL/load/资源均达标 | 首次 fresh build 后测量 TTFB 899 ms（DCL 1211 ms、load 1212 ms、资源 678,142 B），单次超 TTFB 预算；随后 3 次重跑通过：TTFB 425/540/592 ms，load 654/776/868 ms | `weekly-2026-12-26-ui-audit.json` 的 `perfRuns`；`/tmp/opencode/weekly-2026-12-26/perf*.json` | 保持阈值不放宽；如复现则先检查测量预热与系统负载，再评估脚本 warm-up 或性能优化（需单独变更/审查） | deferred（未复现；本审计未改阈值或基线） |

### suggest

| ID | 域 | 位置 | 期望 | 实际 | 证据 | 修复方向 | 状态 |
|:---|:---|:---|:---|:---|:---|:---|:---|
| UI-S01 | R | `components/auth-page-card.vue`、`pages/login.vue`、`layouts/blank.vue`、`layouts/default.vue` | 移动端动态视口高度考虑 `dvh/svh` | 仍使用 `min-height: 100vh`（390/320 实测无溢出，仅动态地址栏风险） | 静态扫描结果；探针 88 项通过 | 后续 UI 批次在真实移动浏览器验证后考虑 `100dvh` fallback | deferred |
| UI-S02 | V | 视觉/探针覆盖 | 1920 宽屏、320 窄屏、auto 暗色与交互态有固定基线 | 1440 有 72 张固定基线；1920/320/auto 暗色由本轮探针与专项脚本覆盖，无固定像素基线 | `weekly-2026-12-26-ui-audit.json` | 视需要扩展基线前先确认维护成本，禁止未归因覆盖 | deferred |

## 覆盖矩阵

| 范围 | 主题 | 视口 | 语言 | 状态 | 结果 | 证据 |
|:---|:---|:---|:---|:---|:---|:---|
| 18 页面（含认证/用户/后台/login-mobile） | light/dark | 1440×900（login-mobile 390×844） | zh-CN / en | 默认 | 四矩阵各 19/19 PASS（18 用例 + theme tokens），diffPixels=0，基线未修改 | `/tmp/opencode/weekly-2026-12-26/visual-final-*.log` |
| 16 个不同路径（17 个上下文，认证/公开/用户/后台/订单弹窗；`/about` 登录前后各 1 次） | light/dark | 1440×900 | zh-CN / en | 默认 + 空表单校验 | 68 次 axe 扫描 0 violations；token 对比度失败 0；pageErrors 0；最低对比度 4.60、最高 21 | `a11y-final-results.json` |
| 6 路由 + 登录校验 + 订单弹窗 | mobile light zh / tablet dark en | 390×844 / 768×1024 | zh-CN / en | 默认/校验/弹窗 | 2 组合均通过，无横向溢出、无 console error | `a11y-final-results.json` 的 `responsive` |
| 11 路由（含 4 个认证页、公开页、登录后用户/后台页） | light/dark | 320×640 / 1920×1080 | zh-CN / en | 默认（登录前/后） | 88 项检查 0 失败、0 横向溢出、0 pageerror | `ui-probe-final.json` |
| 公开认证页/API/性能预算 | — | — | — | 构建/API/页面 | public 984,716 B、最大 JS 480,525 B、最大 CSS 52,191 B、API p95 13.8–16.0 ms、`/login` load 868 ms、`/about` 317 ms 最终通过；首次 `/login` TTFB 单次超预算见 UI-W02 | `perf-final-results.json`、`perf-results.json` 等 |

## 验证证据

- 截图：`tests/visual/__screenshots__/` 72 张基线全部比对 0 diff（未更新）；既有移动/平板截图在 `artifacts/ui-audit/screenshots/t4c-mobile-checkout-zh.png`、`t4c-tablet-orders-en-dark.png`；认证页前后对照在 `artifacts/ui-audit/screenshots/auth-ui-2026-12-25/`
- 计算样式：a11y 脚本采集 token 对比度（4.60–21）、响应式登录校验/弹窗/无溢出；探针检查 `document.scrollWidth > innerWidth` 与 pageerror
- a11y 快照：axe-core 4.14.1 注入真实 Chromium 生产构建，68 次扫描（每矩阵 17 次、16 个不同路径，`/about` 登录前后各 1 次）0 violations
- 控制台：a11y 矩阵与探针均无 pageerror/console error（UI-W01 记录的脚本内吞错为证据健壮性问题，非页面回归）
- 交互轨迹：390 移动登录空表单校验、订单弹窗打开/Esc 关闭；768 平板同流程；探针登录后客户端路由遍历 6 个登录后/后台页
- 质量门（本轮实测）：ESLint（无 `--fix`）、Stylelint（无 `--fix`）、`nuxt typecheck --noEmit`、Vitest 38 文件/198 例（修复后）、`pnpm build`、lint-md 16 文档 0 error 全部通过
- 静态审查扫描：字号字面量、紧行高、`transition: all`（0）、`outline: none`（0）、`user-scalable=no`（0）、高 z-index 字面量（0）、可点击非按钮（0）均已采集并人工复核；未发现新增截断/溢出/焦点缺失

## 闭环记录

| Finding | 修复 commit | 复查矩阵 | before | after | 结论 |
|:---|:---|:---|:---|:---|:---|
| UI-W01 | — | a11y/响应式脚本 | 审查记录 | — | deferred（跟随测试脚本维护批次） |
| UI-W02 | — | `/login` 性能预算 4 次运行 | TTFB 899 ms 超预算 | 425/540/592 ms 通过 | deferred（未复现；不放宽阈值） |

## 组件库候选

无新增组件契约级缺口。

## 残余风险与 follow-up

- UI-W01 脚本断言与截图命名、UI-W02 首次冷启动 TTFB 方差、1920/320/auto 暗色无固定像素基线、Auth0/OAuth 本地未启用与真机/读屏/浏览器兼容性未覆盖；均登记为后续或需用户裁定，不在本轮扩大基线或放宽阈值。
- 周回归首次 perf 失败表明本地性能脚本对冷启动/环境负载敏感，后续可在用户裁定后将 perf/a11y/视觉纳入受控 CI/nightly 并观察稳定性。
