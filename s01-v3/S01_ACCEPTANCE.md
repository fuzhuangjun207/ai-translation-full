# S01 第二版复核后修复（已修改待测试，等待独立复核，不宣布通过）
未推送/未部署/未改线上/未进S02。本轮只处理复核3项，源码 source/ 与 v2 相同，未扩整改范围。

## 1 Playwright 可移植
- 删除 tests 中全部开发机绝对路径（grep /home/ = NONE，见 test-log）。
- 新增 tests/playwright-loader.cjs：PLAYWRIGHT_PATH 环境变量 → 本地 playwright → @playwright/test → NODE_PATH；找不到时打印安装命令并 exit 2（环境问题，非测试结论）。
- 新增 tests/package.json（playwright ^1.49.0）。复现命令：
  cd tests && npm install && npx playwright install chromium && cd ..
  node tests/d4-static-scan.cjs source
  node tests/s01-final-test.cjs
  node tests/s01-import-integration.cjs
  node tests/smoke.cjs
- 另修 s01-final-test.cjs ROOT 未设时崩溃：默认相对 ../source。
- 本机本次用 NODE_PATH 环境变量跑通集成3/3+冒烟；日志含完整命令与缺失时提示。

## 2 D4 扫描增强与边界
新增 R7 拆分/拼接键名片段、R8 eval/Function/括号式存储访问、R9 别名解构异步方法、R10 indexedDB/cookie 存Key状态；违规夹具 evil.js 正确 FAIL(R6-R9)。
明确边界：D4 是正则静态扫描，不是完整安全保证。无法覆盖：运行时拼接/编码/加密还原的键名与代码、assets/ 预构建 bundle（排除扫描）、第三方CDN/扩展/XSS注入代码、跨多行跨函数异步未等待与竞态、语义层状态不一致。PASS 仅表示未发现所列正则模式。

## 3 diff 8文件与额外文件解释（计数核实）
约定核心3文件：key-store.js(新增)、pro-ai.js、batch1.js。diff 共8文件，故约定外实为5个（复核称4个，疑未计 index.html 加载行；以下5个逐个解释，不回避）：
- index.html（1行）：在所有消费模块前加载 key-store.js。必须：不加载则 __keyStore 不存在，全部Key功能失效/回退明文旧路径。
- batch5.js（1行）：视觉识物 settings() 原直读 localStorage 明文设置，改 __keyStore.getSettings()。必须：否则 session/加密模式下读不到Key，且违反D4统一原语；只读消费，无写入。
- pro.js（2行，含注释）：llmChat 原直读明文设置，改 getSettings()。必须：同上，否则自带Key通道在新存储模式下失效。只读。
- p0-ai.js（2行，含注释）：AI中心 llm() 原 load 明文设置，改 getSettings()。必须：同上。只读。
- batch2.js（1行）：aiSource() 原直读明文判断自带Key，改 getSettings()。必须：否则来源标签误报免费通道。只读。
五者均为只读消费/加载接线，无新功能、无状态写入；对应差异见 s01.diff 各文件段（每文件1-2行）。

## 测试
D4 R1-R10 PASS+夹具FAIL；矩阵20/20；集成3/3；冒烟无pageerror。完整日志 test-log.txt。
## 未测试/待真机
旧41项未原样重跑（并入矩阵）；pro-ai恢复提示未单独自动化；iPhone Safari session/解锁/警告/清除失败/无痕/真实文件导入待真机；assets bundle 未纳入D4。独立验收未做，不得称通过。
