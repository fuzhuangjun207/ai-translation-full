# S03 第十二轮报告(待独立验收,不宣布S03通过,未部署)
统一候选分支 s03-unified-candidate,源码 v85。测试脚本 tests/s03-round12.cjs,结果 S03_ROUND12_RESULTS.json。
## 结果 27项 PASS25 FAIL0 BLOCKED2
- Chromium桌面(Mock服务,SW阻断):正常/429旧结果请求开始即清除+错误+重试按钮存在未禁用/点重试发新请求成功(reqs5->6)/重试再失败不恢复旧译文/真超时(Mock延迟20s>15s Abort,错误+重试,恢复成功)/pageerror无 全PASS。注Chromium超时错误在102s后出现(双源x两轮重试+额外触发),WebKit 21s;均>15s真等待未改输入。
- WebKit桌面(同上):全PASS,超时errAfterMs=21048。首跑WebKit启动失败(libgstreamer缺失,环境问题),用缓存deb补库后重跑通过,首跑失败保留在RESULTS first_run_failures。
- SW启用双引擎:缓存仅ai-translation-shell-v85(无v84残留)、同源200、离线壳、恢复联网 PASS;跨域真实MyMemory Chromium Failed to fetch/WebKit 429 BLOCKED(沙箱额度,不冒充Mock成功)。
- Pro视觉OCR(Mock Tesseract):面板打开、A识别中换B再识别,B结果显示A旧结果不覆盖、无gen报错 PASS。首跑因测试脚本误注入空__ocrCdn失败,修脚本后重跑,失败保留。
## 覆盖
308按钮/50 Action/113语言/53方言盘点口径不变,S03_ROUND12_COVERAGE.json含本轮证据ID;未测仍untested/partial,不把元素存在计完整通过。
## 边界
桌面WebKit!=iPhone Safari;iOS主屏幕/粘贴/麦克风/TTS出声/Gemini拍照真机PENDING;真实翻译429 BLOCKED;方言待当地核验。
