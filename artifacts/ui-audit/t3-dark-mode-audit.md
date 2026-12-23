# T3 Phase D 暗色模式 UI 审计报告（2026-12-23）

> 范围：T3 Phase D（D1–D4）暗色模式，仅暗色范围；不包含 i18n（I1–I8）。未修改 `AGENTS.md`、API/认证/数据模型。
> 环境：生产构建 `.output/server/index.mjs`；Chromium 1259（Playwright headless）；Node v26.13.1；视口 1440×900 / 320×640；Locale `zh-CN`。
> 证据文件：`artifacts/ui-audit/t3-dark-mode-audit.json`（机器可读结果）、`/tmp/opencode/t3-dark-audit.log`（本次运行日志）、`artifacts/ui-audit/screenshots/*.png`（关键截图）。

## 1. 通过项（真实浏览器）

- SSR 主题属性与内联脚本：默认 `<html data-scheme="auto">`；Cookie `afdian_theme=dark` 时 SSR `<html class="dark">`；内联脚本存在于 `<head>`。
- 无 hydration / 无 JS 首屏：拦截 `_nuxt/*.js`（保留 CSS 与内联脚本）后，dark cookie 页面根 class 为 `dark`、`body` 背景 `rgb(11, 11, 13)`，无首屏闪烁依赖。
- 系统偏好自动切换：`auto` 模式下系统浅色 `--caomei-color-primary=#1976d2`、`--caomei-color-primary-foreground=#fff`；切换系统深色后为 `#60a5fa` / `#0b0b0d`；无 pageerror。
- 空白布局三态切换（认证页）：`aria-label="主题：跟随系统（点击切换）"`；键盘 Enter 切换 auto→light→dark；Cookie `afdian_theme=light/dark` 写入；刷新后保持 dark；body 背景 `rgb(11, 11, 13)`。
- 320×640 移动视口：`/login`、`/register`、`/reset-password` 无横向溢出；固定主题按钮与认证卡片无重叠（`layouts/blank.vue` 在 `width <= 360px` 或 `height <= 700px` 预留 52px 顶部安全区）。
- 默认布局：dark 下 `body`/`sidebar` 背景 `rgb(11, 11, 13)`，header 背景 `rgb(96, 165, 250)`、文字 `rgb(11, 11, 13)`；header 主题按钮可见且可切换。
- 业务页面暗色：
  - `/checkout` 选中方案文字 `rgb(11, 11, 13)`、背景 `rgb(96, 165, 250)`。
  - `/orders` 渠道标签白字、背景 `rgb(124, 77, 255)`；订单详情弹窗背景 `rgb(23, 23, 26)`、文字 `rgb(245, 245, 245)`。
  - `/admin/orders` DataTable 与渠道标签暗色正常；`/admin/plans`、`/admin/users`、`/admin/verification-codes`、`/admin/webhook-logs` 渲染正常；Webhook payload 背景 `rgb(23, 23, 26)`、文字 `rgb(245, 245, 245)`。
  - `/change-password` 卡片背景 `color-mix(in srgb, #0b0b0d 95%, transparent)`，body `rgb(11, 11, 13)`，header 主题按钮可见。
- 控制台/页面/服务端错误检查：无 pageerror、无 console error/warning（忽略预期无 DB 的会话读取 ECONNREFUSED 与配置提示）。
- 自动化视觉基线：浅色 18/18 PASS（0 diff）、zh-CN 暗色 18/18 PASS（0 diff），连续两次全量比对通过；视觉脚本自身运行 `verifyThemeTokens` 断言 auto+系统浅/深色品牌 token。

## 2. 对比度抽查（WCAG 计算）

| 配对 | 浅色 | 深色 | 结论 |
|:---|:---|:---|:---|
| `text / bg` | 17.40 | 18.04 | 通过 |
| `text-muted / bg` | 5.08 | 7.67 | 通过 |
| `primary / bg` | 4.60 | 7.73 | 通过 |
| `primary-foreground / primary` | 4.60 | 7.73 | 通过 |
| `primary-text / bg` | 5.75 | 10.90 | 通过 |
| `dangerText/successText/warningText / bg` | 6.47 / 7.13 / 7.09 | 7.11 / 11.29 / 11.78 | 通过 |
| 渠道标签白字（暗色 7 色） | — | 4.81–11.35（全部 ≥4.5） | 通过 |
| 渠道标签白字（浅色品牌色） | 2.59–21.0（wechat/patreon/afdian/alipay <4.5） | — | **既有残留，留 T4 对比度治理** |
| 浅色 accent token `success/bg`、`warning/bg` | 2.78 / 2.37（<3） | 11.29 / 11.78 | **既有残留，留 T4 对比度治理** |

## 3. 截图证据

- `artifacts/ui-audit/screenshots/login-dark.png`
- `artifacts/ui-audit/screenshots/register-320-dark.png`
- `artifacts/ui-audit/screenshots/reset-password-320-dark.png`
- 说明：`register-320-dark.png` / `reset-password-320-dark.png` 为 320×640 视口 fullPage 截图，实际高度 320×692（`layouts/blank.vue` 为固定主题按钮预留 52px 顶部安全区，允许 52px 纵向滚动）；横向无溢出。
- `artifacts/ui-audit/screenshots/home-dark.png`
- `artifacts/ui-audit/screenshots/checkout-dark.png`
- `artifacts/ui-audit/screenshots/orders-dialog-dark.png`
- `artifacts/ui-audit/screenshots/admin-orders-dark.png`
- `artifacts/ui-audit/screenshots/change-password-dark.png`

## 4. 残余风险与后续

- 浅色渠道标签/ success/warning accent 对比度为既有品牌色问题（本任务要求浅色基线 0 diff，未调整）；T4 对比度治理统一评估加深品牌色或深色文字，并同步有意基线更新。
- `--locale` 参数已支持但页面等待文案仍为中文；英文基线/i18n 在后续 I1–I8 任务实现。
- 视觉脚本 token 期望值与 `assets/caomei-theme.css` 两处维护；修改品牌 token 时需同步脚本断言。
- 内联主题脚本若未来启用 CSP，需配置 hash/nonce。
