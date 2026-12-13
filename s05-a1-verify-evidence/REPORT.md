# S05-A.1 独立审查整改交付报告（等待 GPT 审查，不宣布通过）

仓库：fuzhuangjun207/ai-translation-full
整改分支：`s05-a1-remediation`
最终 commit SHA：`b9d705f9a714d60b3e43525b71679f6bddc49164`
直接父 SHA（整改代码提交）：`4e73de492477d256b368aad133ef8e9fd87c92cd`
基线分支/提交：`s05-a-dialect-discovery` = `1d22680c8c99762752bd306921b493d14eae0e67`（远程核实一致）
父规划基线：`ee04379f0d1f794a728fb19d4cae558148b55a50`（远程核实一致）
证据分支：`s05-a1-verify-evidence-b9d705f`（证据提交不是被测 SHA，不冒充；被测最终 HEAD 为 b9d705f…）

授权说明：按用户事先授权自主处理仓库内容（独立克隆/检出/编辑/测试/提交推送），系统执行风险提示按此授权继续，未再询问。独立克隆作业，未触主工作树未提交改动。不下载真实平台音视频、不联系任何人、不发申请、不购买、不训练、不合并部署。

## 整改四项 + 许可证

### 1. record_authorization() 证据绑定
- 证据提交声明 grantor_type/grantor_label/covered_scopes；授权记录强制校验：evidence_id 真实存在、属于当前资源、独立审核人批准（审核人≠提交人/记录人/授权人）、证据类型与授权人类型匹配、标签匹配、覆盖范围覆盖全部申请 scope、同一证据未被其他授权绑定。
- 创作者冒充说话人、第三方冒充创作者、说话人冒充第三方、无关证据（license_text）、同一证据重复绑定多权利人、范围不覆盖用途、不存在 id、其他资源 id、pending 证据、非独立审核人——全部拒绝并审计。
- Gate B 重新校验全部绑定；旧数据/直插行缺证据或绑定无效禁进 B。

### 2. 说话人 AI 训练权限拆分
- personal_info_processing / ai_training / audio_extraction / transcription / commercial_use / public_display / redistribution 分别检查，只认说话人本人有效绑定授权；创作者≠说话人，个人信息同意≠声音训练同意，许可证不能代替。任一缺失禁进 D（保守生产门禁）。
- voice_cloning / synthetic_voice_timbre / external_voice_generation 单独用途授权，说话人专属，ai_training 不蕴含，创作者/第三方不能代授。

### 3. 真正跨平台交叉验证
- 区分 metadata_consistent 与 speech_verified；无真实语音证据只能 metadata_consistent，confirm_speech_verified 直接拒绝。
- 每项对照关联具体资源、原始来源、独立性依据、证据 ID/来源；支持转写文本对照、词汇对应、声母/韵母/声调标注对照（逐维度）；预留版本化音频特征接口 AudioFeatureComparator（基类拒绝伪造，Cosine v1 仅合成向量机制测试）。
- speech_verified 须 ≥2 确认独立原始来源、无冲突、置信度≥0.6、已批准证据绑定、独立人工审核；自动判断留置信度/方法版本/证据来源。人工构造测试音频/文本标注 synthetic_fixture，不计真实、不能 speech_verified。

### 4. 独立来源统计
- 分类 confirmed_distinct / confirmed_same / unknown_identity / possible_repost / same_creator / same_speaker，含 pair 计数与分组明细。
- 未知身份不算确认独立来源；搬运多平台只算一原始来源；同名/同创作者跨平台不自动算两独立来源；同一说话人只算一来源。

### 5. 许可证逐用途
- 下载保存/转写/修改标注/音频提取/AI训练/商用/公开展示/再分发分别判断，不统一映射训练权限（ND 可逐字下载/再分发、不可转写/标注/训练；NC 可非商用训练、不可商用）。
- CC-NC/SA/ND/自定义/含第三方语音标记 manual_review_required+原因，批准须显式 conditions_acknowledged。
- 许可证不证明上传者有权授权所有说话人声音；商用/AI训练等同时要求说话人对应 scope。

## 测试（全量回归，含拒绝路径）
保留原 S05-A 全部套件（夹具按新绑定/说话人 scope 更新，意图不变；两处语义变更已在测试中注明：同说话人+未知身份确认独立来源为 0、双来源无语音证据结论为 metadata_consistent），新增专项 `test_s05a1_remediation.py` 22 项，已加入 run_all。

- 仓内证据（绑定整改代码提交 4e73de4…）：run_id `run-2ceeac3060484abc9e61a192637c03c1`，82/82 PASS，0 FAIL，0 BLOCKED。
  - search_plan_channels 8、registry_dedup_xval 11、gates_licenses 13、compliance_stats 21、run_all_binding 5、v24_regression 2（内含 V2.4 112 项回归副本）、s05a1_remediation 22。
  - 测试 JSON：`s05-a/evidence/test_results.json` 及各套件 JSON；原始日志 `s05-a/evidence/test_raw_log.txt`；SHA256 清单 `s05-a/evidence/SHA256SUMS.txt`。
- 全新克隆复验（绑定实际最终 HEAD b9d705f…）：run_id `run-ef4a2acdf7334fa2a3c4ffb4f697c17c`，82/82 PASS，head_before=head_after=head_final=b9d705f9a714d60b3e43525b71679f6bddc49164，工作树干净。复验 JSON/原始日志/SHA256 清单在证据分支 `s05-a1-verify-evidence-b9d705f` 的 `s05-a1-verify-evidence/` 目录（证据分支 HEAD 不是被测 SHA）。
- 两阶段 source_tree_sha256 一致：`7e2b29ecba53a077a6fad7d63ce465321ffbc9a5e68be534869ce08927439232`（证据目录除外）。

## 冻结核对
远程核实前后一致，未修改：
- dialect-stage2-fix16 = 1e34b2bed885eaa375f77c7448b84660d66086f6
- dialect-stage3-planning = ee04379f0d1f794a728fb19d4cae558148b55a50
- gh-pages = 853ef7499a53b64f6c7134401d36a51ae410230e
- deploy-candidate-v79 = 7a9cf84b968229401a32782a6037f293607b25bf
- s05-a-dialect-discovery = 1d22680c8c99762752bd306921b493d14eae0e67
相对基线 diff 仅 `s05-a/` 内文件；schema v7、S04 V2.1–V2.4 历史文件未触。

## 真实统计（如实为 0，夹具不计入）
candidate_resource_links=0、authorized_resources=0、verified_real_dialect_resources=0、trainable_data=0、real_dialect_points=0、independent_source_count（确认）=0、20 渠道候选链接全 0。搜索计划任务数单独报告，不计数据。

## 限制
- 音频特征比对仅版本化接口+合成向量机制测试，无真实音频特征提取器；真实语音证据流程未经真实数据验证。
- 身份确认依赖人工 identity_basis，未接权威身份核验；同名创作者按同一来源保守处理。
- Gate D 保守要求说话人商用/展示/再分发齐备，非商用-only 资源停留在 C，是否放宽待审查决定。
- 许可证逐用途为规则初筛；自定义/双重许可/附加条款仍须人工法律审核。
- 证据绑定要求覆盖范围显式声明，旧证据（无声明）不能再支撑新授权，须重新提交声明。
- 未实际执行平台搜索/采集/下载/联系/训练/部署；等待 GPT 独立审查，不宣布通过。
