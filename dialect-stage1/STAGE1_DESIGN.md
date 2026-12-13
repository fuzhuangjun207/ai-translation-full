# 方言阶段1设计与材料

批准范围执行: 五级骨架结构、十大分类+少数民族独立、语保公开元数据索引(不抓受限音视频)、覆盖/来源/授权/置信/版本、多点多口音多方言结构、前端选择器原型+缺失展示。不下载大音频、不训练、不购买、不改线上、不部署、不进阶段2。

## 补充核查
- WenetSpeech-Chuan/Wu/Yue: 仓库Apache-2.0仅代码/模型; 原始网络音频权利链未清, 三者分别记C类, 商用/训练须逐数据集向发布方确认, 不得把代码许可当音频许可。schema source_registry分code_license/audio_license两列强制区分。
- Fun-ASR-Nano: 7种方言(粤/川/吴/闽南/客/湘/赣等以模型卡为准)与26种地域口音分开登记; 固定版本字段model_id+revision+model_card_url+verified_at, 升级须重测。当前仅登记计划, 未下载。
- Common Voice: CC0; 限制: 禁止识别说话人身份、禁止重新托管数据集、须守平台条款与隐私; 登记A类带限制说明。
- CosyVoice: 逐方言试听验证计划见COSYVOICE_VERIFICATION_PLAN.md; 未试听前一律标"未验证", 不按宣传18+标支持。
- 行政村(约48.9万,2022)与自然村(无全国统一公开总数)分开统计; 区划按年度版本division_year快照, 变更保留valid_from/to。
- AI合成与真人: data_origin枚举real_native/ai_synthetic/rule_generated, 可信视图只含real_native+verified+有授权。
- 发音人授权: speaker_consent表含范围/商用范围/训练许可/撤回时间与撤回效力(撤回后下架音频与派生训练集标记)。

## 覆盖统计(真实)
省级34/地级333/县级2846/乡级38712/行政村约48.9万(骨架可建); 语保点1802(汉语方言1171)约四成县级; 乡镇村方言无全国公开库标missing。详见coverage_stats.json。

## 文件
schema.sql, dialect_taxonomy.json, coverage_stats.json, source_authorization_registry.json, selector_prototype.html, COSYVOICE_VERIFICATION_PLAN.md, test_stage1.py, TEST_LOG.txt
