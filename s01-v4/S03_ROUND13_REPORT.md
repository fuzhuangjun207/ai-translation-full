# S03 第十三轮报告：翻译总超时整改与 iPhone 最终验收准备

待独立验收，不宣布 S03 整体通过。未改 `gh-pages`、未部署正式线上、未覆盖 v79 候选、未输出任何 API Key。

```text
分支：s03-round13-fix（基线 s03-unified-candidate af1702e v85）
完整commit：398cdea958e1ee5ccda129833bae30c4bd2e105b（已推送）
版本：v86
gh-pages未改：853ef7499a53b64f6c7134401d36a51ae410230e
v79候选未覆盖：7a9cf84b968229401a32782a6037f293607b25bf
测试：29项 PASS 29 / FAIL 0 / BLOCKED 0（Chromium 13/13、WebKit 13/13、OCR 3/3）
回归：s02 41/41、storage 18/18
```

## 完成项

1. **总超时**：30 秒任务级截止覆盖双引擎/重试/分段/逐句，单次仍 15 秒，Abort 真取消，详见 `S03_ROUND13_TIMEOUT.md`。
2. **严格测试**：真 30 秒（双引擎）、真单次 15 秒、双源失败、缩放截止、长段总超时、清空/取代取消、重试新任务、历史/段缓存/切语言。请求开始/结束/引擎/任务 ID/取消原因在 `window.__translateDiag` 与日志中。
3. **OCR 换图竞态补测**：A 识别中换 B，B 失败（内部重试两次均失败）后重试成功 GAMMA，A 旧结果 ALPHA 不覆盖，无 gen/pageerror（Mock Tesseract，标注 Mock）。
4. **iPhone 准备**：精简 7 项清单 `S03_ROUND13_IPHONE_READY.md`，测试站已同步 v86：测试站仓库 commit ec6c21e65a4b26d841ec8a425e49a12770b6951d，Pages build=built，线上徽标 v86 · 398cdea，static-api.js SHA256 09c32ed9 与源码一致；正式主站仍 v76。
5. **覆盖**：`S03_ROUND13_COVERAGE.json` 沿用 308/50/113/53 口径，本轮证据关联写入 round13_update，未逐项验证不改 tested。

## 分开统计

- Mock 端点 + 真实 UI/代码：29/29 PASS（桌面 Chromium/WebKit）。
- 真实 API：沙箱出口 Google/MyMemory 429，BLOCKED/PENDING，不冒充。
- iPhone Safari 真机：7 项 PENDING。
- 方言：玉山 90/河南 118 待当地真人核验，河南 19 项 11 套共用不变。

## 交付文件

- `S03_ROUND13_REPORT.md` / `S03_ROUND13_RESULTS.json` / `S03_ROUND13_TIMEOUT.md`
- `S03_ROUND13_COVERAGE.json` / `S03_ROUND13_IPHONE_READY.md`
- `tests/s03-round13.cjs`，截图 /tmp/s03-round13-out/，日志 /tmp/r13-*.log
