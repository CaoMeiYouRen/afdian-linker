# T3 Phase I3 认证/公共页面 i18n 浏览器审计（2026-12-24）

- 范围：I2b 回调本地化（oauth-authorize/oauth-callback/email-verify-callback）、I3 认证与公共页面文案抽取（login/register/forgot-password/reset-password/change-password/email-verify/oauth-callback/auth0-callback）、语言切换器挂载（默认布局顶栏 + blank 布局右上角）。
- 环境：生产构建 `.output/server/index.mjs`，Chromium 1259，桌面 1440×900 与移动 390×844，亮色/暗色，zh-CN/en-US；中文/英文表单校验、按钮、标题与语言切换。
- 结果（`/tmp/opencode/i3-audit.log`，`T3 AUDIT PASS`）：8 组「亮/暗 × zh/en × 桌面/移动」认证页全部通过，无 pageerror/console error、无横向溢出；change-password 通过客户端路由鉴权后检查；语言切换点击菜单项后跳转 `/en/login`、写入 `afdian_locale=en`、`html lang=en-US`，刷新后仍为英文；截图见 `screenshots/i3-*.png`，机器结果见 `i3-auth-i18n-audit.json`。
- 说明：移动端默认布局在 <=600px 隐藏 `.app-title`，避免新增语言/主题按钮导致顶栏溢出；`/_i18n` 消息路由加入服务端鉴权放行，避免消息加载被重定向导致文案回退 `auth.*` 原始 key。
