# T4c 无障碍/对比度/响应式审计（2026-12-24）

- 范围：axe/WCAG 2.2 A/AA 自动化、对比度 token 矩阵、移动/平板真实浏览器交互验证；覆盖 zh-CN/en × light/dark 关键页面（登录、注册、找回/重置密码、公开/登录后关于、首页、赞助、个人中心、订单列表/详情/弹窗、后台订单/方案/用户/验证码/Webhook 日志，共 17 条路由）。
- 自动化脚本：新增 `scripts/testing/a11y-audit.mjs`（`pnpm test:a11y`，需先 `pnpm build`；仅本地运行，未加入 CI 以避免 Chromium 资源开销）。最小新增 devDependency：`axe-core@4.14.1`（MPL-2.0，脚本本地注入浏览器执行，不打入运行时产物；锁文件仅新增 axe-core 及必要依赖）。
- axe 结果（`/tmp/opencode/t4c-a11y5.log`，`PASS a11y/contrast/responsive audit (68 axe scans)`）：4 组环境（light/dark × zh/en）× 17 路由 = 68 次扫描，violations=0、pageErrors=0；机器结果 `artifacts/ui-audit/t4c-a11y-responsive-audit.json`。
- 对比度矩阵：`minRatio=4.60`（primary-foreground/primary 及 primary-solid/on-solid），所有 channel（alipay/wechat/stripe/paypal/applepay/afdian/patreon）与 success/warning/danger 实心色对白字 ≥4.5:1；修复语言切换器当前项对比度（改用 `--caomei-color-primary-foreground`）、首页欢迎用户名改用 `--caomei-color-primary-text`、成功/警告实心 token 调深（#2e7d32/#b45309）、浅色渠道品牌色统一到 AA 对比；密码显隐按钮点击目标从 16px 提升为 24px（WCAG 2.2 target-size）。
- 响应式/交互：mobile 390×844（light/zh-CN）与 tablet 768×1024（dark/en）真实浏览器验证登录空表单校验、登录后首页/赞助/订单/个人中心/后台订单无横向溢出、移动侧栏抽屉打开/关闭、订单详情弹窗打开/关闭，无 pageerror/console error；截图 `artifacts/ui-audit/screenshots/t4c-mobile-checkout-zh.png`、`t4c-tablet-orders-en-dark.png`。
- 视觉矩阵：维护 72 张基线（zh/en × light/dark × 18 页：新增 12 张 en 浅色与 18 张 en 暗色，其余为对比度/点击目标/标题变更归因更新），连续两次 4 组矩阵各 18/18 PASS、diffPixels=0（`/tmp/opencode/t4c-vis-*-pass1/2.log`）；既有 36 张 zh 浅/暗基线亦完成归因更新。
- 单元门禁：`tests/unit/contrast.spec.ts` 在 CI 校验渠道/实心色 token 与白字 ≥4.5:1，以及语言切换器/密码按钮 CSS 契约，防止对比度回退。
