# S09.2/S09.3 整改交付报告

等待GPT独立审查，不宣布通过。未改gh-pages，未部署，未合并。

## S09.2文本数据实际提交
- 本整改分支提交 train/val/test JSONL实际数据文件（此前仅本地，现已随本提交入仓）：
- data/hkcancor_train.jsonl：8394行，165881字，1705511字节，46段对话，SHA256 9c8640af80dfcc22c1f75f45b6668c799d0cd93ab0df79930e1d3cb3fc81c364
- data/hkcancor_val.jsonl：1117行，19868字，220291字节，6段对话，SHA256 43dd05812395c31f8b99f1e48aac67556d07ef879e2e5b3a0edd2f193d859ca9
- data/hkcancor_test.jsonl：1290行，25143字，259700字节，6段对话，SHA256 72c04ec6f93edbb34ad7f33353d40e4626392355d45bf746f83fa22609e618ce
- 每行字段 text/source/license/region/dialect/conversation，保留来源、CC BY-4.0许可、地区、对话编号；署名与改动说明见 data/ATTRIBUTION.md；清单 data/manifest.json；可重复运行校验脚本 parse_and_split.py（实跑：8394/46、1117/6、1290/6，对话集合两两交集为空，PASS）。
- 口径更正：此前报告称62段对话/train 50段，实际JSONL为58段（46+6+6），差4段原因待核（可能为空/无句文件），以实际文件为准，不沿用旧数字。
- 原始zip 961514字节 SHA256 09223963b8756254e15353cad843f8a4b0cbc4b9223dc8a8fa27fb1cf846057e；处理后文本即上述JSONL，原始标注未改写混入AI文本。

## S09.3音频整改
- 三条metadata对应关系与原始转写已补齐（第2、3条此前PENDING，现绑定）：见 audio_metadata.json。
- 样本1 saamgwokjinji_029_201.wav 7.623s SHA256 2ef7c275639f89c8c93d4e68d118d6afc15ff8a1169b89d730ccb78dbcd946e8 转写「當今天下嘅英雄，就係使君你，同我喇。」
- 样本2 seoiwuzyun_030_266.wav 8.908s SHA256 88a17c64cc01f9c5a85d5045450f7c5f8bf1d54b7eaf53ff618146c547da9ce0 转写「武松見到隻老虎返轉頭唄，就雙手捹起條棍出盡平生之力，將條棍喺半空中劈落去嘞喎。」
- 样本3 mouzaakdung_004_053.wav 5.433s SHA256 215f31cb992b17d11216e78d4ce049af80ee26d153a6a2cdaec7179e969ad9bc 转写「佢連珠炮噉話：孟錦雲，你反動透頂，你反對毛主席，你罪該萬死！」
- ASR对照：本机无ASR环境（faster_whisper/whisper/vosk/funasr/transformers均不可用，2026-12-14实查），ASR原始输出PENDING，不编造；独立母语听辨PENDING。
- 适用范围：单说话人张悦楷讲古体，非自然多说话人对话；CC0为发布方声明，1980年代电台录音底层权利链无原始授权文件，样本继续隔离，可训练音频仍0。

## 模型训练准备
- 字符三元基线保留（val困惑度264.07/test229.51，S09.4复现229.37），明确非神经微调。
- 神经实验设计（数据审查通过后启动）：任务=粤语语言建模（非翻译监督）；小模型LoRA同划分对比基线，记录配置/产物/独立test；本机无PyTorch，未实跑，不冒充。

## 统计
可训练文本8394句待审查确认（正式口径仍0）；可训练音频0；取得音频3条21.964秒隔离中。
