# 主题真机验收准备（theme-unified）
独立测试网址（非正式线上）：https://fuzhuangjun207.github.io/theme-iphone-test/
自动化证据：theme-test-log.txt 49 PASS 0 FAIL（Chromium系统深色模拟，非iPhone真机）；截图 tests/theme-ai-light.png、theme-ai-dark.png、theme-settings-light.png。
|#|步骤|预期|实际（自动化/真机）|状态|
|---|---|---|---|---|
|1|浅色主题打开主页及翻译/对话/拍照/我的|全部浅色正常|自动化主页glacier浅色|自动PASS，真机待测|
|2|iPhone系统深色，网站选浅蓝白|仍保持浅色|自动化系统深色模拟主页/AI浅色|自动PASS，真机待测|
|3|打开AI助手后切深空黑|已打开面板/弹窗立即深色|自动化立即更新 rgb(6,8,12)|自动PASS，真机待测|
|4|关闭Safari重开|主题保留|自动化刷新持久；退出重开未测|部分，真机待测|
|5|逐个进AI助手/拍照识物/文字翻译/设置/账号/更多|全部同步|自动化18入口面板浅色|自动PASS，真机待测|
|6|查文字/按钮/输入/卡片/边框/弹窗|无白字浅底/深色输入框|自动化逐入口computed style断言|自动PASS，真机待测|
真机记录栏：iOS版本__ Safari__ 每项截图__ 失败项__
