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

## 2026-12-13 21:54更正:429来源核实(原始响应头)
用户环境:iPhone移动数据,未用Wi-Fi,未开热点。此前"手机热点共享IP/等几分钟恢复"说法错误,更正如下。
沙箱原始探针(2026-12-13 13:54 UTC,最小文本请求):
- gemma-4-26b-a4b: HTTP429,body {"message":"API rate limit exceeded","request_id":"56d24c7abe95817d08bf424478287e51"};头 ratelimit-limit:1, ratelimit-remaining:0, x-ratelimit-limit-year:1, x-ratelimit-remaining-year:0, retry-after:1591527, ratelimit-reset:1591527, server:kong/3.9.5
- qwen3-vl-30b-a3b: 首请求HTTP200(remaining-year随即0),紧接着第二请求HTTP429,retry-after:1591518,body同上(request_id adf825591e66de12b003525554ce7e52)
- Qwen2.5-VL-72B-Instruct: HTTP429,retry-after:1591517(request_id 84eb4e732add414c2cd43c234ae6c731)
retry-after约159万秒=18.42天,自12-13 13:54 UTC起算至2027-01-01 00:00 UTC,证明网关实际限额为每出口IP每模型每年1次(与OVH文档宣称匿名2次/分钟不符,第三方2026-11-24实测亦报告此现象)。
结论:429来自OVH网关匿名限额,按公网出口IP+模型计。运营商移动数据经CGNAT共享公网出口,同一出口下本人此前请求与其他用户共用每年1次,服务商响应不区分是谁用掉,无法认定具体使用者;与手机热点无关。等1分钟/几分钟不会恢复。
每张2次证据:免费链仅2模型+ctx.freeCount硬上限2(含背景裁切重认也不超),429后停止无重试;Node测试全429时freeCalls=2。代码现抓取并显示Retry-After与限额/剩余头。
