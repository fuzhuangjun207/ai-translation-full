# 真实翻译失败诊断
2026-12-14 沙箱出口 curl 实测(脱敏,无Key):
- Google translate_a/single?client=gtx&sl=en&tl=zh-CN&q=hello world -> HTTP429,1.19s,text/html Sorry页。分类:429限流(出口IP)。
- MyMemory get?q=hello world&langpair=en|zh-CN -> HTTP429,0.84s,responseStatus429,正文 MYMEMORY WARNING USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY。分类:当日免费额度耗尽。
页面回退: 两源均失败时无译文(原12项20s无你好),历史不落库属依赖失败。非CORS/解析/5xx。真实用户网络未验=BLOCKED,不伪造PASS,不改正式配置。
