# afdian-linker 视觉基线与截图回归

> 本目录维护 caomei-ui 迁移的视觉基线：阶段 0 采集迁移前（Vuetify + PrimeVue）基线；S2 起登录页迁移为 caomei-ui（`login.png` / `login-mobile.png` 更新）；S3 迁移 register/forgot-password/reset-password（对应 3 张基线更新）；S4 迁移默认 AppShell 与用户页（13 张默认布局基线因布局/用户页迁移更新，5 张空白认证基线不变）；S5 迁移 5 个 admin 页面（5 张 admin 基线更新）；S6 移除 Vuetify/PrimeVue 旧栈（移除嵌套 `<v-app>` 后 13 张默认布局基线高度 1440×964→1440×900 归因更新，5 张认证基线保持 0 diff）。全部页面已为 caomei-ui，旧 UI 栈已移除。
> 迁移方案见 [docs/plan/2026-12-20-caomei-ui-migration-plan.md](../../docs/plan/2026-12-20-caomei-ui-migration-plan.md)；阶段与切片见 [docs/plan/todo.md](../../docs/plan/todo.md)。

## 入口与命令

- 比对基线（先构建再截图比对）：

    ```sh
    pnpm test:visual
    ```

- 更新基线（仅在有意视觉变更完成归因/审查后使用）：

    ```sh
    pnpm test:visual:update
    ```

- 跳过重新构建单独运行（迭代调查时；需先执行过 `pnpm build`）：

    ```sh
    node scripts/testing/visual-baseline.mjs
    node scripts/testing/visual-baseline.mjs --update
    node scripts/testing/visual-baseline.mjs --grep=login
    node scripts/testing/visual-baseline.mjs --theme=dark --grep=login
    node scripts/testing/visual-baseline.mjs --theme=dark --update
    ```

- 基线文件：`tests/visual/__screenshots__/*.png`（zh 浅色）、`*-dark.png`（zh 暗色）、`*-en.png`（en 浅色）、`*-en-dark.png`（en 暗色），共 72 张（18 页 × 4 矩阵）；`--locale=<locale>` 支持 `zh-CN`/`en`（非 `zh-CN` 时文件名加语言简称，如 `-en`，并使用 `/en` 路由、`afdian_locale` cookie 与英文等待文本）；`--cases=<a,b>` 可按精确用例名选择捕获；失败时的实际截图写入 `test-results/visual/*.actual.png`。
- 主题验收：脚本启动时会以 `auto` 模式分别在系统浅色/深色上下文断言 `--caomei-color-primary`（#1976d2 / #60a5fa）、`--caomei-color-primary-foreground`、`--caomei-radius-md`=4px、`--caomei-font-sans` 含 Roboto，确保品牌 token 在 auto 浅/暗场景都生效。
- 脚本通过 `playwright-core` 启动真实 Chromium；不会安装依赖。若默认 Chromium 不可用，可设置 `VISUAL_CHROMIUM_EXECUTABLE` 指向 Chromium/Chrome 可执行文件；`VISUAL_PORT` 可覆盖默认端口 `3103`。

## 覆盖范围（阶段 0 基线，共 18 张）

固定环境：Chromium headless、`1440×900`（`login-mobile` 为 `390×844`）、`deviceScaleFactor=1`、`locale=zh-CN`、`timezoneId=Asia/Shanghai`、`colorScheme=light`、`reducedMotion=reduce`；动画/过渡/光标在截图前通过注入样式与截图参数禁用；每张截图等待字体加载、网络空闲与连续两帧截图字节一致后落盘。

| 基线文件 | 页面/状态 | 覆盖说明 |
|:---|:---|:---|
| `login.png` | `/login` | **S2 后**公开登录页（caomei-ui Card/Form/Input/Password/Button，空白布局） |
| `login-mobile.png` | `/login`（390×844） | **S2 后**登录页移动端基础布局 |
| `register.png` | `/register` | **S3 后**注册页表单（caomei AuthPageCard/Form/Tooltip/Input/Password/Button） |
| `forgot-password.png` | `/forgot-password` | **S3 后**找回密码页（caomei 表单/按钮） |
| `reset-password.png` | `/reset-password?token=visual-token` | **S3 后**重置密码页（caomei 双密码表单） |
| `about-public.png` | `/about`（未登录） | 公开关于页（布局顶栏未登录态） |
| `home.png` | `/`（管理员已登录） | 首页欢迎区与管理员/赞助入口（侧栏打开态） |
| `checkout.png` | `/checkout` | 赞助页（套餐卡片/表单） |
| `profile.png` | `/profile` | 个人资料卡片与操作按钮 |
| `orders.png` | `/orders` | 我的订单列表（caomei DataTable） |
| `orders-dialog.png` | `/orders` 订单详情弹窗（视口截图） | 弹窗/表单只读字段/状态标签 |
| `order-detail.png` | `/orders/order-1` | 订单详情页 |
| `about.png` | `/about`（管理员已登录） | 关于页（默认布局/已登录侧栏） |
| `admin-orders.png` | `/admin/orders` | 后台订单表格/操作区 |
| `admin-plans.png` | `/admin/plans` | 后台方案表格 |
| `admin-users.png` | `/admin/users` | 后台用户表格 |
| `admin-verification-codes.png` | `/admin/verification-codes` | 后台验证码表格 |
| `admin-webhook-logs.png` | `/admin/webhook-logs` | 后台 Webhook 日志表格 |

### 数据与认证 mock 说明

- 脚本在浏览器上下文对 `**/api/**` 统一注册确定性 mock（包括 `auth0-connections`、`oauth-config`、用户、套餐、订单、验证码、Webhook 数据；固定日期 2026-01-01～04）；公开页 SSR 期间由服务端内部发起的请求不经过浏览器 route，由服务自身处理（未配置环境返回空/禁用状态）。
- 登录后页面通过真实登录页触发客户端会话：`/api/auth/login` mock 返回成功、`/api/user/info` mock 返回管理员用户，随后通过侧栏真实点击进行客户端导航。因此页面渲染的是真实 Nuxt 页面，但业务数据是确定性的测试夹具，不代表生产数据。
- 等待登录成功 caomei-ui Toast（`duration=3000ms`，`.caomei-toast` detached）消失后才开始截图，避免 Toast 进入基线。
- **迁移后维护约束**：全部页面使用语义选择器（`input[name="username"/"password"]`、`button` 登录、`.caomei-toast` detached 等待；S3 公共认证页按标题文本等待；默认布局 `.app-nav-toggle`/`.app-sidebar.is-open`/`a[href=...]`；订单弹窗/详情可访问按钮名与 `.caomei-dialog__content`；admin 页通过侧栏导航与文本等待截图）；不再依赖 `.v-*`/PrimeVue/`mdi-` DOM，也不再有 `.p-toast-message` 兼容等待；后续改动不得重新引入旧 UI 选择器。

## 未覆盖边界（阶段 0 明确接受）

- 暗色主题已按 T3 Phase D 补齐 18 张 zh-CN 基线；i18n zh/en 文案与 I8b 6 张 en 浅色基线已完成；`en` × 暗色与完整 18 页 en 矩阵、自动/手动切换/对比度与 320×640 等更窄视口留 T4；
- 除 `login-mobile` 外的移动端/平板视口；
- 除 `orders-dialog` 外的弹窗/下拉/Toast 展开态；
- 表单校验错误态、加载态、空数据态、分页/排序交互、hover/focus 态；
- 后台页面要求权限的真实服务端鉴权（脚本通过 mock 会话/数据渲染，不验证后端权限）；
- 其他浏览器（Firefox/WebKit）、真机触摸；
- 字体/环境差异：本基线在构建容器（含 `Noto Sans CJK` 与 `DejaVu` 字体）中采集；后续 CI/其他机器应固定同等字体环境（或使用同一容器镜像），否则可能产生亚像素/字体回退差异。

## T3 Phase D 暗色基线（2026-12-23）

- 运行方式：`pnpm build` 后执行 `node scripts/testing/visual-baseline.mjs --theme=dark`（比对）、`--update`（归因更新）；脚本以 `colorScheme=dark` + cookie `afdian_theme=dark` 采集显式暗色页面，文件名追加 `-dark`，共 18 张：
    - 公开/认证：`login-dark.png`、`login-mobile-dark.png`、`register-dark.png`、`forgot-password-dark.png`、`reset-password-dark.png`、`about-public-dark.png`
    - 登录后：`home-dark.png`、`checkout-dark.png`、`profile-dark.png`、`orders-dark.png`、`orders-dialog-dark.png`、`order-detail-dark.png`、`about-dark.png`
    - 后台：`admin-orders-dark.png`、`admin-plans-dark.png`、`admin-users-dark.png`、`admin-verification-codes-dark.png`、`admin-webhook-logs-dark.png`
- 浅色基线仍为上述 18 张同名 `.png`；暗色基线按 D4b/D4c 分 9+9 更新，更新后连续两次全量比对 PASS。
- 已知残余：浅色渠道标签白字在 wechat/patreon/afdian/alipay 品牌色上未达 WCAG AA 4.5:1，浅色 accent token `success/bg`、`warning/bg` 亦低于 3:1（既有问题，留 T4 对比度治理）；`change-password.vue` 仍不在 18 张基线内，由真实浏览器探针覆盖。

## 更新与回归纪律

1. 运行 `pnpm test:visual` 查看 diff（同时输出 `diffPixels` 与总像素）；
2. 对每条差异定位原因（预期迁移变化 vs 回归），检查真实页面/截图；
3. 预期变化经审查/记录后再运行 `pnpm test:visual:update`；
4. 更新后连续运行两次 `pnpm test:visual` 必须全 PASS（本阶段已实测 18/18、0 diff 连续两次）；
5. 不得用覆盖基线或放宽阈值掩盖回归；阈值（`maxDiffPixels=100`、单通道差 >16 计入差异）不得为让测试变绿而调整。

## 2026-12-25 认证页紧凑与暗色背景补丁

- 变动：桌面认证卡片与控件收紧（460px 卡片、20px 标题、44px 控件、46px 主按钮），移动端通过主题移动 token 保持原有尺寸；认证背景改用 `--app-auth-background` 亮/暗/auto 主题 token，暗色卡片使用抬高表面与描边阴影；blank 布局语言切换器暗色前景修复。
- 基线更新：仅更新受影响 18 张（`login`/`register`/`forgot-password`/`reset-password` 的 zh/en × light/dark 共 16 张 + `login-mobile-dark`/`login-mobile-en-dark` 2 张）；`login-mobile`/`login-mobile-en` 浅色保持 0 diff。
- 归因：浅色桌面差异像素 71,776–164,110（bbox 仅卡片区域）；暗色 1,051,868–1,182,385（背景、卡片表面与语言切换器全视口）；移动暗色 180,294–196,750。更新后 zh/en × light/dark 四矩阵连续两次 19/19 PASS（18 用例 + theme tokens）。
- 证据：`artifacts/ui-audit/auth-ui-2026-12-25-audit.md`、`artifacts/ui-audit/screenshots/auth-ui-2026-12-25/`；方案记录见 [2026-12-25-auth-ui-compact-dark-patch.md](../../docs/plan/2026-12-25-auth-ui-compact-dark-patch.md)。

## 阶段 0 运行记录

- 构建：`pnpm build` 成功（构建产物 `.output/`，脚本运行的是最新构建，而非旧产物）；
- 基线采集：`node scripts/testing/visual-baseline.mjs --update`，18 张 PNG 写入 `tests/visual/__screenshots__/`；
- 复现校验：连续两次 `node scripts/testing/visual-baseline.mjs`，18/18 全部 PASS，`diffPixels=0`；
- 环境：Chromium 1259（`/root/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome`），Node `v26.13.1`，pnpm `11.28.5`。

## S1 运行记录（2026-12-21）

- S1 仅接入 caomei-ui 1.9.0 基座（模块/主题/Provider/共存隔离），不迁移页面；新增的 CSS token 与 Provider 不改变现有 Vuetify/PrimeVue 渲染。
- 重新 `pnpm build` 后运行 `node scripts/testing/visual-baseline.mjs`：18/18 PASS，全部 `diffPixels=0`，基线 PNG 未更新、脚本选择器未改。
- 生产 `.output` 与 dev server 真实 Chromium 验证：`/login` 无 `pageerror`/`console error`/404，caomei 主题 token 与 `.caomei-toast-viewport` 生效，PrimeVue 登录成功 Toast 仍正常显示。

## S2 运行记录（2026-12-21）

- S2 迁移登录页与 blank 布局为 caomei-ui；先运行未更新比对，仅 `login` / `login-mobile` 超出阈值，其余 16 张通过（其中 `orders-dialog` 96px ≤ 100px 阈值，未更新基线）。
- 仅更新登录页相关基线：`node scripts/testing/visual-baseline.mjs --grep=login --update`，只改写 `login.png`、`login-mobile.png`；未更新其他页面基线。
- 差异归因（相对 S2 前基线）：`login.png` 109,640 / 1,296,000 px（8.46%），包围盒 `(419,204)-(1020,697)`，仅登录卡片区域；`login-mobile.png` 78,867 / 329,160 px（23.96%），包围盒 `(8,196)-(381,647)`，仅卡片区域；页面渐变背景与视口不变。归因于 Vuetify → caomei 登录卡片/表单标签/输入圆角/密码组件/按钮/图标/Toast 的预期变化。
- `orders-dialog` 的 96px 差异：仅状态 `v-chip`（支付成功）上下各 1 行背景像素（芯片高度 26px→24px），来自本次构建 CSS chunk 顺序对 Vuetify `.v-field .v-chip` 与 `.v-chip--size-small` 等高特异性规则的排序变化；芯片文字/位置不变，阈值内通过且未更新基线；S4/S6 迁移该页时自然消除。
- 更新后连续两次全量 `node scripts/testing/visual-baseline.mjs`：18/18 PASS；`login` / `login-mobile` 及其余 15 张为 `diffPixels=0`，`orders-dialog` 为 96px（阈值内）。
- 真实浏览器交互验证（生产 `.output`、Chromium 1259）：空表单必填错误、部分填写校验、错误清除、密码显隐、回车提交、loading（`aria-busy`/disabled/spinner）、caomei Toast success/warning/danger、跳转 `/` 与 `/change-password`、401 失败停留并复位、OAuth 条件按钮；1280×720/768×1024/390×844/320×640 无横向溢出；各流程无 `pageerror`，成功流程/生产探针无 `console.error`（401 失败流程保留既有 `console.error(error)` 日志）。dev server `/login` 200，无错误/404，主色 `#1976D2`。

## S3 运行记录（2026-12-21）

- S3 迁移 7 个认证页面（register/forgot-password/reset-password/change-password/email-verify/oauth-callback/auth0-callback）与新增 `components/auth-page-card.vue`；先运行未更新比对，仅 `register` / `forgot-password` / `reset-password` 超阈值，其余 15 张通过（`orders-dialog` 96px ≤100px 阈值，未更新）。
- 仅更新 3 张认证页基线：执行 `--grep=password --update`（forgot/reset）与 `--grep=register --update`（register）；未更新其他页面基线。
- 差异归因（相对 S3 前基线）：`register.png` 164,295 / 1,296,000 px（12.68%），bbox `(419,81)-(1020,820)`；`forgot-password.png` 103,825 / 1,296,000 px（8.01%），bbox `(419,267)-(1020,634)`；`reset-password.png` 136,473 / 1,296,000 px（10.53%），bbox `(419,228)-(1020,673)`；三者均仅覆盖卡片区域且页面渐变背景/1440×900 视口不变，归因于 Vuetify → caomei 卡片/表单标签/输入/密码组件/按钮/图标与 reset 卡片宽度（800→600）的预期变化。
- 更新后连续两次全量运行 `node scripts/testing/visual-baseline.mjs`：18/18 PASS；`orders-dialog` 仍为 96px（阈值内未更新）；其他 17 张 diffPixels=0（含 S2 登录基线）。
- 真实浏览器交互验证（生产 `.output`、Chromium 1259，`/tmp/opencode/s3-auth-interaction2.log`）：register 校验/tooltip/loading/success+失败 Toast/API 请求体；forgot/reset/change-password 校验/请求体/Toast/跳转；email-verify/OAuth/Auth0 回调成功与失败分支/定时跳转；1280×720/768×1024/390×844/320×640 公开认证页无横向溢出，390×844 change-password 与回调页无横向溢出；所有流程无 `pageerror`，register/forgot/reset 成功与常规流程无 `console.error`（register 失败分支保留既有日志）；change-password/OAuth/Auth0 流程未单独断言 console，仅断言 pageerror/DOM/Toast。

## S4 运行记录（2026-12-21）

- S4 迁移默认 AppShell 与 6 个用户页（index/about/checkout/orders/orders[id]/profile），并同步视觉脚本默认布局/订单交互选择器。
- 更新前仅 5 张空白布局认证基线（login/register/forgot/reset/login-mobile）diffPixels=0；其余 13 张默认布局基线全部变化：页面尺寸 1440×958→1440×964（新 AppShell 64px 顶栏 + 内部 v-app 900px），`orders-dialog` 维持 1440×900。
- 归因（相对 S4 前基线，overlap diff 统计）：用户/布局页 about-public 149,619px(10.85%)、home 145,993(10.58%)、checkout 199,896(14.49%)、profile 132,514(9.61%)、orders 134,803(9.77%)、about 156,772(11.36%)、orders-dialog 1,069,513(82.52%)；order-detail 经复审修复嵌套路由高亮后最终为 125,356(9.09%，高亮增量 9,064px bbox 8,127-230,167)；admin 页仅布局变化：admin-orders 159,077(11.53%)、admin-plans 151,145(10.96%)、admin-users 135,950(9.85%)、admin-verification-codes 145,584(10.55%)、admin-webhook-logs 123,853(8.98%)。桌面端侧栏默认收起，基线截图在脚本点击 `.app-nav-toggle` 展开后采集；`app.vue` 仍含 v-app/PrimeVue Toast，S6 移除后需重新基线。
- 仅更新上述 13 张基线；更新后连续两次全量 `node scripts/testing/visual-baseline.mjs`：18/18 PASS（`/tmp/opencode/s4-final-visual1c.log`、`s4-final-visual2c.log`）。admin 基线仅反映 S4 布局变化，S5 迁移页面内容后再更新。
- 真实浏览器交互验证（生产 `.output`、Chromium 1259，`/tmp/opencode/s4-app-interaction.log`）：AppShell/侧栏/管理员导航、首页、关于、公共 about/登录入口、赞助方案选择/留言计数/创建订单/window.open/订单详情、订单 DataTable 排序请求/弹窗/跳转、个人中心昵称/邮箱弹窗/验证邮件/修改密码（含修改后 UI 刷新断言）、退出登录 Toast/跳转；390×844 首页/赞助/订单/个人中心/关于无横向溢出；`pageErrors=[]`、`consoleErrors=[]`。

## S5 运行记录（2026-12-21）

- S5 迁移 5 个 admin 页面（orders/plans/users/verification-codes/webhook-logs）并补 profile 修改后 UI 刷新；更新前仅这 5 张 admin 基线超阈值，其余 13 张 0 diff。
- 仅执行 `--grep=admin --update` 更新 5 张基线：admin-orders 60,195px(4.34%) bbox (288,81)-(1391,480)；admin-plans 47,653px(3.43%) bbox (287,81)-(1391,497)；admin-users 29,201px(2.10%) bbox (287,81)-(1391,415)；admin-verification-codes 44,926px(3.24%) bbox (287,81)-(1391,432)；admin-webhook-logs 15,172px(1.09%) bbox (288,81)-(1391,312)。归因均为 Vuetify admin 列表/弹窗/表单/开关/选择器 → caomei 组件与统一 admin 页面布局的预期变化。
- 更新后连续两次全量 `node scripts/testing/visual-baseline.mjs`：18/18 PASS（复审对齐可排序列后最终日志 `/tmp/opencode/s5-final-visual1b.log`、`s5-final-visual2b.log`；admin-orders/admin-plans 因表头排序图标微调后最终归因 60,133/4.33% 与 47,670/3.43%）。
- 真实浏览器交互验证（生产 `.output`、Chromium 1259，`/tmp/opencode/s5-admin-interaction.log`）：admin orders 同步/超时/刷新/详情弹窗/跳转；admin plans 开关 PUT/新增 Select+POST/编辑 PUT/删除 DELETE；admin users DataTable 第 2 页 `page=2` 翻页；verification-codes 清理 POST；webhook-logs payload 弹窗；390×844 订单详情无横向溢出；`pageErrors=[]`、`consoleErrors=[]`。

## S6 运行记录（2026-12-21）

- S6 移除 Vuetify/PrimeVue/`@mdi/font`/`primeicons` 依赖、`plugins/vuetify.ts`、`modules/caomei-ui-coexistence.ts` 及其单测、`assets/responsive.scss`，并从 `nuxt.config.ts`/`app.vue`/视觉脚本移除旧栈配置与等待；新增 `assets/base.css` 基础重置（含表单控件 `font: inherit` 以恢复密码显隐图标字体尺寸）。
- 更新前比对（`/tmp/opencode/s6-visual-before-update2.log`）：5 张认证基线 `login`/`login-mobile`/`register`/`forgot-password`/`reset-password` 均 0 diff；13 张默认布局基线因移除嵌套 `<v-app>` 页面高度 1440×964→1440×900，`orders-dialog` 另有 6,640 px 弹窗区域差异（bbox `(242,64)-(1437,315)`，根重置后弹窗定位/遮罩尺寸调整）。归因：移除旧 UI 栈嵌套布局高度 + 弹窗/根布局尺寸调整，属预期变化。
- 全量 `--update` 重采 18 张，但仅 13 张默认布局基线内容变化（5 张认证 PNG 字节未变、0 diff）；连续两次全量 `node scripts/testing/visual-baseline.mjs`：18/18 PASS、全部 `diffPixels=0`（`/tmp/opencode/s6-final-visual1.log`、`s6-final-visual2.log`），阈值未放宽。
- 真实浏览器回归（生产 `.output`、Chromium 1259）：S3 认证探针（`/tmp/opencode/s6-final-s3-auth-interaction.mjs.log`）、S4 应用壳/用户页探针（`s6-final-s4-app-interaction.mjs.log`，`pageErrors=[]`/`consoleErrors=[]`）、S5 后台探针（`s6-final-s5-admin-interaction.mjs.log`，`pageErrors=[]`/`consoleErrors=[]`）全部 PASS。
- 质量门：`pnpm install --frozen-lockfile`、lint、typecheck、test（10 文件/54 例）、build（`/tmp/opencode/s6-build2.log`）、stylelint、lint-md/链接、`git diff --check` 通过。

## T3 Phase D2b 浅色基线归因更新（2026-12-23）

- 变更来源：D1 主题基础设施（`caomeiUI.darkMode: 'class'`、首屏主题脚本、`ThemeToggle` 组件）、D2a 布局与认证页暗色适配（`layouts/default.vue` 顶栏加入 `ThemeToggle`、`layouts/blank.vue` 右上角 fixed `ThemeToggle`、`components/auth-page-card.vue` 卡片背景/阴影改用语义 token/`--caomei-shadow-md`、`pages/login.vue` 卡片/OAuth 按钮/次要链接改用 `--caomei-color-primary`/`primary-foreground`/`primary-text`、`pages/change-password.vue` 卡片/链接同口径、默认布局背景 `#f5f7fb`→`--caomei-color-bg-elevated`、侧栏 `#fff`→`--caomei-color-bg`、header 文字/hover 改用 `primary-foreground`）。
- 更新前差异（未更新比对，`/tmp/opencode/d2a-visual-before.log`）：
  - 默认布局 13 页：各约 132–135px，均集中在顶栏新增 36px 主题切换图标按钮区域（另有布局背景 token 对齐的极小像素变化）。
  - 认证页：`login` 2,486px、`register` 2,661px、`forgot-password` 1,950px、`reset-password` 2,126px、`login-mobile` 1,135px，覆盖右上角主题切换按钮、卡片背景/阴影 token 及登录页 OAuth 按钮/次要链接颜色由固定值改为语义 token 后的预期变化。
- 归因更新：18 张浅色 PNG 分 3 个子提交更新（默认布局 7 张 + 6 张、认证页 5 张）；未修改阈值（`maxDiffPixels=100`、`channelThreshold=16`）。`change-password.vue` 不在现有 18 张基线页面列表内，其浅/暗验证在 D4 真实浏览器证据中补充。
- 验证：更新后连续两次 `node scripts/testing/visual-baseline.mjs`：18/18 PASS（第一次 `admin-verification-codes` 3px ≤100 阈值，其余 0px；第二次全部 0px；日志 `d2b-visual-compare1.log`、`d2b-visual-compare2.log`）。


## T3 Phase I i18n 基础与 zh 基线重采（2026-12-23）

- 引入 `@nuxtjs/i18n@10.8.0` 后，`app.vue` 通过 `useLocaleHead` 输出 `<html lang="zh-CN" dir="ltr">`；浏览器会因此切换 CJK 字体回退与字形渲染，导致全部 18 张浅色与 18 张暗色 zh-CN 页面截图出现像素差（非布局/组件回归）。
- 已执行 `node scripts/testing/visual-baseline.mjs --update` 与 `--theme=dark --update` 重采 36 张 zh 基线（分 4 个提交，每提交 9 个 PNG，阈值未放宽）；更新后浅色/暗色各连续两次 18/18 PASS、diffPixels=0。
- 语言切换器组件 `components/language-switcher.vue` 已创建，待页面文案抽取（I3–I5）与基线归因时再挂载到布局；英文基线（I8b）尚未生成。

## T3 Phase I3 认证/公共页与语言切换基线更新（2026-12-24）

- I3 挂载 `LanguageSwitcher`（默认布局顶栏 + blank 布局右上角），认证/公共页中英文文案已抽取；页面会展示语言切换器，且移动端默认布局隐藏标题防溢出。
- 因新增语言切换器与控制布局，18 张浅色 + 18 张暗色 zh 基线再次变化；已 `--update` 重采并连续两次 18/18 PASS、diffPixels=0（4 个基线提交各 9 文件，阈值未放宽）。英文 6 张基线（I8b）仍待后续批次。


## T3 Phase I4 用户页/布局与 checkout 基线更新（2026-12-24）

- I4 抽取默认布局导航/顶栏与首页/关于/赞助/订单/订单详情/个人中心文案，新增 `useAppFormat`（日期/货币按 locale 与 `Asia/Shanghai` 时区、渠道/状态本地化）。
- 视觉影响仅 `pages/checkout.vue` 的金额从固定 `¥10` 改为 `formatCurrency` 的 `¥10.00`（zh/en 正确本地化）；已归因更新 `checkout.png` 与 `checkout-dark.png`，其余 17 张未变；更新后浅/暗各连续两次 18/18 PASS、0 diff。


## T3 Phase I5 后台页本地化（2026-12-24）

- I5 抽取后台 5 页（admin/orders、admin/plans、admin/users、admin/verification-codes、admin/webhook-logs）文案/表头/弹窗/Toast，并改为 `useAppFormat` 的本地化日期/货币/状态/渠道与 `usePageSeo`。
- 后台中文文案与格式与改造前一致：34 张既有 zh 浅/暗基线经复跑保持 18/18 PASS、diffPixels=0，未更新基线；英文后台页面由浏览器审计覆盖（见 `artifacts/ui-audit/i5-admin-i18n-audit.*`）。


## T3 Phase I8b en 浅色基线（2026-12-24）

- 脚本 `--locale=en` 使用 `/en` 路由前缀、`afdian_locale=en` cookie 与英文等待文本（登录/首页/赞助/订单/个人中心/后台订单），新增 `--cases=login,home,checkout,orders,profile,admin-orders --update` 精确生成 6 张 en 浅色基线（`login-en.png`、`home-en.png`、`checkout-en.png`、`orders-en.png`、`profile-en.png`、`admin-orders-en.png`），未改动既有 36 张 zh 浅/暗基线。
- 归因：英文文案、locale-aware 日期/货币/订单状态显示与语言切换器在英文路由下的预期渲染；基线首次建立（无旧 en 基线可 diff）。更新后连续两次 `--locale=en --cases=...` 比对 6/6 PASS、`diffPixels=0`（日志 `/tmp/opencode/i8b-en-compare1.log`、`i8b-en-compare2.log`）；zh 浅/暗 36 张复跑保持 18/18 PASS、0 diff。
- 真实浏览器审计（生产 `.output`、桌面 1440×900 + 移动 390×844，`/tmp/opencode/i8b-audit.log`）：6 个英文页面文案、无横向溢出、无 pageerror/console error；证据 `artifacts/ui-audit/i8b-en-light-visual-audit.md/.json` 与 `screenshots/i8b-*-en.png`。
- en 暗色与完整 en 18 页矩阵按 T3 边界留 T4；英文翻译人工审校清单见 [docs/i18n-translation-review.md](../../docs/i18n-translation-review.md)。


## T4c 完整视觉矩阵与无障碍/响应式（2026-12-24）

- 矩阵：zh-CN/en × light/dark × 18 页，共 72 张基线；T4c 新增 12 张 en 浅色（补齐 18 页）与 18 张 en 暗色，并对 42 张既有 zh 浅/暗基线做归因更新（语言切换器当前项使用主色前景色、欢迎用户名主色文本色、成功/警告实心 token 调深 #2e7d32/#b45309、浅色渠道品牌色统一 AA 对比、密码显隐按钮点击目标 16→24px）；阈值未放宽。
- 验证：`zh-light`、`zh-dark`、`en-light`、`en-dark` 四组各连续两次 18/18 PASS、diffPixels=0（日志 `/tmp/opencode/t4c-vis-*-pass1/2.log`）。
- 无障碍/响应式：`pnpm test:a11y`（`scripts/testing/a11y-audit.mjs`，需先 `pnpm build`，本地执行）完成 68 次 axe WCAG 2.2 A/AA 扫描（0 violations）、token 对比度矩阵（最小 4.60）与 mobile 390×844/tablet 768×1024 交互/无溢出/无浏览器错误验证；证据 `artifacts/ui-audit/t4c-a11y-responsive-audit.md/.json` 与 `screenshots/t4c-*.png`；CI 门禁为 `tests/unit/contrast.spec.ts`。
