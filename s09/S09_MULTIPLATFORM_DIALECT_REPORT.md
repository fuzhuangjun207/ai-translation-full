# S09 全国方言多平台语料发现、交叉验证与合法训练数据建设报告

等待 GPT 独立审查，不宣布通过。未联系机构/个人，未招募，未发新邮件，未绕登录/验证码/付费墙，未下载平台音视频，未改正式 gh-pages，未部署合并，未训练。

基线口径不变：候选52 / 授权文本候选5 / 实际取得音频0条0小时 / 可训练音频0 / 可训练文本0。本轮新增登记为候选，不计语料、不计可训练。

## 许可分级定义
- A类：明确允许商业模型训练/微调（CC0、CC BY、CC BY-SA、MIT/Apache 数据部分），署名/相同方式共享义务单独登记。
- B类：允许使用但商业训练范围/底层权利链需进一步核实（聚合/蒸馏/爬取来源、许可冲突、GPL传染性待评估）。
- C类：仅非商业（CC BY-NC / NC-ND / NC-SA、research only）。
- D类：许可不明确/来源无法核实/创作者版权无训练授权（平台视频、盗版词典PDF等）。
A类才可进商业训练候选集；B类等待核验；C/D不得进商业训练。

## 本轮实际执行搜索（2026-12-14）
搜索引擎5组：GitHub方言词典、HF方言数据集、Zenodo方言语料、B站方言教学、抖音/快手方言视频；另用 GitHub/HF 官方API逐项核许可证与文件清单（HTTP200实测）。

### GitHub（查许可证+数据文件，非只仓库名）
1. syndict/Syndict-Rime-Hakka-Input-Method https://github.com/syndict/Syndict-Rime-Hakka-Input-Method
   API实测200，仓库MIT，size约17.5MB，2026-12-08更新。README分开授权：代码MIT；梅惠客家话词表数据（data/meihui_forms.tsv 等，网站词表7848条、方言词约7800粗审）CC BY-SA 4.0，署名“薪典及贡献者”、改编相同授权；明月拼音词形LGPL-3.0须分开。分级：客家词表数据 A类（CC BY-SA，SA义务登记），LGPL部分 B类。未下载入库。
2. ASLP-lab/WenetSpeech-Yue / WenetSpeech-Wu-Repo：API200，代码Apache-2.0；数据集本体 Yue约21800h、Wu约8000h（8个吴语子方言，含吴语转普通话标注）页面声称，数据集许可按此前核验 CC BY-NC-4.0。分级 C类，商业BLOCKED。HF ASLP-lab/WenetSpeech-Wu API200，标签apache-2.0但siblings仅README/.gitattributes，音频不在HF仓库内，标签不等于数据集授权，按严口径C/B待核，不下载。
3. ZWolken/Great-Dictionary-of-Modern-Chinese-Dialects https://github.com/ZWolken/Great-Dictionary-of-Modern-Chinese-Dialects
   API200，无license，约1GB，42册分地方言词典PDF（南昌/黎川/萍乡赣语、长沙/娄底湘语、梅县/于都客家、上海/苏州/金华/温州吴语等），README自认不拥有全部PDF版权。分级 D类，排除，不下载不训练。仅作地区覆盖线索。

### Hugging Face（API核文件）
4. nanyang-technological-university-singapore/hkcancor：API200，cc-by-4.0，siblings仅3文件（脚本+README），10801句约23万词转写文本，无完整音频。A类文本候选（既有5条之一），未入库。
5. wolfofbackstreet/cantonese-english-translation-sft：API200，cc-by-4.0，9文件含 train/val parquet；源头 Pangeanic 粤英平行语料15万句对 CC-BY-4.0，须署名Pangeanic。分级 A类文本候选（翻译/释义训练方向，繁体书面粤语），底层语料构成待入库抽检，未下载。
6. MagicHub/magicdata-dialect-cantonese-tts-lite：API200，58文件含真实wav（广州粤语10分钟54句1说话人），README明示 CC BY-NC-ND 4.0 非商用（HF标签冲突按严口径）。C类，排除商业训练，未下载。
7. him0413/cantonese-qa-instructions：全合成粤语QA，CC-BY-NC-4.0，商业需付费授权。C类+合成数据，排除真实语料。
8. Naozumi0512/g2p-Cantonese-aggregate：68500粤语词/短语注音，许可“继承源材料 CC-BY-4.0 and others”不完整。B类待逐源核。
9. botisan-ai/cantonese-mandarin-translations：机翻平行语料，CC BY-NC-SA。C类+机翻，排除。

### Zenodo / 学术
10. 梅惠客家话词表 Zenodo records/24754884（syndict README引用）：API请求403，未取得文件，许可随GitHub登记CC BY-SA，待官方页面复核。B类待核（取得状态0）。
11. 《中国语言地图集》县级方言数据集 Zenodo records/15897647：搜索索引显示开放、含csv/xlsx及md5，API403未取得；属方言分布标签数据（地区/分类标签库方向），许可未核实前 B/D待核，不计语料。
12. CLDF现代汉语方言核心词（Zenodo，CC BY）：既有首条授权文本，A类文本候选，未入库质检。

### 抖音 / 快手 / B站（公开索引，线索级）
13. 抖音：公开索引实测到长沙话系列（马桶哥“方言趣谈”第61-66集，含“笸箩货”“慢点五种用法”等词例标题）https://www.douyin.com/video/7156442125108858142?source=Baiduspider 及长沙话剧情视频 https://www.douyin.com/video/7716127036327574457 ；此前粤语教学合集词例边/嘢/冇/咩/畀/唔。创作者版权、无训练授权，D类，仅词汇线索登记，不下载不提取音频不ASR。
14. 快手：本轮公开索引未返回可核快手方言视频直链，站内搜索此前登录BLOCKED。有效候选0，不伪造。
15. B站：公开索引多为二手教程文章（strlip.cn等SEO站，提及B站吴语/赣语教程但无可核BV号与字幕授权），未取得可核条目。D类线索，0入库。

## 多模态语料库建设状态（五库）
1. 词汇释义文本库：A类候选 HKCanCor、CLDF核心词、梅惠客家词表(CC BY-SA)、wikihan/Cantonese.md/yue-slang（S08.5登记）；入库0。
2. 句子上下文库：A类候选 HKCanCor句、粤英平行15万句对(CC BY)；入库0。
3. 音频库：A类真实音频取得0；C类大库 WenetSpeech-Yue/Wu、MagicData Lite 排除商业；Common Voice粤语CC0官方入口404等Mozilla回复。
4. 音频-转写对齐库：0（无合法取得音频，未做ASR对齐）。
5. 地区/口音/特征标签库：线索 Zenodo县级方言分布数据集（许可待核）、既有行政区划骨架；真实方言点0。

## 大模型辅助比对（AI推断与原始证据分开）
- 粤语唔/冇/咩/嘢/畀/边：抖音教学标题、HKCanCor转写常识、粤英平行语料高频粤字（嘅/係/唔/咗/喺）三源一致，证据强度中-高，待A类文本入库逐条对齐升级；AI比对结论不作标准答案。
- 长沙话“笸箩货/慢点五种用法”：抖音单源标题级，证据弱，待核验，不编造释义。
- 客家梅惠词表与梅县方言词典（D类PDF）地区同属梅州客家，但后者无授权不得用作训练证据，仅地区一致性线索。
- 冲突标记：MagicData HF标签apache vs README NC-ND（按严）；WenetSpeech-Wu HF标签apache vs 数据集NC口径（按严）；合成QA/机翻语料冒充真实风险已排除。

## 训练实验
未开展。原因：A类文本均未下载入库、未去重质检、未登记署名/SA义务与撤回隔离，按门槛不得启动；音频A类0。文本小规模实验前置条件：批准小样本下载 HKCanCor+梅惠客家词表+粤英平行语料抽样，核哈希/去重/繁简与口语真实性/署名登记后，再单独批准实验并报告数据量/配置/评估/模型版本。不得把AI生成数据冒充真实采集。

## 统计
- 新增候选登记：客家词表、粤英平行语料、g2p粤语(B)、Zenodo县级分布(B/D)、抖音长沙话线索(D) 等；累计候选口径仍以52为基线，本轮新增未并入正式计数，待GPT审查后统一编号，避免重复刷数。
- A类文本候选：既有5条 + 梅惠客家词表 + 粤英平行语料（均未入库）；A类音频候选：Common Voice粤语（未取得）。
- 实际取得：音频0条0小时，转写0条；可训练音频0，可训练文本0；真实方言点0。
- 地区覆盖：粤语最集中，客家新增A类词表，吴语仅C类大库+词库线索，赣湘仅D类线索/词典PDF，徽晋平话本轮0新增。全国覆盖未达成，不冒充。

## 下一步（需批准）
1. 小样本下载A类文本（HKCanCor、梅惠客家、粤英平行抽样）核哈希去重质检署名入库，达标后文本实验单独批准。
2. 等Mozilla回复恢复Common Voice粤语官方下载（A类音频突破口）。
3. Zenodo两条403记录换官方页面复核许可与文件。
4. 平台视频维持线索级，不下载训练。
