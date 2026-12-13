# 正式部署候选版 v79 准备报告（未部署）

基线：s02-fix 92c77d97a3c9259c6440dbe1fe534edc5a79f7e1（s01-v4/source/）
正式线上：gh-pages 853ef7499a53b64f6c7134401d36a51ae410230e（v76，未修改）
候选分支：deploy-candidate-v79（由 gh-pages 853ef74 切出，根目录替换为基线 source/ 整站）
测试站：v79（s02-iphone-test），与候选版同源码；正式站 v76。

## 完整性检查
- source/ 共57文件，gh-pages根目录56文件；source多 key-store.js（新增），无缺失文件。
- 32文件变更（31修改+1新增key-store.js），25文件与v76相同（icons/splash/manifest/batch10/11/15/font-size/account-merge/ocr-cdn/opencc-t2cn/author-avatar/wrangler/.assetsignore/.nojekyll/AUTHORS/assets css等）。
- index.html 38处 ?v=79、内联 V="79"、sw-refresh-79、sw.js CACHE=ai-translation-shell-v79/VERSION="79"，无v76残留。
- 全部相对路径引用44个，逐一存在；manifest图标/start_url/scope相对路径齐全；wrangler assets.directory=./ 与现网一致。
- 唯一与基线源码差异：index.html徽标占位 __BUILD_SHA__ 盖为 92c77d9（页面显示 v79 · 92c77d9），无功能改动。
- 本地静态服务冒烟：/ 200(7709B)，key-store/batch5/pro-ai/sw/manifest/assets bundle均200。
- 全部JS node --check通过；密钥模式扫描（sk-/AIza/AQ.）零命中。
- 关键文件SHA256：key-store 330adde6…、batch5 b59e00e7…、pro-ai 1f7239f2…（与验收基线一致）。

## 部署环境依赖
- 纯静态站，无后端/数据库；Key仅存用户浏览器（默认session，长期口令加密），不上传服务器。
- Gemini/免费通道为浏览器直连第三方，依赖用户网络与免费额度；OVH免费额度耗尽为已知问题，需自带Key。
- OCR：自带Key走Gemini一次请求；无Key本地Tesseract CDN兜底，依赖CDN可达。
- Cloudflare Workers连gh-pages自动部署：推送gh-pages即更新主网址lumenhub.207282103.workers.dev，备用GitHub Pages同步。

## 版本升级方案（待用户正式批准后执行）
1. 批准后将 deploy-candidate-v79 合并/快进到 gh-pages 并推送（两仓库full+app同步，网址不变）。
2. 等待Cloudflare/GitHub Pages传播，核对主/备站首页200、徽标v79·92c77d9、sw VERSION=79、关键文件SHA。
3. 用户iPhone刷新确认新版、Key会话/加密、识图/拍照翻译抽测。
4. IPA/APK仍v71，满意后统一打包，不随本次自动更新。

## 回滚方案
- 代码回滚：gh-pages重置/ revert到853ef74并推送，Cloudflare自动回v76；SW版本回76，activate清v79缓存。
- 注意：回滚后新版写入的加密Key密文旧版不识别（需重新填Key）；session Key关标签即失效无残留；localStorage其他数据（历史/收藏）两版兼容。
- 回滚触发：首页白屏、关键功能失效、缓存反复刷新。回滚不删用户浏览器数据。

## 风险清单
1. BLOCKED遗留：旧明文迁移真机未验（设备无旧数据）；3图iPhone完整链路未验；粘贴双击修复真机待确认。
2. 缓存：v76→v79靠SW升版+refreshOnce防反复刷新，个别设备可能需关Safari重开。
3. 免费通道额度（OVH每年1次/IP/模型）耗尽，朋友无Key识图可能429；Gemini免费层有日限额。
4. 第三方CDN/接口（Tesseract/Google/MyMemory/百度TTS）可用性与限流不可控。
5. workers.dev部分网络被拦截，备用GitHub Pages保留。
6. 静态站无访问密码，拿到网址可用免费额度；Key不共享，访客看不到站长Key。
7. 本报告文件随站部署可公开访问（无密钥）；如介意部署前可从候选分支移除。
