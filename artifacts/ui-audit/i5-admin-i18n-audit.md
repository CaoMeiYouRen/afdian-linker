# T3 Phase I5 后台页面 i18n 浏览器审计（2026-12-24）

- 范围：I5 后台 5 页（订单管理、方案管理、用户管理、验证码管理、Webhook 日志）文案/表格/弹窗/Toast/状态/渠道/日期货币本地化，复用 `useAppFormat` 与 `usePageSeo`。
- 环境：生产构建 `.output/server/index.mjs`，Chromium 1259；亮/暗 × zh-CN/en-US × 桌面 1440×900/移动 390×844；mock 管理员用户与后台数据，客户端路由访问。
- 结果（`/tmp/opencode/i5-audit.log`，`I5 AUDIT PASS`）：8 组场景全部通过；各页面标题/按钮/表头本地化（如 Admin / Sync Afdian orders / Plan Management / User Management / Verification Codes / Webhook Logs），订单状态 Paid 本地化，无横向溢出、无 pageerror/console error；桌面 20 张截图见 `screenshots/i5-*.png`，机器结果见 `i5-admin-i18n-audit.json`。
- 视觉基线：zh 浅/暗 18/18 仍 PASS diffPixels=0（后台页面中文文案与格式保持不变）。
