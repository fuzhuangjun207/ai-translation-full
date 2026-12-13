# S01 最终验收证据（v16，仅补证据，未改业务代码）
基线 4e764e04033fe93e7a89bee84451d5aeee3327f0。本轮只追加日志与本报告。

## 自动测试（与真机分开，不代替真机）
环境 Node v24.22.1，Playwright Chromium headless。完整日志 test-log.txt v16段，全部 exit=0：
矩阵20/20、回归19/19、集成5/5、gap11/11、D4 PASS、夹具evil正确FAIL、smoke PASS、assets PASS。
剩余项自动覆盖：内存刷新不残留(final-test A)、错口令拒绝(gap3e+final)、加密换Key/空Key保留(final A+gap5)、导出不含Key/哈希/盐(gap2)、导入恢复(集成5)、存储不可用不误报(回归故障注入)、切后台模拟(visibility相关smoke/gap)。
故障注入/失败用例/修复对照：见 test-log.txt v4-v16段与 v*-fix.diff。

## 真机记录（原始，iPhone Safari 独立测试站，假Key，2026-12-13）
已验证：入口、服务商显示、会话保存、刷新仍在、关闭重开失效、加密保存刷新锁定、正确口令解锁回填、一键清除。对应版本 e50faa5/39dc3cf 记录于 IPHONE_SAFARI_TEST_PLAN.md。
待测（未完成，不宣布通过）：无痕模式、真实切后台恢复、内存模式真机、错口令真机、加密换Key真机、导出/导入真机。
945705e3f09ef44f33212b580f2282e58f1f8b0b9c8dec3de4857d4e9e17c076  source/key-store.js
a6252aefca9b2dca476b3d3fa0457111aa934f9b994af5f8a05b8388ba50fa51  source/pro-ai.js
ab9ee1ea53b5f978f9baec03da4c19c03fd0c0b50ab0c20ca84275bc7978725a  source/batch1.js
