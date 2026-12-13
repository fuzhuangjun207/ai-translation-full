# 方言合法采集补充报告（dialect-stage1，待提交）

状态区分：已调查 ≠ 已下载 ≠ 已导入 ≠ 已索引 ≠ 已验证。本报告如实标注，清单不等于接入完成。

## 1 行政区划
- 实际数据文件（阶段1 v2 已导入）：data/divisions.json、data/admin_divisions_l1_l3.json、data/townships.json.gz、data/historical_changes.json、data/coverage_stats.json
- 来源：https://github.com/nbsetsail/real-china-division ，上游中国·国家地名信息库 dmfw.mca.gov.cn / GB/T 2260
- 许可：数据 CC-BY-4.0，代码 MIT；年度：上游 fetched_at 2026-09-11，年度版每年1月发布上年末数据，本项目获取 2026-12-13
- 导入数量：省34 / 地级333 / 县2847 / 乡38749；行政村导入0 missing，自然村导入0 missing，分开统计
- 原始 SHA256：divisions_v1.json 6722bfcc682cf47e6f487797e838d3c6a84efef9cb2ef8ce3e801bb52fd951d4；townships_v1.json f88ffd30b5d824b44af6526227440f1ff31fb0b0b3853052875d5cd13b6f7632；historical_changes_v1.json 95a82f7038f5db9b1612159ebff102dffb199e111f8a79807ce9471def4e1c1c
- 历史变更 5276 条 old/new 关联；重复代码 0（coverage_stats 记录）
- 父子关联测试与统计脚本：见 tests/ 计划（test_import_stats.py），须在获准处理仓库文件后实际运行并附日志，不得以本报告代替运行结果
- 状态：已下载/已导入/已索引（省-乡）；村级 missing 未导入

## 2 Common Voice
- 官方：https://commonvoice.mozilla.org/datasets ，许可 CC0-1.0，平台条款禁止识别说话人、禁止重新托管/重新分享，须官方渠道获取，音频不入仓
- 语言：yue 粤语、zh-HK、zh-CN（普通话/官话口音元数据，不得冒充独立方言）、zh-TW；nan 闽南以官方当前版本为准，无则 missing
- 版本/下载记录/数据量/本地索引：尚未实际下载，状态=已调查，未下载/未导入/未索引/未验证；规模数字仅文献参考以官方最新版为准
- 接入时记录：dataset version、语言代码、下载日期、clip数、验证时长、口音字段分布、索引文件 SHA

## 3 Tatoeba
- 来源 https://tatoeba.org/en/downloads ，默认 CC BY 2.0 FR，逐句许可可能不同
- 规则：逐条记录 sentence_id、文本、语言、作者署名、原始许可、来源URL；许可过滤：仅 CC BY 类进商业集，NC/ND/SA 隔离表不混入；过滤结果计数留档
- 状态：已调查，未下载/未导入

## 4 中文维基词典
- 来源 https://zh.wiktionary.org ，许可 CC BY-SA（版本以 dump 为准，记录 dump 日期）
- 隔离：SA 词条单独表/单独文件，署名+相同方式共享，不得混入不兼容商业集合；仅作词条/读音参考时保留来源链接
- 状态：已调查，未下载/未导入

## 5 GeoNames / OSM
- GeoNames https://www.geonames.org CC BY 4.0，署名 GeoNames，村镇地名补充非方言数据，方言字段 missing
- OSM https://www.openstreetmap.org ODbL，署名 © OpenStreetMap contributors，数据库 share-alike 义务，隔离库使用不与专有集混合分发
- 状态：已调查，未下载/未导入

## 6 模型登记（代码许可 ≠ 权重许可）
- FunASR：工具包代码 MIT 类；各模型权重逐模型卡核实，未下载
- SenseVoice：模型权重许可以官方模型卡为准（登记待核原文），用途限制按模型卡，未下载未验证
- Fun-ASR-Nano：7方言与26地域口音分开登记，revision 未固定（unpinned_not_downloaded），权重许可待模型卡核实，未验证
- CosyVoice：Apache 类，逐方言 unverified

## 7 接入状态总表
| 资源 | 调查 | 下载 | 导入 | 索引 | 验证 |
|---|---|---|---|---|---|
| 行政区划省-乡 |✓|✓|✓|✓|部分(统计)|
| 行政村/自然村 |✓|✗ missing|✗|✗|✗|
| Common Voice |✓|✗|✗|✗|✗|
| Tatoeba/维基词典/GeoNames/OSM |✓|✗|✗|✗|✗|
| 模型 |✓登记|✗|✗|✗|✗|

## 8 测试计划（获准后运行）
导入统计、重复记录、许可过滤、来源追溯、missing 标记、父子关联、代码唯一；每项输入/预期/实际/失败案例，日志附退出码。
