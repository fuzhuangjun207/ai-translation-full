# S02 真机问题排查修复（2026-12-13 iPhone Safari 反馈）

## 现象
Gemini+假Key：首次拍照未立即弹窗；点不允许后再拍显示停止文案；多次拍摄无法识别成功。仅本次授权后显示「视觉AI没认出来」。

## 根因（实测证据）
1. 弹窗迟到：假Key请求 generativelanguage.googleapis.com 实测 13.1 秒才返回 HTTP 400（Please pass a valid API key），旧代码自带Key超时20秒且无失败原因提示，用户以为没弹窗。更严重：三轮重试每轮都重新调用自带Key（visionLLMRaw 每轮入口），免费通道失败时单任务可多等约40秒。
2. 免费通道顺序与可用性：实测 OVH Qwen3.5-397B/Qwen3.8/Qwen3.6 匿名档均 HTTP 429（API rate limit exceeded），旧链把它们排前三串行等待；qwen3-vl-30b-a3b 1.7秒成功、Qwen2.5-VL-72B 2.6秒成功却排在后面。
3. Pollinations 必失败：免费档请求总长上限16000字符，1024px照片base64约18万字符，实测 HTTP 413 PAYLOAD_TOO_LARGE；缩到256px约7975字符可通过长度校验（当时IP日限402）。
4. 拒绝残留：代码层面每任务新建ctx、denied不落存储，自动化新增用例证明拒绝后下一张重新弹窗且仅本次可成功；真机观感残留来自串行队列——上一任务多轮重试未结束时下一张静默排队、无任何提示。
5. Safari兼容：compress依赖createImageBitmap，无此API或HEIC解码失败时直接抛错；visionOnce未处理content为数组的响应格式。

## 修复（source/batch5.js）
- 自带Key每任务只调用一次（ctx.ownFailed），重试轮次直达授权/免费链；超时20s→12s；弹窗显示失败原因（如HTTP 400）。
- 免费链重排：qwen3-vl-30b-a3b → Qwen2.5-VL-72B → Qwen3.8 → Qwen3.5 → Qwen3.6 → Pollinations；超时15/15/12/12/12/15s。
- Pollinations发送前缩图256px，避开16000字符上限。
- 排队提示：上一张未结束时新任务明确提示排队、轮到后弹窗。
- compress增加Image+objectURL回退；visionOnce兼容content数组。

## 真实识图证据（用户柜子截图裁切1024x765,139KB）
- qwen3-vl-30b-a3b 1.7s OK {"desc":"木质柜子的门，带有银色长条形把手","zh":"衣柜门","en":"closet door"}
- Qwen2.5-VL-72B-Instruct 2.6s OK {"desc":"木质柜门，带有金属把手","zh":"衣柜","en":"Wardrobe"}
- Qwen3.5/Qwen3.8/Qwen3.6 HTTP 429；Pollinations原图413、256px长度通过后402日限；Gemini假Key 13.1s HTTP 400。

## 测试
- Node模拟 27/27 PASS（新增：拒绝后重问且仅本次成功；免费全失败多轮自带Key只调用1次 freeCalls=12 ownCalls=1）。
- iPhone Safari真机复测待用户在同步后的独立测试站执行，不冒充通过。
