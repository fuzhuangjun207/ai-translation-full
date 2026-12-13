# S01 Key 存储安全恢复（待 GPT 独立复审，不宣布通过）

基线：70b3936983576ff7149edba68fa82c32400d8b58（GPT 阻塞：默认 persistent 明文）

## 修复
- key-store.js：normalizeMode 默认 session；persistent 入参/旧设置降级 session；删除 persistent 保存分支，永不向 localStorage 写 Key 明文。
- 删除 migrateSessionToPersistentSync 自动迁移；新增 migratePersistentPlaintextSync：旧 proai.persistentKey.v1 明文先写 sessionStorage 回读逐字一致，再删明文、设置改 session；冲突/失败保留明文+常驻警告，retryMigration 可重试，不误报成功。
- 旧 settings.apiKey 明文沿用原安全迁移（验会话副本后删明文）。
- 保留 memory / encrypted（PBKDF2-SHA256 21万次 + AES-GCM-256，localStorage 只存密文，解锁后仅驻内存）。
- pro-ai.js：保存方式下拉删除长期明文选项，默认仅当前会话；安全须知文案同步。

## 测试（真实运行输出）
- 新增 tests/s01-storage-security.cjs 12/12 PASS：新装默认 session、未指定 session、persistent 降级、刷新同会话可用、新会话不恢复、localStorage 全键无明文、加密只存密文、解锁前不可用/错口令拒绝、旧 settings 明文迁移删除、旧 persistent 明文迁移删除、迁移失败警告+retry 报错、清除失败报错。
- s01-final-test 20/20 PASS；s02-fallback-consent 41/41 PASS（未授权免费=0、仅本次隔离、本会话撤销、并发隔离、不静默第三方、429 停止）；ocr-vision-once 12/12 PASS（mock 解析，非真实 Gemini 识别）。
- 3 张 OCR 测试图与原文对照保留在 s02-final/，真实完整率仍待真机。

## 限制
只改 s02-fix；未改 gh-pages、未部署正式线上、未同步测试站（待 GPT 复审后安排）、无费用。
注意：用户此前要求长期不过期已被安全要求覆盖，关浏览器后需重新填 Key 或选口令加密长期保存。
