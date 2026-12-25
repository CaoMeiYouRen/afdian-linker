# 认证页桌面紧凑与暗色背景 UI 审计（2026-12-25）

- 范围：`/login`、`/register`、`/forgot-password`、`/reset-password`（`AuthPageCard` 与 `login.vue` + `layouts/blank.vue` 控制区）；未改认证/API/Auth0/OAuth 逻辑与文案。
- 改动：
  - 桌面卡片 `max-width: 600px → 460px`；header padding `24px → 18px 20px`、标题 `22px → 20px`；表单左右 padding `24px → 20px`、字段 gap `16px → 12px`；输入/控件高度 `48px → 44px`（视觉 46px → 42px）；主按钮 `52px → 46px`；footer `12px 24px 24px → 8px 20px 18px`；移动端（≤600px）通过主题移动覆盖保持原有 48px 控件/44px 按钮/全宽卡片与 0 圆角无阴影。
  - 背景改为主题 token `--app-auth-background`：浅色保留品牌渐变 `#1976D2 → #764ba2`；暗色与 auto 系统暗色使用深色渐变 `#0b1220 → #141a33 → #24143f`；暗色卡片改用 `bg-elevated 94%` + 描边/深阴影；blank 布局语言切换器前景 token `--app-auth-control-fg`（暗色 `#f5f5f5`）。
- 尺寸对照（1440×900 zh 浅色，来自 `auth-ui-2026-12-25-audit.json` 的 `beforeAfter`）：
  - 登录 `600×387 → 460×343`（按钮 `552×52 → 420×46`）
  - 注册 `600×656 → 460×588`（按钮 `552×52 → 420×46`）
  - 忘记密码 `600×294 → 460×258`
  - 重置密码 `600×383 → 460×339`
  - 移动 390：登录 `374×351` 不变；320：注册 `304×620` 不变（无横向溢出、无标签截断）。
- 真实浏览器矩阵（Playwright Chromium，本地生产构建 127.0.0.1）：80 项（4 路由 × 1440/1920/768/390/320 × light/dark × zh/en）全部通过：`failedMatrices=0`、`clippedLabelEntries=0`、`overflowEntries=0`、`pageErrorEntries=0`；最低卡片文字对比度 16.21、主按钮对比度 4.6；错误态（空提交）显示校验消息且卡片 385px 无溢出；加载态 disabled + `aria-busy=true` + spinner、按钮高 46px；键盘焦点可见（语言切换器 outline 2px、输入框外壳 box-shadow 2px + 边框色）；OAuth 启用时 en 暗色按钮宽 420px 高 46px 无截断（卡片高 399px）；auto + 系统暗色下 `--app-auth-background` 与 `--app-auth-card-bg` 生效；移动 auto 暗色（390/320）同样 `shadow: none`、`radius: 0`、无横向溢出（`autoDark390/320`）。
- a11y：`pnpm test:a11y` 68 次 axe 扫描 0 violations；对比度单测新增认证页 token/尺寸门禁；`pnpm test` 37 文件/197 例通过。
- 视觉基线：受影响 18 张（zh/en × light/dark 的 login/register/forgot/reset 共 16 张 + `login-mobile-dark`/`login-mobile-en-dark` 2 张）经归因后更新，`login-mobile`/`login-mobile-en` 浅色 0 diff；四矩阵连续两次 19/19 PASS。最终基线相对上一版差异：浅色桌面 71,776–164,110 px（bbox 仅卡片区域）；暗色 1,051,868–1,182,385 px（背景/卡片/切换器全视口）；移动暗色 180,294–196,750 px。
- 截图（`artifacts/ui-audit/screenshots/auth-ui-2026-12-25/`，共 23 张）：
  - 前后对照：`before-login.png` / `after-login.png`、`before-login-dark.png` / `after-login-dark.png`、`before-login-en-dark.png` / `after-login-en-dark.png`、`before-login-mobile-dark.png` / `after-login-mobile-dark.png`、`before-register.png` / `after-register.png`、`before-register-en-dark.png` / `after-register-en-dark.png`
  - 其他页面/视口/状态：`after-forgot-1440-zh-dark.png`、`after-reset-1440-en-light.png`、`after-login-1920-en-dark.png`、`after-register-1920-zh-light.png`、`after-register-320-en-dark.png`、`state-login-focus-zh-light.png`、`state-login-error-zh-light.png`、`state-login-loading-zh-light.png`、`state-login-oauth-en-dark.png`、`state-login-auto-dark-zh.png`、`state-login-auto-dark-mobile.png`
- 机器结果：`artifacts/ui-audit/auth-ui-2026-12-25-audit.json`（80 矩阵明细、前后尺寸、状态、对比度、截图列表）。
- 未覆盖/残余：Auth0 因本地构建未配置 `VITE_AUTH0_*` 未显示（行为未改）；真实用户截图附件未入库，以改动前视觉基线 `before-*` 作为问题对照。
