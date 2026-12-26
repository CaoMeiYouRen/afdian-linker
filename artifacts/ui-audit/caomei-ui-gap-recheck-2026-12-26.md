# caomei-ui 上游缺口只读复测（2026-12-26）

- 复测版本：`package.json` 声明 `caomei-ui@^1.9.0`，`node_modules/caomei-ui/package.json` 实际安装 **1.9.0**。
- 复测方式：只读检查安装包组件源码/属性/样式与 `node_modules/caomei-ui/dist/` 产物，以及本仓页面用法；**未修改下游仓库、未引入 fork/桥接层、未运行 UI 变更**（2026-12-26 周 UI 审计已真实执行并 Pass、0 blocker，2 项 warning deferred）。
- 复测基线：`master` HEAD `44abacd`（本地，未 push；origin/master `7c02296`）；只读核对 `node_modules/caomei-ui` 与 `pages/`、`layouts/`。

## 1. 逐项结论

| 项 | 旧记录 | 本次 1.9.0 复测证据 | 结论/建议 |
|:---|:---|:---|:---|
| N2 `Switch loading` | 本地 `plans.vue` disabled+spinner 绕过 | `dist/components/switch/switch.js` props 仅 `disabled/required/value/name/id/label/modelValue`，无 `loading`；本仓 `pages/admin/plans.vue:109-121` 仍用 `row._enabling` 禁用 + `CaomeiProgressSpinner size="sm"`，样式 `.switch-spinner` 在 `:764` | **仍待上游**；现有本地绕过工作正常（本轮 axe/视觉/探针未发现回归），不扩大本仓实现 |
| N3 `Textarea counter` | 本地 `checkout.vue` 自带计数 | `dist/components/textarea/textarea.js` props 仅 `readonly/autocomplete/rows/resize/autoResize/placeholder/size/disabled/invalid/name/id/label/modelValue`，无 counter/showCount/maxlength prop；本仓 `pages/checkout.vue:102-115` 使用原生 `maxlength="200"` + `.remark-count`（`:384-389`） | **仍待上游**；本地计数保留，暂不封装桥接 |
| N4 `ProgressSpinner` 任意 size | 本地 CSS 变量覆盖 | `dist/components/progress-spinner/progress-spinner.js` props 仅 `size`（默认 `md`）、`strokeWidth`、`label`；样式提供 `sm/md/lg` 档位与 `--caomei-progress-spinner-size/stroke` 覆盖钩子；本仓 `auth0-callback.vue:7-13,127-132`、`orders/[id].vue:216`、`profile.vue:501`、`oauth-callback.vue:124`、`layouts/{default,blank}.vue` 使用 CSS 变量覆盖，工作正常 | **仍无任意 size prop，但 CSS 变量方案可用且无阻塞**；保留现状，待上游是否新增 size 档位/数值 prop |
| N10 Dialog busy | 文档 recipe/本地处理 | `dist/components/dialog/dialog.js` props 含 `title/description/size/closable/closeLabel/maximizable/maximizeLabel/restoreLabel/closeOnOverlay/closeOnEsc/modal/showHeader/breakpoints/zIndex/open`，无 `busy/loading/disabled`；本仓 `pages/admin/plans.vue:396-403` Dialog 内置关闭（X/遮罩/Esc）与页脚取消按钮仍可点，提交按钮使用 `submitLoading` loading | **仍待上游**；本轮 UI 审计 0 blocker，未观察实际缺陷；保持现有按钮 loading 用法，后续按需评估本地禁用关闭 |
| N11 Toast 去重 | 文档 recipe/本地处理 | `dist/composables/use-toast.js` 的 `createToastStore.add()` 每次都 `nextId()` 追加并按 `max` 截断，无 dedupe key；本仓页面/组件约 50 处 `toast.*` 调用未统一去重 | **仍待上游**；无本轮可见缺陷；后续可按需在调用侧做幂等或封装，不引入长期桥接层 |
| N13 reduced-motion | 旧记录称修复在 1.9.0 之后提交、待发布 | 安装包 1.9.0 中 63/105 个组件目录的 CSS 已包含 `@media (prefers-reduced-motion: reduce)`（如 Switch、ProgressSpinner 等）；旧记录所指“修复在 1.9.0 之后”的具体缺陷/提交无法在安装包或本仓文档中离线核对 | **部分覆盖；具体上游修复项待核**（待上游发布说明/新版本后复测）；本仓视觉脚本使用 `reducedMotion=reduce`，未见回归 |
| N7 DataTable | 旧记录称修复在 1.9.0 之后提交、待发布 | 安装包 1.9.0 `dist/components/data-table/data-table.js` 已含 `scrollable`/`scrollHeight`/`emptyText`/插槽等能力；旧记录所指具体缺陷与修复提交无法从安装包离线确认 | **待核**（待上游发布说明/新版本后复测）；本仓未添加 workaround，保持现状 |

## 2. 后续与边界

- 本仓结论：N2-1 等无 UI 代码改动；上述上游缺口均不构成本轮阻塞缺陷，不新增 fork/桥接、不改视觉基线。
- 待上游/待核项：N2/N3/N4/N10/N11、N13/N7（下游升级 `caomei-ui` 后按本表逐项复测）。
- 本报告不构成对上游仓库的修改或发布；不改下游仓库、不读取真实秘密/token。
