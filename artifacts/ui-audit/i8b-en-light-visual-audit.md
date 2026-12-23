# T3 Phase I8b en 浅色视觉画线与真实浏览器审计（2026-12-24）

- 范围：I8b en 浅色关键页面 6 张视觉基线（`login`、`home`、`checkout`、`orders`、`profile`、`admin-orders`），以及英文路由/夹具/长文案的真实浏览器验证。
- 脚本与夹具：在 `scripts/testing/visual-baseline.mjs` 增加 `--cases=` 精确选择用例；`--locale=en` 时使用 `/en` 路由前缀、`afdian_locale=en` cookie、英文等待文本（登录/首页/赞助/订单/个人中心/后台订单），保留 zh 路径与选择器不变。
- 基线归因：6 张基线首次新增（`tests/visual/__screenshots__/{login,home,checkout,orders,profile,admin-orders}-en.png`），来源为 `/en` 路由下英文文案与 locale-aware 日期/货币/状态显示；不覆盖任何既有 36 张 zh 浅/暗基线，阈值未放宽。
- 视觉验证：
  - `node scripts/testing/visual-baseline.mjs --locale=en --cases=login,home,checkout,orders,profile,admin-orders --update` 生成 6 张 en 基线（`/tmp/opencode/i8b-en-update.log`）。
  - 连续两次比对 `node scripts/testing/visual-baseline.mjs --locale=en --cases=login,home,checkout,orders,profile,admin-orders`：6/6 PASS、`diffPixels=0`（`/tmp/opencode/i8b-en-compare1.log`、`/tmp/opencode/i8b-en-compare2.log`）。
- 真实浏览器审计（`/tmp/opencode/i8b-audit.log`，`I8B AUDIT PASS`）：生产 `.output/server/index.mjs` + Chromium 1259；`afdian_locale=en`，桌面 1440×900 与移动 390×844；真实登录流程进入 `/en`，检查 `/en`（Welcome to Afdian Linker）、`/en/checkout`（Support Our Work + 方案卡片 + `17% off` 折数换算）、`/en/orders`（My Orders + Paid）、`/en/profile`（Profile + Email）、`/en/admin/orders`（Recent Orders + Sync Afdian orders）；全部英文文案存在、无横向溢出、无 pageerror/console error。桌面截图存于 `artifacts/ui-audit/screenshots/i8b-*-en.png`，机器结果见 `i8b-en-light-visual-audit.json`。
- 说明：`en` 暗色与完整 18 页 en 矩阵按 T3 边界留 T4；zh 浅/暗 36 张基线在 I8b 后复跑保持 18/18 PASS（0 diff）；`change-password` 等未入基线页面由既有浏览器探针/MVP 范围覆盖。
