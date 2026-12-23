# i18n 英文文案人工审校清单（en-US）

> 日期：2026-12-24；适用基线：T3 Phase I i18n I1–I8b。
> 英文翻译初稿由 agent 生成，**尚待人工审校**；审校完成前不影响默认 `zh-CN` 行为，`/en` 文案以 `i18n/locales/en-US.json` 为准。

## 审校范围

- `i18n/locales/en-US.json` 全部 key（与 `zh-CN.json` 键集完全一致；`tests/unit/i18n-keys.spec.ts` 强制 parity）。
- 服务端镜像 `server/utils/i18n-messages.ts`（必须与 JSON 值同步；修改 JSON 后需同步更新并通过 `pnpm test` 的 `i18n-keys` 断言）。
- 覆盖面：`common/nav/theme/status/channel/meta/validation/errors/email/auth/index/about/checkout/orders/orderDetail/profile/admin`；含页面/后台/认证、API 错误与校验、邮件 4 个模板、Webhook 订单推送通知、主题与语言切换 aria 文案。

## 术语与语气约定（请确认）

| 中文/概念 | 建议英文 | 说明 |
|:---|:---|:---|
| 爱发电 | Afdian | 品牌名，不译；站点标题为 `Afdian Linker` |
| 方案 | plan | 后台 `admin.plans*` 与赞助页统一 |
| 赞助/支持 | support / Support | 页面动作可用 `Support Our Work`；按钮 `Support` 等保持简短 |
| 订单状态 | Pending / Paid / Failed / Expired | 与 `status.*` 及 API 状态一致 |
| 支付渠道 | Afdian / Alipay / WeChat | 渠道显示名见 `channel.*` |
| 用户角色 | Admin / User | 管理员/普通用户 |
| 管理员后台 | Admin（顶栏 `Admin`，页面标题按需 `Plan Management` 等） | 保持导航简短 |
| 邮箱验证 | verify email / Email verification | 邮件主题 `Verify your email`；动作 `Send verification email` |
| 重置密码 | reset password / Reset your password | 链接与邮件标题一致 |
| 初始密码 | initial password | 标记字段与提醒文案 |
| Webhook | Webhook | 保留英文；推送标题 `New order notification` |

## 逐项检查清单

- [ ] 语法、拼写、大小写与自然度（按钮/导航尽量简短，避免截断；移动端 390px 不溢出）。
- [ ] 占位符完整：`{value}`、`{count}`、`{title}`、`{username}`、`{amount}`、`{errors}`、`{language}`、`{mode}` 等与中文 key 对应，未遗漏/改名。
- [ ] 跨 key 一致性：同一动作/对象在认证页、校验、API 错误、邮件、后台使用相同术语。
- [ ] 长度与 UI：导航 `nav.*`、后台表头 `orders.*/admin.*`、按钮 `common.*/auth.*` 不造成英文页面换行/溢出（en 浅色 6 张基线已覆盖关键页面）。
- [ ] 错误语义：`errors.*` 与校验 `validation.*` 不泄露内部实现/上游响应；认证失败/防枚举文案保持模糊且与中文语义一致。
- [ ] 折扣：中文使用 `checkout.discount`（`"{value}折"`，如 `8.3折`）；英文使用 `checkout.discountPercent`，以 `getDiscountPercent` 将折数换算为实际优惠百分比（`Math.round((10-折数)*10)`，如 `8.3折` → `17% off`）；`en-US` 的 `checkout.discount` 仅作 `"{value}/10"` 兜底，请确认两类表述符合运营口径。
- [ ] 邮件模板：`email.*` 主题/称呼/正文/有效期（1 小时/30 分钟）/忽略提示语义一致；HTML 转义保持（用户名与 URL 已统一 `escapeHtml`）。
- [ ] Webhook 通知：`errors.WEBHOOK_*` 字段标签/状态（Paid / Unpaid/Failed）/金额（`¥{amount}`）符合运营预期。
- [ ] 无障碍标签：`nav.mainNavLabel`、`nav.toggleNav`、`common.switchLanguage`、`theme.currentLabel/toggleHint` 等。
- [ ] 审校后更新：修改 `i18n/locales/en-US.json` 并同步 `server/utils/i18n-messages.ts`；运行 `pnpm test`（含 `tests/unit/i18n-keys.spec.ts` 键值/镜像一致性）与 `pnpm typecheck`；如改动影响可见页面，重跑 en 视觉比对 `node scripts/testing/visual-baseline.mjs --locale=en --cases=login,home,checkout,orders,profile,admin-orders`。

## 已知残余与边界（供审校/后续决策）

- `/en` 路由前缀不会自动转发为服务端 `lang`；邮件/API 语言取自 query `lang|locale`、cookie `afdian_locale` 或 `Accept-Language`（未切语言且浏览器语言为中文时回退 `zh-CN`），已在 I7/I8 记录。
- 服务端 console 日志与 `server/utils/push.ts` 推送配置日志保持中文；`database.ts` 管理员种子昵称 `管理员` 属数据初始化，不参与 UI 文案门禁。
- `en` × 暗色、完整 18 页 en 视觉矩阵、axe/WCAG 全量自动化与对比度治理（浅色渠道标签/浅色 accent）按 T3 边界留 T4。
- 历史遗留 `errors.VALIDATION_ERROR` 尚无独立展示文案映射（前端使用 `message`/`issues`）；畸形 payload 的 Zod 默认文案兜底与 `/en` 前缀边界文档化列入后续小批次。
