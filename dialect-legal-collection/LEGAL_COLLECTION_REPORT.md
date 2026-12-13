# 合法采集方言资源接入报告（2026-12-13）

原则：只用 A 类免费商用 / CC0 / CC-BY / MIT / Apache 已核条款资源；不抓未授权音视频；不重新托管 Common Voice；不识别说话人；未验证不标支持；缺失标 missing。

## 可直接接入（A类）
- Common Voice 粤语 yue（CC0，约307h录制/211h验证，以官方最新版为准）、zh-HK（约108h）、zh-CN（含口音元数据）、zh-TW；闽南语 nan 以官方当前语言列表为准，无则 missing。限制：禁止识别说话人、禁止重新托管/重新分享，须官方渠道获取，音频不入仓。
- 行政区划（CC-BY-4.0 数据）：省34/地级333/县2847/乡38749 已在阶段1导入。
- Tatoeba 例句（CC BY 2.0 FR 默认，逐句过滤）、中文维基词典方言词条（CC BY-SA，隔离表）、CSS10 中文（CC0，普通话基线非方言）、GeoNames（CC BY 4.0，村镇地名补充）、OSM（ODbL，隔离使用）。

## 模型只登记不下载
FunASR/SenseVoice/Fun-ASR-Nano（7方言与26口音分开）、CosyVoice（逐方言 unverified）、Whisper（MIT）、VoxCPM（搜索线索宣称9方言 Apache，未经官方核实，不标支持）。试听评测待阶段2批准。

## 明确排除
语保/zhongguoyuyan.cn 音视频（C需授权）、WenetSpeech-Chuan/Wu/Yue 原始音频（权利链未清）、KeSpeech/GLAD/MinSpeech（B非商用）、MagicData/Primewords/ST-CMDS（NC-ND）、AISHELL/THCHS-30（Apache 与学术免费表述冲突，待确认不列A）、DialectMap（无授权）、社交平台/私人录音。

## 采集执行清单
1. 官方下载 Common Voice 四个子集，本地索引（语言/时长/验证/口音），不入仓音频。
2. 文本：Tatoeba+维基词典导入，保留来源许可，SA 隔离。
3. 地名：GeoNames 补村镇，方言字段 missing 不虚构。
4. 自采：发音人授权（商用/训练/撤回）后按县-乡-村采样，真人入可信视图。
5. 模型阶段2逐方言试听。

真实覆盖：合法语音目前主要粤语+普通话口音；川/吴/湘/赣/客/晋/徽等无 A 类大规模语音，标 missing，靠自采+模型评测补，不冒充。
