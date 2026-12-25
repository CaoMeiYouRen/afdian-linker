# 认证页桌面紧凑与暗色背景补丁（2026-12-25）

> 状态：**已完成**（代码与真实浏览器/a11y/视觉验证完成，独立 Review Gate Pass；按授权推送并监控 CI，不自动发布）。
> 触发：用户 2026-12-25 反馈登录/注册页桌面卡片偏大、暗色模式登录页硬编码浅色蓝紫渐变与黑色卡片不协调。
> 范围：仅认证页 UI（登录、注册、忘记密码、重置密码及共用 `AuthPageCard` 与 blank 布局控制区）；不改认证/订单/API 逻辑、不改 Auth0/OAuth 行为、不改文案、不改 `AGENTS.md`。

## 1. 改动摘要

### 桌面紧凑尺寸（移动端保持原有体验）

在 `assets/caomei-theme.css` 定义统一 `--app-auth-*` 尺寸 token，供 `components/auth-page-card.vue`、`pages/login.vue` 与 register/forgot-password/reset-password 共用，消除组件内重复尺寸与漂移；`@media (width <= 600px)` 覆盖回原有较宽松触控值：

| Token | 桌面 / 平板（> 600px） | 移动（≤ 600px） |
|:---|:---|:---|
| `--app-auth-card-max-width` | 460px | 100vw |
| `--app-auth-card-radius` | 16px | 0 |
| `--app-auth-header-padding` | 18px 20px | 16px 12px |
| `--app-auth-title-size` | 20px | 22px |
| `--app-auth-body-padding` | 0 20px | 0 12px |
| `--app-auth-body-gap` | 12px | 16px |
| `--app-auth-actions-padding` | 12px 20px 0 | 16px 12px 0 |
| `--app-auth-actions-gap` | 10px | 12px |
| `--app-auth-footer-padding` | 8px 20px 18px | 8px 12px 16px |
| `--app-auth-footer-gap` | 6px | 8px |
| `--app-auth-control-height` | 44px | 48px（控件视觉高度 46px 保持不变） |
| `--app-auth-button-height` | 46px | 44px |

实测卡片/按钮尺寸（1440×900，zh 浅色）：

- 登录：卡片 `600×387 → 460×343`，主按钮 `552×52 → 420×46`
- 注册（5 字段）：卡片 `600×656 → 460×588`，主按钮 `552×52 → 420×46`
- 忘记密码：卡片 `600×294 → 460×258`
- 重置密码：卡片 `600×383 → 460×339`
- 移动 390/320：卡片宽度 `374/304`、按钮高度 44、控件视觉高度 46 与改动前一致；`login-mobile` 浅色基线 0 diff。

### 暗色主题背景修复

- 消除 `pages/login.vue` 与 `components/auth-page-card.vue` 中硬编码的 `linear-gradient(135deg, #1976D2 0%, #764ba2 100%)`，改用 `var(--app-auth-background)`。
- 主题 token：
  - 浅色：`--app-auth-background: linear-gradient(135deg, #1976D2 0%, #764ba2 100%)`（保留品牌渐变，白字可读）
  - 显式暗色 `html.dark` / `html[data-theme="dark"]` 与 auto 系统暗色 `html:root[data-scheme="auto"]`（`prefers-color-scheme: dark`）：`linear-gradient(135deg, #0b1220 0%, #141a33 55%, #24143f 100%)`（各端点亮度 < 0.05）
- 暗色卡片使用抬高表面与描边阴影：`--app-auth-card-bg: color-mix(in srgb, var(--caomei-color-bg-elevated) 94%, transparent)`；`--app-auth-card-shadow: 0 0 0 1px rgb(148, 163, 184, 0.2), 0 20px 48px rgb(0, 0, 0, 0.55)`；移动端保持无阴影/无圆角全宽。
- blank 布局右上角语言切换器在认证页使用 `--app-auth-control-fg`（浅色 `#fff`、暗色 `var(--caomei-color-text)`），修复暗色认证背景上当前语言深色文字不可读；默认布局主色顶栏规则不变。

## 2. 验证与证据

- 质量门：`pnpm run typecheck`、`pnpm run lint`（0 error/0 warning）、`pnpm run lint:css`、`pnpm test`（37 文件/197 例）、`pnpm build` 全部通过。
- 对比度单测：`tests/unit/contrast.spec.ts` 新增认证页 token 门禁（无硬编码渐变、亮/显式暗/auto 暗三处背景、暗色端点亮度 < 0.05、卡片表面 token、460px 桌面宽度与移动端覆盖、语言切换器暗色前景对比度 ≥ 7）。
- a11y：`pnpm test:a11y` 68 次 axe 扫描 0 violations（含 light/dark × zh/en 矩阵与响应式检查）。
- 真实浏览器矩阵（`artifacts/ui-audit/auth-ui-2026-12-25-audit.json`）：4 路由（login/register/forgot-password/reset-password）× 5 视口（1440/1920/768/390/320）× 2 主题 × 2 语言 = 80 项全部通过：无横向溢出、无标签/标题截断、无 pageerror；卡片文字对比度最低 16.21、主按钮对比度最低 4.6；键盘焦点可见（语言切换器 `outline solid 2px`、输入框外壳 `box-shadow 2px + border`）；错误态显示「用户名不能为空」「密码不能为空」且无溢出；加载态 disabled + `aria-busy=true` + spinner、按钮高度 46px 无溢出；OAuth 登录按钮（en 暗色 460px 卡片）宽 420px、高 46px、无截断（Auth0 构建期未启用，行为未改）；auto + 系统暗色下背景/卡片 token 生效，移动 390/320 下保持 `shadow: none`、`radius: 0` 且无横向溢出。
- 视觉基线：首次比对仅 18 张认证相关基线差异（light zh/en 桌面登录/注册/忘记/重置 8 张 + dark zh/en 上述 4 页与 `login-mobile-dark` 共 10 张），其余 52 张及 `login-mobile`/`login-mobile-en` 浅色 2 张通过（0 diff）；逐项归因后仅更新受影响 18 张（浅色差异 bbox 仅在卡片区域；暗色因背景/卡片表面/语言切换器变化覆盖全视口；移动暗色为背景与表面变化），更新后 zh/en × light/dark 四矩阵连续两次 19/19 PASS（18 用例 + theme tokens）。
- 证据与对照截图：`artifacts/ui-audit/auth-ui-2026-12-25-audit.md`、`auth-ui-2026-12-25-audit.json`、`artifacts/ui-audit/screenshots/auth-ui-2026-12-25/`（改动前后对照与错误/加载/焦点/OAuth/auto 暗色/1920/320 状态）。
- 独立 Review Gate：Pass（2026-12-25；首轮发现移动 auto 暗色卡片阴影 blocker 与文档数字/状态 warning，修复并复审通过，无未关闭 blocker）。

## 3. 残余与后续

- 无新增依赖、无 API/鉴权/文案/数据模型变更、未自动发布。
- 认证页 `Auth0` 按钮因本地构建期未配置 `VITE_AUTH0_*` 未被启用（逻辑未改）；生产启用时沿用既有按钮样式与 `wrap`。
