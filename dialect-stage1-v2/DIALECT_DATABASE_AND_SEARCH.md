# 方言搜索与独立资料库(阶段1整改)
- 搜索:selector.html 关键词模糊匹配省/市/县/乡镇名称,结果显示完整行政路径,点击联动选择器;行政村/自然村无可靠数据,搜索无结果明确「未收录/missing」,不编造。
- 独立资料库:data/dialect_database.json,每条含省市县乡镇村代码、方言名/大类、地点口音分布、来源链接、授权范围、核验状态(verified/pending/missing)、缺失字段。
- 当前实际收录:已核实方言记录 0、待核实 0、行政村0、自然村0、语保逐点0(missing);行政区划省34/市333/县2847/乡镇38749仅作定位参考,不冒充方言资料。
- 不复制省级资料到县村,不把一县标单一方言;一县多方言/一乡多口音由多条记录+point_dialect_link支持。
- 来源清单见 dialect_database.json source_candidates 与 DATA_SOURCE_EVIDENCE.md/UPSTREAM_EVIDENCE.md;Wenet C类、Common Voice CC0+平台限制、语保需授权。
- iPhone Safari 真机待用户在独立测试站执行:搜索省市县乡镇、不存在地点、完整路径、联动、missing、刷新。Chromium 模拟不冒充真机。
