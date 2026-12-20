# afdian-linker 视觉基线与截图回归

> 这是 **caomei-ui 迁移前（Vuetify + PrimeVue 现状）** 的参考基线，用于后续逐页迁移时识别意外回归与记录已接受的有意视觉变化。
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
    ```

- 基线文件：`tests/visual/__screenshots__/*.png`；失败时的实际截图写入 `test-results/visual/*.actual.png`。
- 脚本通过 `playwright-core` 启动真实 Chromium；不会安装依赖。若默认 Chromium 不可用，可设置 `VISUAL_CHROMIUM_EXECUTABLE` 指向 Chromium/Chrome 可执行文件；`VISUAL_PORT` 可覆盖默认端口 `3103`。

## 覆盖范围（阶段 0 基线，共 18 张）

固定环境：Chromium headless、`1440×900`（`login-mobile` 为 `390×844`）、`deviceScaleFactor=1`、`locale=zh-CN`、`timezoneId=Asia/Shanghai`、`colorScheme=light`、`reducedMotion=reduce`；动画/过渡/光标在截图前通过注入样式与截图参数禁用；每张截图等待字体加载、网络空闲与连续两帧截图字节一致后落盘。

| 基线文件 | 页面/状态 | 覆盖说明 |
|:---|:---|:---|
| `login.png` | `/login` | 公开登录页（空白布局、表单/按钮/链接） |
| `login-mobile.png` | `/login`（390×844） | 登录页移动端基础布局 |
| `register.png` | `/register` | 注册页表单（tooltip/输入框/按钮） |
| `forgot-password.png` | `/forgot-password` | 找回密码页 |
| `reset-password.png` | `/reset-password?token=visual-token` | 重置密码页 |
| `about-public.png` | `/about`（未登录） | 公开关于页（布局顶栏未登录态） |
| `home.png` | `/`（管理员已登录） | 首页欢迎区与管理员/赞助入口（侧栏打开态） |
| `checkout.png` | `/checkout` | 赞助页（套餐卡片/表单） |
| `profile.png` | `/profile` | 个人资料卡片与操作按钮 |
| `orders.png` | `/orders` | 我的订单列表（Vuetify DataTable） |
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
- 登录后页面通过真实登录页触发客户端会话：`/api/auth/login` mock 返回成功、`/api/user/info` mock 返回管理员用户，随后通过侧栏真实点击进行客户端导航。因此页面渲染的是真实 Vuetify 页面，但业务数据是确定性的测试夹具，不代表生产数据。
- 等待登录成功 Toast（PrimeVue Toast life=3000ms）消失后才开始截图，避免 Toast 进入基线。
- **迁移期间维护约束**：脚本当前使用 Vuetify/PrimeVue 的 DOM 选择器与等待逻辑（`.v-navigation-drawer--active`、`.v-app-bar-nav-icon`、`button:has(.mdi-eye)`、`.v-dialog`、`.p-toast-message` 等）。S2/S3/S4/S5 迁移对应页面/布局时必须同步更新这些选择器与等待条件，S6 完成移除旧 UI 后脚本不得再依赖 `.v-*`/PrimeVue DOM，并重新验证基线可复现。

## 未覆盖边界（阶段 0 明确接受）

- 暗色主题、i18n/多语言文案（用户已裁定后置）；
- 除 `login-mobile` 外的移动端/平板视口；
- 除 `orders-dialog` 外的弹窗/下拉/Toast 展开态；
- 表单校验错误态、加载态、空数据态、分页/排序交互、hover/focus 态；
- 后台页面要求权限的真实服务端鉴权（脚本通过 mock 会话/数据渲染，不验证后端权限）；
- 其他浏览器（Firefox/WebKit）、真机触摸；
- 字体/环境差异：本基线在构建容器（含 `Noto Sans CJK` 与 `DejaVu` 字体）中采集；后续 CI/其他机器应固定同等字体环境（或使用同一容器镜像），否则可能产生亚像素/字体回退差异。

## 更新与回归纪律

1. 运行 `pnpm test:visual` 查看 diff（同时输出 `diffPixels` 与总像素）；
2. 对每条差异定位原因（预期迁移变化 vs 回归），检查真实页面/截图；
3. 预期变化经审查/记录后再运行 `pnpm test:visual:update`；
4. 更新后连续运行两次 `pnpm test:visual` 必须全 PASS（本阶段已实测 18/18、0 diff 连续两次）；
5. 不得用覆盖基线或放宽阈值掩盖回归；阈值（`maxDiffPixels=100`、单通道差 >16 计入差异）不得为让测试变绿而调整。

## 阶段 0 运行记录

- 构建：`pnpm build` 成功（构建产物 `.output/`，脚本运行的是最新构建，而非旧产物）；
- 基线采集：`node scripts/testing/visual-baseline.mjs --update`，18 张 PNG 写入 `tests/visual/__screenshots__/`；
- 复现校验：连续两次 `node scripts/testing/visual-baseline.mjs`，18/18 全部 PASS，`diffPixels=0`；
- 环境：Chromium 1259（`/root/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome`），Node `v26.13.1`，pnpm `11.28.5`。

## S1 运行记录（2026-12-21）

- S1 仅接入 caomei-ui 1.9.0 基座（模块/主题/Provider/共存隔离），不迁移页面；新增的 CSS token 与 Provider 不改变现有 Vuetify/PrimeVue 渲染。
- 重新 `pnpm build` 后运行 `node scripts/testing/visual-baseline.mjs`：18/18 PASS，全部 `diffPixels=0`，基线 PNG 未更新、脚本选择器未改。
- 生产 `.output` 与 dev server 真实 Chromium 验证：`/login` 无 `pageerror`/`console error`/404，caomei 主题 token 与 `.caomei-toast-viewport` 生效，PrimeVue 登录成功 Toast 仍正常显示。
