# 方言搜索与独立资料库(阶段1整改)
- 搜索:selector.html 关键词模糊匹配省/市/县/乡镇名称,结果显示完整行政路径,点击联动选择器;行政村/自然村无可靠数据,搜索无结果明确「未收录/missing」,不编造。
- 独立资料库:data/dialect_database.json,每条含省市县乡镇村代码、方言名/大类、地点口音分布、来源链接、授权范围、核验状态(verified/pending/missing)、缺失字段。
- 当前实际收录:已核实方言记录 0、待核实 0、行政村0、自然村0、语保逐点0(missing);行政区划省34/市333/县2847/乡镇38749仅作定位参考,不冒充方言资料。
- 不复制省级资料到县村,不把一县标单一方言;一县多方言/一乡多口音由多条记录+point_dialect_link支持。
- 来源清单见 dialect_database.json source_candidates 与 DATA_SOURCE_EVIDENCE.md/UPSTREAM_EVIDENCE.md;Wenet C类、Common Voice CC0+平台限制、语保需授权。
- iPhone Safari 真机待用户在独立测试站执行:搜索省市县乡镇、不存在地点、完整路径、联动、missing、刷新。Chromium 模拟不冒充真机。

## 2026-12-13 真模糊搜索整改(GPT审查后)
- 原实现仅 name.includes(q) 子串匹配,已改为真模糊:fuzzyScore 排序 exact(0)>prefix(1)>substring(2)>子序列(3,如「长区」->长安区)>编辑距离容错(4+d,如错字「石家装」->石家庄市,distance=1;4字以上容忍2,含去行政后缀核心名比对)。
- 搜索框 placeholder 与范围说明明确:仅搜索省/市/县/乡镇,行政村/自然村未收录 missing;以「村」结尾的查询直接提示 missing 且零结果,不编造村级结果。
- 结果继续显示完整行政路径 [层级] 省 / 市 / 县 / 乡镇,点击联动省/市/县/乡镇选择器。
- 已核实方言记录仍为 0,行政村/自然村/语保逐点仍 missing,五项核心功能完整通过 0 项;行政区划不冒充方言资料,不复制省级到县乡村。
- 浏览器测试新增 16-20 项(范围说明/错字/子序列/联动/村missing),共 20/20 PASS,截图 selector-fuzzy.png(Chromium 模拟视口,非 iPhone 真机);iPhone Safari 真机搜索记录待用户执行,不冒充。
