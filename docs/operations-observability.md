# 性能预算与观测/审计日志基线（T4d）

> 日期：2026-12-24；适用版本：afdian-linker T4 完成后基线。
> 原则：默认不引入外部 APM/付费日志/监控服务；以本地可复现脚本、构建体积、健康检查、结构化审计日志和现有 `console` 运维日志为基线，外部服务后续按需评估。

## 1. 性能预算与复现方式

- 复现前提：`pnpm build` 生成 `.output/`，然后执行 `pnpm test:perf`（`scripts/testing/perf-budget.mjs`，本地 Chromium；默认本地执行；N2-3 起由每周定时（周一 02:00 CST）+ 手动 `browser-audit.yml` 在 CI 执行 a11y/perf/4 矩阵视觉并保留 14 天证据，不随 push/PR，控制浏览器成本；详见 [CI 成本方案](./plan/2026-12-29-n2-2-n2-3-ci-cost-plan.md)）。
- 基线输出：`artifacts/ui-audit/t4d-perf-budget.json`（每次运行输出最新指标与 PASS/FAIL；超预算退出码非 0）。
- 当前预算与 2026-12-24 基线：

| 指标 | 预算 | 当前基线 | 说明 |
|:---|:---|:---|:---|
| 客户端公共产物（不含 `.map`） | ≤ 4 MiB | 983,055 bytes | `.output/public` 总大小 |
| 最大 JS chunk | ≤ 600 KiB | 480,525 bytes | `_nuxt/*.js` 单文件（当前最大为 caomei-ui/应用公共块） |
| 最大 CSS chunk | ≤ 80 KiB | 50,185 bytes | `_nuxt/*.css` 单文件 |
| 公开 API p95（`/api/health`、`/api/auth/oauth-config`、`/api/auth/auth0-connections`） | ≤ 250 ms | 3.1–15.7 ms | 本地生产构建 19 次采样 p95（脚本断言 HTTP 200 与 body.statusCode=200；不同采样使用独立 X-Forwarded-For 避免本地限流） |
| 公开页面 TTFB | ≤ 800 ms | `/login` 481 ms、`/about` 69 ms | 浏览器 navigation timing（响应状态 200 校验） |
| 页面 DOMContentLoaded | ≤ 2500 ms | `/login` 688 ms、`/about` 264 ms | `/login`、`/about` |
| 页面 load | ≤ 3500 ms | `/login` 690 ms、`/about` 265 ms | 本地 Chromium，mock API，校验无 pageerror/console error |
| 页面 JS/CSS transfer | ≤ 2 MiB | `/login` 676,136 B、`/about` 644,769 B | performance resource transferSize |

- 预算调整规则：只有经过归因与审查后才可放宽；不要把基线直接更新为超预算值。`browser-audit.yml` 仅每周定时/手动运行，不随 push/PR；若实际成本/稳定性不达阈值则按 N2-3 放弃条件降级为本地脚本并登记。

## 2. 健康检查与关键运行指标

- `/api/health`：基础健康检查，返回服务状态与时间戳；`?deep=true` 会检查数据库连通性（`SELECT 1`）。
- 现有观测信号：
  - HTTP 状态码与 API 错误 `data.code`（稳定错误码，敏感信息不进入错误响应）。
  - 认证/限流：`server/middleware/0-limit.ts` 与 `server/utils/rate-limit.ts`（无 `REDIS_URL` 时进程内 LRU，多实例建议 Redis）。
  - 登录/注册/忘记密码失败与成功计数可从服务日志/审计中观察；服务端 `console.error/warn` 记录异常堆栈与上下文。
  - 数据库迁移状态：`pnpm db:migrate:status`（需要 `DATABASE_URL`；详见 T4a 迁移/备份演练文档）。
- 建议外部观测后续至少采集：请求量/延迟 p95/p99、5xx/429 比例、登录失败与限流触发、支付/同步失败、审计写入失败、队列/缓存错误。

## 3. 审计日志基线

- 写入入口：`server/utils/audit.ts` 的 `recordAuditLog(event, input)`；保存表 `afdian_audit_log`（actorId/targetUserId/action/metadata/ipAddress/userAgent/时间）。
- 已覆盖的管理员敏感操作（2026-12-24）：
  - `user.role.update`（角色变更）
  - `user.ban` / `user.unban`（封禁/解封，含 reason/expiresAt）
  - `plan.create` / `plan.update` / `plan.delete`（方案新增/删除；`plan.update` 的 `changedFields` 记录请求提交的字段名列表，非差异计算）
  - `order.expire`（批量过期订单，含 count）
  - `order.sync`（爱发电同步，含 page/per_page/count）
  - `verification_code.cleanup`（无效验证码清理，含 count）
- 日志脱敏（强制，代码级）：
  - `metadata` 递归清洗：键名匹配 `pass/password/passwd/passphrase/pwd（含 newPwd/pwdHash 等）|secret|token|cookie|authorization|authHeader|jwt|privateKey|apiKey/api_key|session|credential` 时替换为 `[redacted]`（`bypass`/`passed`/`passenger`/`compass` 等误伤词保留）；字符串超 512 字符截断并追加 `…`；数组最多 50 项、对象最多 50 键；嵌套深度上限 4；`Date` 转 ISO（无效日期 `[invalid-date]`）；函数等未知值标记 `[unsupported]`。
  - `action` 截断 100 字符；`userAgent` 截断 512 字符；IP 取 `x-forwarded-for` 首段或 `x-real-ip`。
  - `recordAuditLog` 不记录请求体原文、密码、token、Cookie、Authorization 或内部异常对象；管理员写操作审计为 **fail-closed**（与既有角色/封禁一致）：操作成功后若审计写入失败，请求会失败，客户端可重试；若后续改为 best-effort 需单独裁定。
- 测试基线：`tests/unit/audit-log.spec.ts`（脱敏/截断/深度/数组/IP/UA/空 event）；`tests/unit/admin-governance.spec.ts`、`tests/unit/admin-api-i18n.spec.ts`、`tests/integration/order-lifecycle.spec.ts`、`tests/unit/boundary-api-i18n.spec.ts` 断言关键操作调用审计。

## 4. 运维日志与安全约定

- 服务端 `console.*` 仅用于运维日志（保留中文/英文既有文案，不作为 API 响应），禁止打印密码、SMTP/OAuth/Auth0 密钥、Cookie、session token、API Key 或完整连接串；`scripts/migrations/backup-drill.mjs` 等工具已统一脱敏。
- 用户可见错误通过本地化 message + 稳定 `data.code` 返回，不直接回显上游响应体/堆栈。
- 生产建议：容器 stdout 日志集中采集并设置保留周期；审计表独立备份（随数据库备份）；根据合规需求追加脱敏/保留策略（当前默认不引入外部日志服务）。

## 5. 残余与待人工/后续项

- 外部 APM/集中日志/告警平台、真实流量压测与 p99 目标仍待用户裁定；浏览器/axe/视觉/性能回归已按 2026-12-29 授权接入每周定时（周一 02:00 CST）+ 手动 `browser-audit.yml`（不随 push/PR，成本/放弃条件见 [CI 成本方案](./plan/2026-12-29-n2-2-n2-3-ci-cost-plan.md)），真实首次 CI run 待 push 后验证。
- 审计留存周期、日志轮转与外部日志脱敏策略属于部署运维配置，需结合生产环境确定。
- 真实数据库备份/变更窗口（T4a 演练）、真实发版仍为人工/生产变更项，不在自动化范围内。
