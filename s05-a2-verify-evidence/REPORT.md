# S05-A.2 独立审查整改交付报告（等待 GPT 审查，不宣布通过）

仓库：fuzhuangjun207/ai-translation-full
整改分支：`s05-a2-remediation`
最终 commit SHA：`1d383027b018144cc3cdfbaf9fd322308b7aef3b`
直接父 SHA（整改代码提交）：`3a0f14152e53f5a9978236ca7619041f59f4ebd3`
基线分支/提交：`s05-a1-remediation` = `b9d705f9a714d60b3e43525b71679f6bddc49164`（远程核实一致）
证据分支：`s05-a2-verify-evidence-1d38302`（证据提交不是被测 SHA，不冒充；被测最终 HEAD 为 1d38302…，复验证据在该分支 `s05-a2-verify-evidence/` 目录）

授权说明：按用户事先授权自主同意处理仓库内容（独立克隆/检出/编辑/测试/提交推送），系统执行风险提示按此授权继续，未再询问。独立克隆作业，未触主工作树未提交改动。不下载真实平台音视频、不联系创作者/说话人/机构、不发送授权申请、不购买数据、不真实训练、不合并部署。真实数据如实为 0，夹具不计入。

## 整改一：claimed 身份被误计 confirmed 已修复

- 身份三级：`unknown`（无显示名）/ `claimed`（仅自声明、未经独立核验，待核验）/ `confirmed`（有独立身份核验证据）。登记有显示名默认 `claimed`。
- 只有有效 `confirmed` 计入 `confirmed_independent_source_count`；`claimed` 计入 `claimed_identity_group_count`（待核验），`unknown` 计入 `unknown_identity_group_count`，合计 `pending_identity_verification_group_count`，均不计已确认。
- 配对 `confirmed_distinct` 要求双方均有效 confirmed 且身份证据不同；`claimed+claimed`、`claimed+confirmed`、`unknown+claimed` 均为 `unknown_identity`，不得仅凭显示名判断独立；`claimed+confirmed` 已确认数只计 confirmed 一方（1），不能确认多来源佐证。
- `identity_basis` 只是备注字符串，必须关联真实证据记录：登记自声明 confirmed 直接拒绝；`confirm_creator_identity()` 要求身份核验类证据真实存在、属于当前资源、独立审核批准、非 hash-only、非合成夹具，身份审核人独立于证据提交人/资源提交人/创作者。旧数据/直插行只有字符串依据的 confirmed 在 `effective_identity_status()` 中降级为 claimed。
- 身份审核撤销（`revoke_creator_identity()`）或身份证据撤回/失效后，重新计算独立来源统计，依赖结论自动降级 `unknown / pending_review`；交叉验证审核时实时重算，不认过期计数。

## 整改二：语音比对双方证据绑定已修复

- `add_speech_comparison()` 明确 `resource_a_id / resource_b_id`，分别绑定 `evidence_a_ids / evidence_b_ids`（旧平铺 `evidence_ids` 按所属资源拆分后仍逐侧校验）。A 须有属于 A 的已批准证据，B 同理；对方/第三方证据不能替代，同一证据供双方拒绝，缺任意一方拒绝真实比对且拒绝 `speech_verified`，不得因任意一方有批准证据就认为整个比较有支撑。
- 类型匹配：转写比较须转写证据；声母/韵母/声调比较须标注证据；词汇对应须词汇标注证据；音频特征比较须真实合法音频特征来源及 `extractor_version` 提取版本，缺版本拒绝。pending/hash-only 证据拒绝。
- `synthetic_fixture` 证据不能进入真实语音验证；合成夹具比对标注 fixture，不计真实、不能 `speech_verified`。
- 双方有效才进入待审核（`pending_review`）；保存每方证据 ID、SHA256、资源 ID、来源链接、内容版本、证据类型、提取版本与比较方法版本（`evidence_binding` 快照 + `method_version`）。
- `speech_verified` 审核时重新校验双方绑定（旧数据/直插一侧证据行同样被拒）；证据撤回/失效后比对标记 `invalidated`，结论降级 `unknown / pending_review` 重新审核。

## 整改三：审核人身份生产限制

- `reviewer`/`submitted_by` 主要是字符串，自审检查仅字符串相等、可冒充，明确标记**仅隔离测试、非生产级可信身份，不得宣传生产级可信**（代码常量 `REVIEWER_IDENTITY_LIMITATION`，`production_grade_trusted_identity=False`，生产统计暴露；文档 `s05-a/09_S05A2_REMEDIATION.md`）。
- 生产接入要求已编写：认证账号（OIDC/SSO、MFA、身份核验）、角色权限（RBAC 最小权限）、独立审核（账号级职责分离）、操作日志（不可篡改审计）、账号撤销（即时生效+历史批准复核）、权限审计（定期审计与复认证）。本轮不开发真实账号系统。

## 测试（全量回归，含拒绝路径）

保留原 S05-A 与 S05-A.1 全部套件（夹具按新语义更新、意图不变：claimed 不再计 confirmed、确认身份改走证据绑定、语音比对改双方证据，语义变更已在测试中注明），新增专项 `test_s05a2_remediation.py` 18 项：两个 claimed 不得计两已确认、claimed+confirmed 不得自动独立、confirmed+confirmed 有效依据才允许、unknown+claimed 不计已确认、身份撤销降级；A有B无/B有A无/两边都无拒绝、双方自有有效证据进待审核、A用B证据拒绝、同一资源证据供双方拒绝、类型不匹配拒绝、证据撤回降级、合成证据不能冒充真实；审核人限制标记；生产统计为 0。已加入 `run_all`。

- 仓内证据（绑定整改代码提交 3a0f141…）：run_id `run-7b3e023c755941fa8de9c5cf5df1a12f`，100/100 PASS，0 FAIL，0 BLOCKED。
  - search_plan_channels 8、registry_dedup_xval 11、gates_licenses 13、compliance_stats 21、run_all_binding 5、v24_regression 2（内含 V2.4 112 项回归副本）、s05a1_remediation 22、s05a2_remediation 18。
  - 测试 JSON：`s05-a/evidence/test_results.json` 及各套件 JSON（含 `test_results_s05a2_remediation.json`）；原始日志 `s05-a/evidence/test_raw_log.txt`；SHA256 清单 `s05-a/evidence/SHA256SUMS.txt`；生产统计 `s05-a/evidence/production_stats.json`。
- 全新克隆复验（绑定实际最终 HEAD 1d38302…）：run_id `run-ae5ae10e7e374655b5ce01355b22bc77`，100/100 PASS，head_before=head_after=head_final=`1d383027b018144cc3cdfbaf9fd322308b7aef3b`，工作树干净。复验 JSON/原始日志/SHA256 清单/生产统计/run_all 标准输出在证据分支 `s05-a2-verify-evidence-1d38302` 的 `s05-a2-verify-evidence/` 目录（证据分支 HEAD 不是被测 SHA）。
- 两阶段 source_tree_sha256 一致：`de04e8919814e4aed3b401ce26385f1195db015fc33eb2bfbc4814a31d98ef09`（证据目录除外）。

## 冻结核对

远程核实前后一致，未修改：
- dialect-stage2-fix16 = 1e34b2bed885eaa375f77c7448b84660d66086f6
- dialect-stage3-planning = ee04379f0d1f794a728fb19d4cae558148b55a50
- gh-pages = 853ef7499a53b64f6c7134401d36a51ae410230e
- deploy-candidate-v79 = 7a9cf84b968229401a32782a6037f293607b25bf
- s05-a1-remediation = b9d705f9a714d60b3e43525b71679f6bddc49164（基线）
相对基线 diff 仅 `s05-a/` 内 23 个文件；schema v7、S04 V2.1–V2.4 历史文件未触。

## 真实统计（如实为 0，夹具不计入）

candidate_resource_links=0、authorized_resources=0、verified_real_dialect_resources=0、trainable_data=0、real_dialect_points=0、independent_source_count（确认）=0、claimed_identity_group_count=0、unknown_identity_group_count=0、20 渠道候选链接全 0。搜索计划任务数单独报告，不计数据。

## 限制

- 身份确认依赖人工提交并审核的身份核验证据记录，未接权威身份核验渠道；同名创作者保守按同一来源处理。
- 音频特征比对仍仅版本化接口+合成向量机制测试，无真实音频特征提取器；真实语音证据流程未经真实数据验证（真实数据为 0）。
- 审核人/提交人仅字符串，仅隔离测试，非生产级可信身份；生产账号/权限/审计体系未开发（要求见整改三）。
- Gate D 保守要求说话人商用/展示/再分发齐备、许可证逐用途为规则初筛等 S05-A.1 限制不变。
- 未实际执行平台搜索/采集/下载/联系/训练/部署；等待 GPT 独立审查，不宣布通过。
