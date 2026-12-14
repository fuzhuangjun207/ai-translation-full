# S09.7 徽语、晋语、平话专项数据突破报告

等待 GPT 独立审查，不宣布通过。基线 s09-6-national-coverage abc68b589885bcc3aaf2bb8879375380dd8b6d51。未改 gh-pages（853ef7499a53b64f6c7134401d36a51ae410230e），未部署未合并，未联系机构/个人，未招募，未发邮件，未绕登录/付费墙，未下载平台音视频，未训练。

## 结论先行
三专项首次取得合法可下载的真实文本词表（A 类候选，CC BY-4.0 / CC0），但均为词级/字音级，不是自然对话句子；音频仍 0。按既有口径：可训练文本正式仍记 0（待 GPT 确认词级数据计入方式），可训练音频 0。不把词表冒充对话语料。

## 实际搜索记录（2026-12-14 实跑）
1. 搜索引擎 8 组：徽语/徽州话/绩溪话/歙县话、晋语/山西方言/太原话、桂南平话/ELAR、WenetSpeech-Wu 许可、CLDF Chinese dialect、ELAR Southern Pinghua、OpenSLR Shanxi Jin、"晋语"语料库录音转写。
2. Hugging Face API：search=Jin dialect / Pinghua / Hui dialect / Shanxi dialect 均返回 []（无数据集）；ASLP-lab/WenetSpeech-Wu 元数据实查（见纠错）。
3. GitHub API 仓库搜索 10 词：徽语、徽州话、绩溪话、晋语、太原话、山西方言、平话、桂南平话、Pinghua、Jin dialect corpus——结果多为无关仓库（小程序/宠物/书籍合集无 license），无可用方言语料仓库；Pinghua 结果为人名/地名仓库。
4. Zenodo API 6 词（Huizhou/Jin/Pinghua/徽语/晋语/平话）均 HTTP 403，未取得，未绕过。
5. CLDF/Lexibank 仓库逐个核 license 与 languages.csv/forms.csv 实际文件并下载校验（下）。

## 实际取得文件（已下载校验，哈希实测）
### 1) lexibank/liusinitic（《现代汉语方言核心词》CLDF 版）CC BY-4.0
- 来源 https://github.com/lexibank/liusinitic ，license 经 GitHub API 核实 CC-BY-4.0（署名义务）。
- cldf/languages.csv 2333 字节 SHA256 4e796ba750c9e93e86c2398a8bc4199b6501888b181276ca2c46de13575ccec0
- cldf/forms.csv 567187 字节 SHA256 7496caf7dd62373791d700c0eb05e154ed7f8d7f9c8a41fb5a9b060a07c70fca，共 4302 条。
- 三专项条目实测：绩溪 Jixi（徽语绩歙片）223 条；太原 Taiyuan（晋语并州片）234 条；桂林 Guilin（桂北平话，非桂南）203 条。含 IPA Form、Chinese_Characters、Morpheme_Glosses、Source=Liu2007。例：绩溪 怕 pʰo³⁵；太原 嘔嘞 tʰu⁵³ lə⁰；桂林 吐 tʰu²⁵。
- 判定：A 类文本候选（词级核心词表）。商业训练许可 CC BY 允许，须署名。不是句子/对话，不计句级训练集；可作词汇/发音对照训练候选，待审查确认。

### 2) SequenceComparison/houchinese（《现代汉语方言音库》CLDF 版）CC BY-4.0
- 来源 https://github.com/SequenceComparison/houchinese ，license CC-BY-4.0。
- cldf/languages.csv 1269 字节 SHA256 54dcbfb9827e38c7892232b27d7f559ac0ad17cb6f3294dc963325d360ca9492
- cldf/forms.csv 381075 字节 SHA256 e87436fd1de60ff85faca41d833ca0f50ef570719507b02434717c2d27cc1f5a，共 2789 条。
- 三专项：歙县 Shexian（徽语绩歙片）192 条；太原 Taiyuan（晋语）201 条；平话 0（无桂林/南宁点）。含汉字 Value + IPA Form，Source=Hou2004。例：歙县 日头 ni²²tʰju⁴⁴；太原 阳婆 jɒ̃¹¹pʰɒ̃¹¹、月明 ɥəʔ²mi⁴⁵。
- 判定：A 类文本候选（词级）。

### 3) cmu-llab/wikihan CC0-1.0
- 来源 https://github.com/cmu-llab/wikihan ，license CC0-1.0（GitHub API 核实）。
- wikihan-ipa.tsv 1117700 字节 SHA256 d6f3917736b4f86db80d893d4f4a6047b9ea59581b53aef81dd1588afbf2c6c9，21228 行。
- 列：Character/Middle Chinese/Cantonese/Gan/Hakka/Jin/Mandarin/Hokkien/Wu/Xiang。晋语 Jin 列非空 1409 条（单字 IPA）。徽语、平话无列（论文明言 Jin/Hui/Pinghua 为争议分组，数据集只含 Jin）。
- 判定：A 类文本候选（字音级，晋语单字读音）。源自 Wiktionary 众包，质量待抽检。

### 4) lexibank/beidasinitic CC BY-4.0（对照，无三专项）
- languages.csv 1915 字节 SHA256 b6410c7d5038605a99576d5efb9ae8285efab4dcef5eac7c3e08f6d4a816bf6c，18 点无徽/晋/平话点。仅登记。

## 音频候选（均未取得，不计可训练）
- ELAR Documentation of Wucun Pinghua（桂南平话·南宁五村）：https://www.elararchive.org/dk0566 ，Collection 0566，约 15h 音频 + 5h 视频，自然对话/叙事/仪式。访问为 ELAR 分级/协商访问，无明确商业 ML 训练许可，未下载。判定 B/C 待核，商业训练 BLOCKED。桂南平话与桂北平话（桂林）严格分开标注。
- AISHELL 晋语语音数据库 ASR10032：产品说明书称 950h（源自抖音/快手/B站等公开视频），付费商业产品，未购买；且底层平台视频权利链存疑。判定付费排除。
- ChildTalk 儿童语料含晋语变体（论文/门户页），数据获取与许可未核实，未下载。
- Phonemica 乡音苑：含晋语张呼片等真人录音+转写，授权/商用未公布，无批量下载说明，未下载。
- OpenSLR：检索结果为普通话库（MagicData RAMC CC BY-NC-ND、Primewords、AISHELL 普通话），山西籍说话人≠晋语语料，无晋语/徽语/平话库。
- 徽语音频：本轮未发现任何开放许可音频数据集（0 候选）。

## WenetSpeech-Wu 纠错（重要）
- HF API 实测 ASLP-lab/WenetSpeech-Wu：sha 6b179df7bcfac55a77ef800662be41f7c85482e0，siblings 仅 .gitattributes + README.md（总 30.1kB），无任何音频/数据文件可下载。
- cardData license=apache-2.0 是仓库/模型口径，不能等同底层 8000h 数据许可；8000h 为论文/README 声称，HF 上无对应实际数据文件。
- 判定：8000h 不计入取得/可训练；此前"吴语约8000h C类待核"更正为"声称规模、无实际文件、数据许可未明"。WenetSpeech-Yue/Chuan 同理须逐个核文件（Yue 此前已核数据集 CC BY-NC-4.0）。

## 全国覆盖矩阵更新（十大方言区）
- 粤语：文本 8394 句已入仓待确认，CC0 音频样本 3 条，音频可训练 0。
- 客家：词级已取得（梅惠词表）。
- 徽语：本轮新增 A 类词级文本候选 绩溪223+歙县192 条；音频 0 候选；句级 0。
- 晋语：新增 A 类词级/字音候选 太原234+201 条 + WikiHan 单字1409 条；音频仅付费/未授权候选；句级 0。
- 平话：新增桂北平话（桂林）203 条词级；桂南平话 ELAR 15h 音频候选（许可 BLOCKED）；两分支分开。
- 吴/赣/湘/闽/官话：已发现候选（Wenet 系列多非商用或无文件）；官话八片未逐片补完，不虚报。
- 统计口径不变：候选52基线/授权文本候选5/可训练文本正式0/可训练音频0。本轮词级条目为新增候选证据，待 GPT 判定计入口径。

## 下一步（需批准）
1. 词级 A 类数据（徽415/晋435+1409字音/桂北平话203）清洗去重、按点划分，做词汇-发音对照小实验（非对话/翻译）。
2. ELAR 桂南平话许可条款原文核查（只读公开条款，不联系存档者）。
3. 继续官话八片、闽语逐区搜索；徽语/晋语句级与音频继续找开放许可源。
