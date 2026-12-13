# S03 第八轮报告：历史时序 / 方言真实性 / 相册链路

基线 s03-final-fix dab7d34（v83），第七轮报告与失败记录保留未覆盖。未改 gh-pages、未部署、未覆盖 v79 候选。
浏览器：Chromium + WebKit 桌面（≠iPhone Safari 真机），Mock 翻译明确标注。

## 1 历史时序（轮询 localStorage，每250ms，上限15s）
- 第七轮 WebKit history-saved FAIL 保留：固定等3.5s时未落库。
- 本轮：保存前 history=null PASS；Mock 翻译后轮询落库 Chromium 3949ms / WebKit 3797ms PASS（防抖+翻译耗时，业务逻辑未改）；刷新后保留 PASS；历史页共1条 PASS；点击记录回填 textarea=hello world 且译文显示 PASS。双引擎一致。

## 2 方言
见 S03_DIALECT_CONVERSION_AUDIT.md。玉山90条双向 90/90、89/90 PASS；河南118条 118/118、112/118，第七轮命中0为同形词跳过所致；19项仅11套唯一词库，逐地真实性 PENDING。

## 3 相册链路（真实页面，file input 探针定位）
- 6个 file input 逐个探针：index1=相册导入（blob 预览出现）、index2=相机、index3=文档、index4=pv-file、index5=字幕。第七轮用错入口（最后一个 image input）故预览未证，本轮纠正。
- 上传 test1：blob 预览 1000×1300 可见 PASS，随后进入识别（Chromium 无 Key/免费额度失败提示「识别失败，请检查网络后重试」+重试按钮；WebKit OCR识别中）——图片确被读取处理。
- 取消：setInputFiles([]) 只清 input，预览仍保留——系统相册取消无法自动化模拟，PENDING（真机）。
- 重新选择 test2：blob 预览更新（新 URL）PASS。
- 非图片 txt / 21MB 假 PNG：均提示「图片读取失败，请换一张试试」+重试 PASS（有错误提示；未区分类型/大小原因，P3 记录。pro-vision 入口有具体文案，拍照页入口为通用文案）。

## 结果统计
浏览器专项 26 项：{'PASS': 24, 'PENDING': 2}。pageerror 双引擎无。
真机 PENDING：系统相机/相册取消、麦克风/TTS、粘贴弹窗、添加主屏幕、Gemini 拍照完整链路、河南逐地口语真实性。
