# Schema v1 -> v2 迁移说明（S04 第二阶段整改）

基线：`dialect-stage2` 分支 `fe5f1b8619c664288ac222d15ea4304b308b1d51`
（schema v1）。本整改在独立分支 `dialect-stage2-fix` 上进行，未改
gh-pages、未部署、未覆盖 v79、未覆盖历史证据文件（旧证据对应 v1 schema
哈希，保留原样；新证据用新文件名）。

## 变更总览

新增表：`schema_version`、`session_context`、`source_authorization`、
`audit_log`、`authorization_review_queue`、`dataset_membership`、
`backup_restore_log`。
新增列：`data_source.rights_status/revoked_at/expires_at`；
`consent_record.scope_redistribution/expires_at`；
`corpus_record.consent_id/source_authorization_id`；
`record_version_log.before_json/after_json`（change_type 增加 `upgrade`）。
`audio_file.consent_id/speaker_id` 改为 NOT NULL。
新增视图：`usable_text_corpus`（`usable_corpus` 为其别名）、
`usable_commercial_corpus`、`usable_training_corpus`、`usable_export_corpus`、
`candidate_corpus`、`archived_corpus`、`corpus_rights_state`、
`tombstone_violations`；`point_coverage/coverage_summary/grade_stats`
口径重做（条数/点数分开，全部从可用视图取）。
触发器由 6 个增至 50+：授权/同意五范围、granted 与 A 升级核查、审计
append-only、墓碑状态机、用途集入集、物理删除拒绝等，见 schema.sql 注释。

## 迁移步骤（fail-closed，不自动继承 v1 可用状态）

v1 库没有真实授权记录，v1 的 `authorization_status='granted'` 与
`authorization_proof` 非空在 v2 下**不构成授权**。因此不提供原地
ALTER 脚本冒充迁移；按以下顺序重建：

1. 备份 v1 库并导出墓碑/撤回清单（v1 `data_deletion_log` + withdrawn
   语料/音频 + 已撤回同意），恢复/重建后先重放（见下）。
2. 用 v2 `schema.sql` 建新库，连接须 `PRAGMA foreign_keys=ON;
   PRAGMA recursive_triggers=OFF;`，写事务前设
   `session_context.actor/basis`。
3. 导入行政区划/分类/方言点/发音人；同意记录补 `scope_redistribution`
   （v1 未采集该范围时填 0，不得推导为 1），范围全空者不得导入为有效同意。
4. 逐来源登记 `source_authorization`（许可、证明、五范围、有效期、
   授权人、依据），经复审 `approved` 后，来源层置
   `license/rights_status=confirmed` 及商业/再分发四态。未登记者
   权利保持 unknown，相关语料只进候选集。
5. 语料以 B/C、`authorization_status='pending'` 导入（A 不得直插；
   B 须先有有效文字授权），核对 `consent_id/source_authorization_id`
   关联；授权齐全后再置 granted；有 correct 核验记录者再升级 A。
   每次更新 `version=version+1`。
6. 音频须有 `scope_audio=1` 的有效同意与来源录音授权才可登记。
7. 重放第 1 步墓碑清单，确认 `tombstone_violations` 为空；跑
   `tools/dialect_quality_check.py --db <库>` 与三套测试留证据。

## 备份恢复

```bash
python3 tools/replay_tombstones.py export <主库.sqlite> tombstones.json
# 恢复旧备份到 restored.sqlite 后、开放读取前:
python3 tools/replay_tombstones.py replay restored.sqlite tombstones.json <操作者> <依据>
# 退出码非 0 或 tombstone_violations 非空: 不得开放读取
```

## 应用适配要点

- 读产品数据只读可用视图，不直读 `corpus_record`；商业/训练/导出分别
  读对应视图或经 `dataset_membership` 入集。
- 覆盖展示区分条数与点数、候选/建档/真实/核验/录音，不得用建档或
  候选冒充真实覆盖。
- 审计时间 UTC；`actor='unattributed'` 的审计行须在质量检查中清零
  （授权类变更无操作者已被触发器拒绝）。
