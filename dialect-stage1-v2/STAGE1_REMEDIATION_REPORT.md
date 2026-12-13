# 方言阶段1整改报告 v2 (2026-12-13)
基线 dialect-stage1 8f3487955f3de520c4696632f25b43c184ad0093。未改gh-pages/线上,未部署,未进阶段2,不宣布验收通过。
## 区划实际数据
来源 nbsetsail/real-china-division,上游国家地名信息库/GB/T2260,数据CC-BY-4.0代码MIT,获取2026-12-13,原始SHA见data/coverage_stats.json。
实际导入:省级34/地级333/县级2847/乡级38749,代码重复0,父子关联。历史变更5276条(data/historical_changes.json,含撤县设区/合并/更名old/new关联)。
行政村导入0 missing;自然村导入0 missing,分开统计,不虚报全国村级覆盖。
## 语保
总量参考1802(汉语1171/少数324/濒危205/文化102);逐点实际取得0条,missing,不以总量代替清单,不下载受限音视频。
## 授权/模型
逐项登记 data/source_authorization_registry.json + model_registry.json。Wenet三项C类音频许可未清;CommonVoice CC0禁识别说话人/禁重新托管;CosyVoice未试听全部unverified;Fun-ASR 7方言与26口音分开未下载。
## 可信视图
schema trusted_recordings 实际校验:真人+verified+授权未撤回未过期+scope含public_display+来源approved。测试证明撤回/范围不符/AI合成均排除。
## 选择器
selector.html 读 data/divisions.json 真实省市县逐级,乡镇数据townships.json.gz按县过滤,行政村missing,方言missing/pending明示。
## 测试
tests/test_stage1.py 12/12 PASS,日志TEST_LOG.txt。含失败案例构造(撤回/范围/AI)。
## 未完成
见UNFINISHED.md。

## 乡镇选择器整改(2026-12-13,基线70e9512)
修复前:selector.html乡镇仅占位文字,未读townships.json.gz;test_stage1第1项乡镇父子判断为恒真式;legal-collection-v2 SHA清单首行为空文件哈希冒充自身。
修复后:selector.html用fetch+DecompressionStream(gzip)读取data/townships.json.gz,按parent_code建索引,fillT按当前县筛选,省/市/县切换逐级刷新下级,无乡镇县显示missing,行政村/自然村/语保逐点保持missing。test_stage1第1项逐条校验全部38749乡镇parent_code∈县级代码集(2847),orphans=0。新增tests/test_selector.py 7/7:河北/石家庄/长安区乡镇16、切换县16->17、切换省刷新、2847县中2827有乡镇20 missing如实。SHA清单重算且清单自身不入清单。
