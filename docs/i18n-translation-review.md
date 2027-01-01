# i18n 英文文案人工审校清单（en-US）

> 日期：2026-12-24（2027-01-01 执行审校检查）；适用基线：T3 Phase I i18n I1–I8b。
> 英文翻译初稿由 agent 生成；**用户 2026-12-31 要求完成英文版审查检查**，2027-01-01 已对照 `zh-CN.json` 与下方术语表完成检查并做最小修复（见「执行记录」）。
> **人工签署状态：未完成**——本轮为执行审校检查，未伪造人工审校者签署；如需人工最终签署/确认，仍需人工审校者执行。`/en` 文案以 `i18n/locales/en-US.json` 为准，默认 `zh-CN` 行为不变。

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

> 以下为执行审校检查核对结果（2027-01-01，用户 2026-12-31 要求）；勾选不代表人工审校者签署，人工签署状态见上。

- [x] 语法、拼写、大小写与自然度（按钮/导航尽量简短，避免截断；已修复 3 处登录页术语、1 处语法、1 处英式拼写、1 处分页校验语法与若干自然度表述）。
- [x] 占位符完整：`{value}`、`{count}`、`{title}`、`{username}`、`{amount}`、`{errors}`、`{language}`、`{mode}` 等与中文 key 对应，未遗漏/改名（脚本逐 key 比对一致）。
- [x] 跨 key 一致性：统一 `sign-in`/`sign-in page`（替换残留 `login page` 与 `third-party login`）；`common.remark` 与 `validation.remarkTooLong`/`WEBHOOK_REMARK` 统一为 `Remark`（`checkout.remark` 的「留言」保留 `Message`）。
- [x] 长度与 UI：导航、后台表头、按钮无新增溢出；受影响 en 关于页基线仅单行文案变化（diffPixels 2369/2421，bbox 仅该行），归因后更新并连续两次比对 PASS；checkout 折叠的支付说明改动不影响基线（diffPixels 0）。
- [x] 错误语义：`errors.*` 与 `validation.*` 不泄露内部实现/上游响应；认证失败/防枚举文案保持模糊且与中文语义一致（本轮未改语义）。
- [x] 折扣：确认中文 `checkout.discount`（`"{value}折"`）与英文 `checkout.discountPercent`（`"{value}% off"`，`getDiscountPercent` 换算）分工保持不变，`en-US` 的 `checkout.discount` 仅为 `"{value}/10"` 兜底；未改运营口径。
- [x] 邮件模板：`email.*` 主题/称呼/正文/有效期（1 小时/30 分钟）/忽略提示语义一致；补全 `verifyFallback` 的「地址栏」表述；HTML 转义未改。
- [x] Webhook 通知：`errors.WEBHOOK_*` 字段标签/状态（Paid / Unpaid/Failed）/金额（`¥{amount}`）符合运营预期；未改字段映射。
- [x] 无障碍标签：`nav.mainNavLabel`、`nav.toggleNav`、`common.switchLanguage`、`theme.currentLabel/toggleHint` 等与中文对应，未改键。
- [x] 审校后更新：修改 `i18n/locales/en-US.json` 并同步 `server/utils/i18n-messages.ts`；运行 `pnpm test`（含 `tests/unit/i18n-keys.spec.ts` 键值/镜像一致性）与 `pnpm typecheck`；en 视觉比对与归因更新见执行记录。

## 执行记录（2027-01-01，用户 2026-12-31 要求完成审查检查）

- 依据/边界：用户 2026-12-31 裁定「英文版审查检查后收尾」；仅做 en-US 翻译审校与最小文案修复，不改 zh-CN 源、不改功能/依赖/CI；不伪造人工签署（人工签署仍未完成）。
- 核对方法：脚本展开 `zh-CN.json`/`en-US.json` 全部 **535** key 并逐 key 对照（键集一致、无空值、占位符集合一致、无 CJK 残留、无双空格/异常空白）；人工逐条审阅全部 en-US 文案，并按术语表与跨 key 一致性检查；`tests/unit/i18n-keys.spec.ts` 验证 JSON 与服务端镜像一致、无硬编码中文。
- 修复清单（12 项，仅 en-US 与同步镜像/受影响测试）：

| key | 修改前 | 修改后 | 原因 |
|:---|:---|:---|:---|
| `about.feature5` | third-party login (Auth0) | third-party sign-in (Auth0) | 与全站 `sign-in` 术语一致 |
| `admin.cleanupDesc` | Cleaned {count} invalid code(s) | Cleaned {count} invalid verification code(s) | 与验证码术语一致 |
| `admin.syncDone` | Synced {count} order(s) | Sync complete; {count} order(s) updated | 补全中文「同步完成，更新了」语义 |
| `auth.change.forgotTooltip` | Go to Forgot Password page... | Go to the Forgot Password page... | 补冠词 |
| `checkout.note4` | You will be returned to this site after payment | You will be redirected back to this site after payment | 更自然且贴合中文「自动返回本站」 |
| `common.remark` | Message | Remark | 与「备注」及 `remarkTooLong`/`WEBHOOK_REMARK` 一致（`checkout.remark` 留言保留 Message） |
| `email.verifyFallback` | ...copy and paste it into your browser. | ...copy and paste the link above into the address bar of your browser. | 补全中文「上面的链接/浏览器地址栏」语义 |
| `errors.AUTH_LOGIN_FAILED_REDIRECT` | ...redirecting to the login page... | ...redirecting to the sign-in page... | 统一 `sign-in page` |
| `errors.AUTH_OAUTH_FAILED_REDIRECT` | ...redirecting to the login page... | ...redirecting to the sign-in page... | 统一 `sign-in page` |
| `errors.AUTH_THIRD_PARTY_FAILED_REDIRECT` | ...redirecting to the login page... | ...redirecting to the sign-in page... | 统一 `sign-in page` |
| `errors.AUTH_OAUTH_CANCELLED` | cancelled | canceled | en-US 拼写 |
| `validation.pageInvalid` | Page must be a number of at least 1 | Page must be a number greater than or equal to 1 | 语法自然度（同步 3 个单测断言） |

- 视觉归因：修改涉及可见文案的 en 关于页（`about.feature5`）；`about-public-en`/`about-en`/`about-public-en-dark`/`about-en-dark` 更新前 diffPixels 2369/2369/2421/2421，bbox 均为该功能列表单行（如 `(668,378)-(953,392)` / `(788,378)-(1073,392)`），属预期文案变化；`checkout-en`/`checkout-en-dark` diffPixels=0（`note4` 位于默认折叠的 `<details>` 内）。已仅更新上述 4 张 en 基线，更新后连续两次 `--locale=en --cases=about-public,about,checkout`（light/dark）均 3/3 PASS、diffPixels=0。
- 验证证据（本地，日志目录 `/tmp/opencode/n4-1-2027-01-01/`）：`vitest run` 受影响 4 文件/15 例通过；完整质量门 ESLint/Stylelint（无 `--fix`）、typecheck、Vitest（38 passed +1 skipped 文件 / 198 passed +4 skipped 用例）、build、lint-md 0 error 均通过；视觉更新前后日志 `visual-en-*-before.log`、`visual-en-*-update.log`、`visual-en-*-after1/2.log`。
- 已知内容观察（非翻译问题、未改）：`about.intro` 的「Nuxt 3」为 zh-CN 源已有历史表述（当前技术栈为 Nuxt 4），如需更新应同时修改 zh-CN 源并走视觉基线归因；人工审校签署仍待人工。

## 已知残余与边界（供审校/后续决策）

- `/en` 路由前缀不会自动转发为服务端 `lang`；邮件/API 语言取自 query `lang|locale`、cookie `afdian_locale` 或 `Accept-Language`（未切语言且浏览器语言为中文时回退 `zh-CN`），已在 I7/I8 记录。
- 服务端 console 日志与 `server/utils/push.ts` 推送配置日志保持中文；`database.ts` 管理员种子昵称 `管理员` 属数据初始化，不参与 UI 文案门禁。
- `en` × 暗色、完整 18 页 en 视觉矩阵、axe/WCAG 全量自动化与对比度治理（浅色渠道标签/浅色 accent）按 T3 边界留 T4。
- 历史遗留 `errors.VALIDATION_ERROR` 尚无独立展示文案映射（前端使用 `message`/`issues`）；畸形 payload 的 Zod 默认文案兜底与 `/en` 前缀边界文档化列入后续小批次。
