# T4d 性能预算与观测/审计日志基线审计（2026-12-24）

- 范围：性能预算（构建体积/公开 API 延迟/公开页面加载）、观测运行说明、管理员审计覆盖与日志脱敏基线。
- 性能验证（`/tmp/opencode/t4d-perf3.log`，`PASS performance budget`）：`pnpm test:perf`（生产构建 `.output` + Chromium 本地 127.0.0.1）通过全部预算：public 983,055 B（≤4 MiB）、最大 JS 480,525 B（≤600 KiB）、最大 CSS 50,185 B（≤80 KiB）、公开 API p95 3.1–15.2 ms（≤250 ms，校验 HTTP/body 200）、`/login` TTFB 619/DCL 861/load 864 ms（资源 676,136 B）、`/about` TTFB 75/DCL 267/load 267 ms（资源 644,769 B），无 pageerror/console error；机器结果 `artifacts/ui-audit/t4d-perf-budget.json`。
- 审计/脱敏验证：`server/utils/audit.ts` 新增递归 `sanitizeAuditMetadata`（敏感键 redacted、字符串 512/数组 50/深度 4 截断）与 action/UA 截断；管理员方案 CRUD、超时订单、验证码清理、爱发电同步接入 `recordAuditLog`（原有角色/封禁保留）；`tests/unit/audit-log.spec.ts` 与既有集成测试断言脱敏与审计调用；`pnpm test` 37 文件/194 例通过。
- 文档：`docs/operations-observability.md` 记录预算表、复现方式、健康检查/限流/迁移状态观测、审计覆盖清单与脱敏规则、运维日志安全约定及残余待裁定项（外部 APM/集中日志/CI 性能门禁/生产窗口）。
- 未做/待人工：外部 APM/付费日志/告警、真实流量压测、生产日志轮转/保留、真实 DB 备份与发布窗口。
