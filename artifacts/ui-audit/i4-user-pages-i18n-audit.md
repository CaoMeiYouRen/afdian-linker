# T3 Phase I4 用户页面 i18n 浏览器审计（2026-12-24）

- 范围：I4/I4b 用户页与布局（首页、关于、赞助、我的订单、订单详情、个人中心）、`useAppFormat` 的本地化日期/货币/渠道/状态、`layers/default` 导航与顶栏文案、页面 SEO（usePageSeo）。
- 环境：生产构建 `.output/server/index.mjs`，Chromium 1259；亮/暗、zh-CN/en-US、桌面 1440×900 与移动 390×844；mock 用户/方案/订单 API，客户端路由访问受保护页面。
- 结果（`/tmp/opencode/i4-audit.log`，`I4 AUDIT PASS`）：8 组场景全部通过；页面标题（zh/en）、订单状态（e.g. Paid）与渠道（Afdian）、货币本地化显示正确；无横向溢出、无 pageerror/console error。截图见 `screenshots/i4-*.png`，机器结果见 `i4-user-pages-i18n-audit.json`。
- 视觉基线：仅 `checkout.png`/`checkout-dark.png` 因金额由 `¥10` 改为 locale-aware `formatCurrency` 显示 `¥10.00` 重采；其余 zh 浅/暗 17 张 0 diff，并两次全量 18/18 PASS。
