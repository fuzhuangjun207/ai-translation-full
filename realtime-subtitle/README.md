# 实时语音识别与双语字幕模块（独立分支，未部署）

## NowSub 公开机制研究（2026-12-14）
- NowSub（itorr/nowsub，Apache-2.0）是 Windows 本机实时字幕工具：选麦克风或系统音频通道，
  透明浮窗显示字幕；默认本机识别，可加实时译文，原文+译文可进 OBS（网页源/窗口捕获/Spout2）；
  有字幕 API 与模块接口文档、声核 FX/VST3 取音、皮肤排版。
- 本模块只借鉴产品机制（流式中间/最终结果、双语同屏、字幕输出接口），未复制其代码；
  浏览器端无法做 Windows 系统音频/透明浮窗，相应能力列为后续扩展，未冒充已实现。

## 已实现（realtime-subtitle/）
- index.html：麦克风实时采集（Web Speech API，continuous + interimResults）、中间结果灰色草稿、
  最终结果定稿、自动断句、原文+译文双语同步、目标语言选择、方言地区选择
  （复用现有 ../dialect.js 的 DialectTranslate.voiceToMandarin 词库纠正，原文保留、纠正单独记录）、
  暂停/继续/停止/清空、导出 TXT/SRT、翻译延迟显示。
- core.js：断句、CaptionStore（interim 永不覆盖 final、纠错历史）、翻译客户端
  （复用主站免费通道 Google gtx 主 / MyMemory 备，超时 8s、重试、Abort 取消）、
  会话状态机（断线重连上限、暂停/停止不重连）、WebSocket 字幕发布器（后续 OBS 基础，只发文本）。
- 隐私：模块不保存、不上传音频文件；识别由浏览器语音服务处理（页面已明示），翻译只发识别文字。
  无 Web Speech API 时明确报错，不用模拟字幕冒充。

## 未实现/待验（如实标注）
- iPhone Safari 麦克风真机：PENDING（需用户真机点开始授权后说话验证）。
- 普通话连续识别准确率、不同语速、长句断句效果、方言真实语音：PENDING 真机/真实语音样本。
- AI 上下文纠错：当前为方言词库规则纠正（非 AI 模型），未接自带 Key 的 LLM 纠错，避免静默消耗额度；
  后续可复用现有 API Key 管理（key-store）在用户明确开启时接入。
- 桌面悬浮字幕、OBS 接入、系统音频采集、语音播放同步：未实现（浏览器限制/后续扩展）。
- 真实翻译接口：沙箱实测 Google+MyMemory 均 HTTP 429（免费额度/限流），翻译链路代码已测
  （mock 主备切换/取消），真实接口成功待用户网络复测。

## 测试
- node realtime-subtitle/tests/test_core.cjs：12 PASS / 0 FAIL
  （断句、interim 保护、纠错记录、导出、翻译主备/同语言/取消、会话重连、WS 排队、清空）。
- 现有功能回归：本分支只新增 realtime-subtitle/ 目录，未改任何现有文件
  （拍照/文字翻译/方言/API 配置零改动，git diff 可证）。

## 边界
独立分支 realtime-subtitle-module；未改 gh-pages、未部署、未覆盖现有版本。等待 GPT 独立审查。
