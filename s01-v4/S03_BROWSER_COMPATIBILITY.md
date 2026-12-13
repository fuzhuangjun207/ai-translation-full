# S03 浏览器兼容报告
- Chromium 桌面：12 项结果见 S03_AUTO_E2E_12_REPORT.md，SpeechRecognition=true，TTS voices=0（无语音包），SW active，缓存 ai-translation-shell-v83。
- WebKit 桌面（Playwright webkit-2405，装系统依赖后可启动）：结果与 Chromium 一致；SpeechRecognition=false（桌面 WebKit 无此 API，iPhone Safari 亦无标准 SR，靠本地 Whisper 回退，真机待验），TTS voices=4，SW active。
- iPhone 模拟器：本环境无 macOS/Xcode，不可用。
- 真实 iPhone Safari：无可连接设备，12 项真机 PENDING，不以 WebKit 桌面冒充。
