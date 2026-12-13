# 方言阶段1验收材料包(待ChatGPT独立审查,不宣布通过)
基线 a6261ff4989443be80a6faf0d1c55811e5cf6d21,分支 dialect-stage1
未改gh-pages,未部署,未进阶段2,五项核心功能0项完整通过(见CORE_FUNCTIONS_TEST_STATUS.md)

## 数据清单与统计(实际导入)
省级34/地级333/县级2847/乡镇38749,代码重复0,乡镇父级orphans=0,历史变更5276
行政村导入0 missing,自然村导入0 missing(分开),语保逐点实际0 missing(1802仅总量参考)
县乡镇覆盖:2827县有乡镇,20县missing如实

## 来源与许可
real-china-division,上游国家地名信息库/GB/T2260,数据CC-BY-4.0代码MIT,获取2026-12-13
原始SHA与文件SHA见data/coverage_stats.json与SHA256SUMS.txt
其余资源授权登记见data/source_authorization_registry.json(Wenet音频C类,CommonVoice CC0限制,CosyVoice未验证)

## 选择器真实浏览器测试(本轮新增)
tests/test_selector_browser.cjs:本地HTTP+Playwright Chromium真实驱动select
省34选项;切河北->石家庄/长安区乡镇16;切桥西区乡镇17;切唐山刷新县乡镇;切北京->东城区乡镇17;村级missing;无pageerror
结果10/10 PASS(含乡镇missing龙港市+全部切换后pageerror复查),截图selector-browser.png/selector-missing.png
修复前后对照:此前仅Python模拟cascade+源码字符串检查;本轮真实浏览器逐级切换验证

## 全部测试
test_stage1.py 12/12,test_selector.py 7/7,test_selector_browser.cjs 10/10,test_import_stats.py 11/11,均exit=0,日志TEST_LOG.txt
失败用例:本轮无;历史失败及修复见TEST_LOG.txt与STAGE1_REMEDIATION_REPORT.md

## 未完成
见UNFINISHED.md:村级/语保逐点/乡镇方言点missing,模型未下载未验证,五项核心功能未完整实现

## 最后材料
DATA_SOURCE_EVIDENCE.md(上游/许可署名/原始与导入SHA/20县missing清单),IPHONE_SAFARI_TEST.md(待真机,未冒充),AUTHORIZATION_TRUST.md(展示/商用/训练分开)
