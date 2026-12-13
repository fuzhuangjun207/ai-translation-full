# OCR乱码环节定位 2026-12-13
原图:用户英文海报 Good Morning...Keep going!
真机结果:004 Morning fave...大量乱码重复 = 本地Tesseract特征,非Gemini输出。
环节结论:
1 预处理:前端1600px/q0.85正常。
2 Gemini:未实际生效/或失败被吞。static-api catch静默落本地OCR,无诊断。
3 清洗/拼接/渲染:放大了Tesseract碎行乱码,非源头。
4 缓存:测试站index/sw仍v76(?v=76,CACHE v76),同步新文件未升版本,手机SW可能继续供旧batch5/static-api(无ocrVision)。
修复:升v77(cache+?v=77强制刷新);自带Key视觉失败如实报错带原因,不再静默Tesseract冒充;ocrVision加__ocrDiag阶段/耗时/图片大小,结果diag totalMs/rawChars/segments。
对比:旧=旧缓存或失败->Tesseract乱码;新=新缓存->Gemini一次请求,失败明示。真实Gemini原始响应待真机(无真实Key不伪造),mock测试12/12,S02 41/41。
