# S02 429排查报告 (2026-12-13真机复测后)
真机:qwen3-vl 429,Qwen2.5-VL 429,gemma/nemotron未返回结果,等1分钟仍429。
## 实测(沙箱IP,柜子图640px)
- gemma-4-26b-a4b: HTTP429 0.8s {"message":"API rate limit exceeded"}
- nemotron3-omni-30b: HTTP429 0.9s 同上
- Qwen3.5-9B: HTTP429 0.7s
- qwen3-vl-30b-a3b: HTTP200 1.0s {"zh":"柜子","en":"cabinet"} 成功识图
- Pollinations gen接口401需Key;text接口402免费日限100/IP;无匿名可用替代通道
## 结论
1. 四模型同属OVH一家,匿名额度按IP+模型分别限流;用户移动网络共享IP的VL额度已耗尽,等1分钟不恢复(非并发限制)。
2. gemma/nemotron真机"未返回结果"=返回非JSON/空内容被解析拒绝;沙箱实测429。两者已移除。
3. 隐藏重复请求:拍照页OCR(static-api低质量兜底visionFromDataUrl)与识物模式(batch16 visionLLM)同图双触发,各跑整条免费链;另有25秒自动重试+背景裁切重跑。每张最多可达10次免费请求。
## 修复
- 免费链只留qwen3-vl+Qwen2.5-VL;首个429只试第二个一次,共2次后停止;删25秒自动重试。
- OCR兜底在识物模式跳过;visionFromDataUrl在已有任务运行时共享结果不重跑。
- 429提示准确:OVH匿名IP限流/已停止请求/过几分钟或换Wi-Fi或填自己的免费Gemini Key;通道记录带Retry-After与rate limit原文。
## 测试
Node 27/27 PASS;全429时ownCalls=1 freeCalls=2。
## 未解决
用户IP的OVH匿名VL额度耗尽时免费识图仍会429,代码无法绕过;长期稳定需用户自己的免费Gemini Key或换网络。iPhone真机成功识图待额度恢复后复测,不冒充。
