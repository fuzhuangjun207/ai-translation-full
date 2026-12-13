# S02 视觉自带Key失败后静默转免费第三方发图 — 整改报告

状态:已修改待独立审查/真机复测,不宣布通过。基线 s01-v3-fix d1ac86df(S01冻结,未改Key存储逻辑)。未改gh-pages,未部署。

## 原始问题
s01-v4/source/batch5.js visionLLMRaw:自带Key通道失败 .catch 直接 freeChain(dataUrl),照片静默发送给 OVH/Pollinations 免费第三方,用户无感知无授权。

## 修改(仅 s01-v4/source/batch5.js)
1. 自带Key失败默认停止,弹窗明示:将改用免费第三方(OVH/Pollinations)、照片会发送给第三方;三选项:仅本次允许 / 本会话内允许(关浏览器失效) / 不允许停止。
2. 未授权:抛 s02Stop 错误"未授权发送图片到免费第三方,已停止识别(图片未外发)",重试链不吞此错误、不重复弹窗,免费通道零请求。
3. 授权记录 sessionStorage `s02.freeFallbackConsent.v1`:{scope:'vision-free-fallback',mode:'once'|'session',grantedAt,channels:['OVH','Pollinations']}。仅本次授权在识别序列结束自动失效,下次重新询问;本会话授权关浏览器失效;提供 revoke。
4. 无自带Key(用户本就选免费通道)行为不变;文本AI通道按设置二选一、无静默回退(已核 pro-ai/p0-ai/pro),不在S02范围。

## 测试
s01-v4/tests/s02-fallback-consent.cjs(Node vm 模拟Key 401失败):12/12 PASS,日志 S02_TEST_LOG.txt。
覆盖:自带Key先行、未授权免费请求=0、明确停止报错、弹窗每序列一次、仅本次授权后才请求且序列后失效重问、授权范围记录、本会话免重复弹窗、revoke清除。
回归:D4静态扫描 PASS。S01矩阵/真机未重跑(未改Key逻辑)。
未验证:iPhone Safari真机弹窗与识物流程。
