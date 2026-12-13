# 数据来源证据(阶段1最后材料)
- 第三方仓库: nbsetsail/real-china-division https://github.com/nbsetsail/real-china-division
- 许可: 代码MIT,数据CC-BY-4.0(仓库README License);使用须署名:数据来源 real-china-division,上游中国·国家地名信息库(dmfw.mca.gov.cn)/GB/T 2260,CC-BY-4.0
- 上游: 国家地名信息库接口 http://dmfw.mca.gov.cn/9095/xzqh/getList,上游抓取2026-09-11,年度版每年1月发布上年末数据;台湾省仅按GB/T2260补省级码710000000000,下辖不编造
- 版本: divisions_v1/townships_v1/historical_changes_v1,本项目获取2026-12-13
- 原始文件SHA256(coverage_stats.json raw_sha256): divisions_v1 6722bfcc682cf47e6f487797e838d3c6a84efef9cb2ef8ce3e801bb52fd951d4; townships_v1 f88ffd30b5d824b44af6526227440f1ff31fb0b0b3853052875d5cd13b6f7632; historical_changes_v1 95a82f7038f5db9b1612159ebff102dffb199e111f8a79807ce9471def4e1c1c
- 当前导入文件SHA256: divisions.json a73ea7fd6324a6ef61db78a9249f1c822b3edd27afe578b3a18d8672fb2920d6(由原始转换嵌套结构,故与原始不同); townships.json.gz 6b79d7f00feff194ba887e8a6f277455b0cd8f9a46fb175734f5478064daddcb,解压后 d80f852c9f3420f714cf53d6d45c759e2bd824d4c0880f84695004fe07caecf4(原始为未压缩JSON,故不同); historical_changes.json 95a82f7038f5db9b1612159ebff102dffb199e111f8a79807ce9471def4e1c1c(与原始一致,未转换)
- 实际导入: 省34/地级333/县2847/乡镇38749/历史变更5276
- 乡镇missing县20个(保留missing,不复制他县): 浙江温州龙港市330383000000;福建泉州金门县350527000000;海南三亚海棠/吉阳/天涯/崖州区460202-460205000000,三沙西沙/南沙区460302/460303000000;新疆省直辖石河子/阿拉尔/图木舒克/五家渠/北屯/铁门关/双河/可克达拉/昆玉/胡杨河/新星/白杨市659001-659012000000
