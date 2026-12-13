# S01 v3 最终遗留修复（已修改待测试，等待独立验收，不宣布通过）
基线冻结 commit f239cbb879a7716eccab4e666d18f5d7b57685d7（s01-v3-freeze，未修改）；线上 gh-pages 未修改、未部署、未进 S02。
修复分支 s01-v3-fix，目录 s01-v4/。

## 本轮修复（完整调用链，非单行补丁）
1. 导入事务写入范围：key-store runImport 的 helpers.writeKey 只允许 targetKeys 已登记且已纳入 snapshot 的键，未登记键/非字符串值直接拒绝并回滚；applySettings 仅当计划登记 settingsSnapshot 时允许。
2. journal 严格校验 validateJournal：plain object、字段白名单、id/startedAt/phase、targetKeys 唯一非空且无 Key 相关键、snapshot 与 targetKeys 一一对应且值 string|null、settingsSnapshot 字段白名单与类型。损坏/不完整保留 journal、状态 failed/pending、明确警告，不误报 recovered。rollbackJournal 先校验、逐键恢复后回读验证、设置快照恢复后回读验证。
3. 导入前快照：runImport 校验 snapshot 与当前真实状态一致、settingsSnapshot 与当前设置一致，不一致/存储不可用终止导入未开始；batch1 importBackup 快照 getItem 异常显式返回失败，preRestoreBackup 写入后回读验证，失败终止。
4. D4 违规夹具 tests/d4-fixture-test.cjs：临时生成 evil.js（直写设置键、未 await clearKey、拼接键名、括号存储、解构别名、eval），断言扫描 FAIL exit1；干净源码 PASS exit0。可重复执行。
5. pro-ai 恢复提示自动化：集成测试新增 pro-ai 设置面板 journal 恢复回滚提示用例（真实 mount+点击设置 tab+断言 .pai-err）。
6. 关联缺陷：旧矩阵 journal 夹具缺 targetKeys/phase 被严格校验拒绝，已更新为合法 journal；旧矩阵 settingsSnapshot 传非当前值被拒绝，已改传 exportNonSensitiveSettings() 真实快照。均在 v4-fix.diff 可见。

## 修改文件（相对 v3）
- source/key-store.js：validateJournal/validateSettingsSnapshot、rollbackJournal 验证、runImport 计划校验+快照一致性+writeKey 范围限制。
- source/batch1.js：快照异常处理+preRestore 回读验证。
- tests/s01-v4-regression.cjs（新增13项）、tests/d4-fixture-test.cjs（新增）、tests/s01-final-test.cjs（夹具修正）、tests/s01-import-integration.cjs（新增 pro-ai 用例，共4项）。
累计相对 gh-pages 仍为 8 文件（s01.diff）。

## 测试（完整日志 test-log.txt，含命令与退出码）
D4 R1-R10 PASS；D4夹具 evil FAIL exit1 正确；矩阵20/20；v4回归13/13（正常/未登记/损坏journal/快照过期/并发/中断恢复/回滚失败）；集成4/4（含pro-ai提示）；冒烟无pageerror。全部 exit=0（夹具内 evil exit=1 为预期）。
复现：cd tests && npm install && npx playwright install chromium && cd .. 后依次 node tests/d4-static-scan.cjs source / d4-fixture-test.cjs / s01-final-test.cjs / s01-v4-regression.cjs / s01-import-integration.cjs / smoke.cjs。

## 未验证/剩余
- iPhone Safari 真机：session失效、加密解锁、迁移/恢复警告可见、清除失败、无痕、真实文件导入——未完成，如实标注。
- 旧41项未原样重跑（场景并入矩阵+回归）。
- assets bundle 未纳入 D4；D4 为正则扫描非完整安全保证；同源脚本直接写 localStorage 无法由 key-store 运行时阻止，靠 D4+审查。
- 开发方自测非独立验收，不得称 S01 通过。

## v5 增量（ChatGPT 对 a9e5f42 独立审查遗留，状态：已修改待测试）
1. validateSettingsSnapshot 严格校验：拒绝 null，必需 provider/baseURL/model/freeEnabled/keyStorageMode 全部字段，类型严格，不用默认值掩盖截断/损坏；runImport 设置快照一致性无条件校验。
2. 回归新增：settingsSnapshot 截断/null/缺字段/类型错误 journal 恢复失败、原数据保留、journal 不误删、不显示已回滚；缺字段导入计划未开始。回归 13→15 项。
3. 集成新增：真实导入前 localStorage.getItem 异常，导入不开始、原数据/Key 不变、journal 与自动备份不存在、界面明确“导入前快照失败…导入未开始”。集成 4→5 项。
4. smoke.cjs 增加断言：无 pageerror、saveSettings 成功且 Key 可读、clearKey 成功、清除后 apiKey 空/hasKey false、local/session/加密无残留；失败 exit 1。
5. 重跑：D4 R1-R10 PASS、夹具 evil FAIL 正确、矩阵 20/20、回归 15/15、集成 5/5、smoke PASS，全部 exit=0（完整命令/日志见 test-log.txt）。
未验证：iPhone Safari 真机未完成；旧 41 项未原样重跑；assets bundle 未纳入 D4，D4 非完整安全保证。开发方自测非独立验收，不宣布通过。

## v8 增量（旧41第14项真实浏览器可见性，状态：已修改待测试）
gap 新增 3b：Playwright 真实打开应用、mount ProAI、点击设置 tab、服务商切 custom 显示 Key 保存区，逐项断言风险提示/会话保存/关闭失效/Key保存方式下拉/禁公用设备/一键清除/备份不含Key/Key安全须知实际可见（count>0、isVisible、boundingBox>0、祖先无 display:none/visibility:hidden/opacity:0），隐藏未渲染位置异常即 FAIL；无 pageerror。原7项保留，gap 7→8 项。
重跑：D4 PASS、夹具正确FAIL、矩阵20/20、回归15/15、集成5/5、gap8/8、smoke PASS、assets PASS，全部 exit=0，完整日志 test-log.txt。
未验证：iPhone Safari 真机未完成。开发方自测非独立验收，不宣布通过。

## v9 真实入口 E2E（gap#3c）
- 发现真实缺陷：ProAI 设置界面此前无真实入口（无 data-pro-ai 节点、更多菜单无 AI 助手项），用户无法从应用进入 Key 保存设置。
- 修复 source/pro-ai.js：新增浮动按钮 #proAiBtn「🤖 AI 助手」（被☰更多收集为菜单项），点击打开全屏 #proAiPanel 并 mount ProAI，含关闭按钮。
- 新增 gap#3c：真实首页→☰更多→AI 助手→设置tab→服务商custom，断言风险提示/会话保存/关闭失效/Key保存方式/禁公用设备/一键清除/备份不含Key实际可见，且无手动容器。gap 9/9。

## v12 加密UI真机问题修复
- 保存方式标签“点这里切换 ▼”、选项带▼、白底menulist下拉；口令框仅选encrypted或锁定时显示；锁定显示全宽“🔓 解锁”按钮；错口令提示“口令错误或解锁失败”，对口令提示已解锁；选加密未填8位口令保存明确拒绝。
- 自测 gap3e 真实首页→更多→AI助手→设置：会话口令隐藏→选加密口令显示→假Key保存→刷新锁定Key空解锁按钮可见→错口令拒绝→对口令解锁Key恢复→一键清除→刷新为空。截图 encrypted-saved/locked/cleared-mobile.png。注：刷新时既有SW跨域OCR SyntaxError '<' 为v76基线问题(S03/S04)，3e过滤该已知错误，其余pageerror为0。
- 全量：D4/夹具/矩阵20/回归15/集成5/gap11/smoke/assets 全PASS exit=0，日志test-log.txt v12段。

## v13 解锁反馈修复（e50faa5）
- 根因：解锁成功/失败提示在设置卡最底部，iPhone 屏外不可见，看似点击无反应；口令未 trim。
- 修复：解锁按钮正下方大字提示区（正在解锁/绿字成功回填/红字失败含已输入位数）并自动滚动可见；口令保存/解锁自动 trim，关闭自动大写/纠错，显示位数；按钮 pointer-events/z-index/touch-action 显式。链路核查：事件绑定正常、无遮挡禁用、unlock(trim口令) 调用、异常不吞、成功同步内存/界面/锁定、错口令明确失败。真实首页入口移动端自测通过。

## 39dc3cf iPhone Safari 真机记录
真机已验证（独立测试站，假 Key，截图+用户确认）：会话保存成功、刷新 Key 仍在、完全关闭重开失效、加密保存刷新锁定 Key 为空、正确口令解锁成功回填、一键清除。
剩余待测（未标通过）：无痕模式、内存模式、换 Key、导出、导入、切后台、错口令真机。

## v14 clearInner 快照守卫（ChatGPT 对 39dc3cf 审查阻断项）
- 问题：clearInner 执行 snapshotStrict() 后未检查 snap.ok 就 removeVerified，getItem 读取失败时快照不完整、回滚可能无法恢复。
- 修复 source/key-store.js：snapshotStrict 新增 readFailed 标记（任一存储 getItem unavailable）；clearInner 在 snap.ok!==true 且（readFailed 或 clearKey）时立即抛错“清除前无法完整读取存储，已拒绝清除，原数据未主动修改”，不执行任何 removeItem/setItem。例外：clearAll 且仅设置数据损坏时原始字节快照完整，保留清除全部逃生路径（矩阵“设置损坏”用例），失败仍按原始字节回滚。
- 新增故障注入回归 2 项（回归 15→17）：local/session getItem 异常 × clearKey/clearAll，断言拒绝提示、remove/set 调用数为 0、设置/密文/session Key 原数据不变。
- 重跑完整矩阵：D4 PASS、夹具 evil 正确 FAIL、矩阵 20/20、回归 17/17、集成 5/5、gap 11/11、smoke PASS、assets PASS，全部 exit=0，日志 test-log.txt v14 段，增量 diff v14-fix.diff。
- 状态：已修改待测试，等待 ChatGPT 独立审查，不宣布 S01 验收通过。未改冻结分支/gh-pages，未部署生产，未进 S02。

## v15 clear 故障注入测试补严（ChatGPT 对 e525f6b 审查，状态：已修改待测试）
- 仅补测试，未改业务代码：原 2 项 clear 快照 getItem 异常用例只监控故障侧存储的 set/remove，现拆为四组独立用例：localStorage.getItem 异常 × clearKey/clearAll、sessionStorage.getItem 异常 × clearKey/clearAll（回归 17→19）。
- 每组同时监控 localStorage 与 sessionStorage 全部 setItem/removeItem（四计数器 localSet/localRemove/sessionSet/sessionRemove），断言总调用次数为 0 且四计数器均为 0；断言拒绝提示“清除前无法完整读取存储，已拒绝清除，原数据未主动修改”；断言原始设置、加密记录、会话 Key 均未改变。journal 键读取豁免，以隔离验证 snapshotStrict 守卫本身。
- 重跑完整矩阵（非仅新增）：D4 PASS、夹具 evil 正确 FAIL、矩阵 20/20、回归 19/19、集成 5/5、gap 11/11、smoke PASS、assets PASS，全部 exit=0，完整日志 test-log.txt v15 段，增量 diff v15-fix.diff。
- 状态：已修改待测试，等待 ChatGPT 最终独立验收，不宣布 S01 验收通过。未改冻结分支/gh-pages，未部署生产，未进 S02。
