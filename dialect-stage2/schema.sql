-- 全国方言数据库 Schema v1 (SQLite 方言, 可迁移 PostgreSQL)
-- 原则: 行政区划 != 方言覆盖; D/E 级不计真实覆盖; 缺失显式标记, 禁止编造补齐;
--       未授权不入库(正式表); 撤回保留审计痕迹但退出可用集。
PRAGMA foreign_keys = ON;

-- 1. 全国行政区划 (与方言数据分离存储, 区划调整不删方言历史)
CREATE TABLE admin_division (
  code          TEXT PRIMARY KEY,              -- 行政区划代码(来源原样保存)
  name          TEXT NOT NULL,
  parent_code   TEXT REFERENCES admin_division(code),
  level         TEXT NOT NULL CHECK (level IN ('country','province','prefecture','county','township','village')),
  division_type TEXT,                          -- 市/县/区/镇/乡/街道/行政村/自然村...
  former_names  TEXT,                          -- JSON 数组, 无资料为 NULL 并在 missing_fields 标注
  valid_from    TEXT, valid_to TEXT,           -- 生效区间, 未知为 NULL
  source_id     TEXT,                          -- -> data_source
  data_version  TEXT NOT NULL,
  missing_fields TEXT NOT NULL DEFAULT '[]'    -- JSON 数组: 明确缺失的字段名
);

-- 2. 方言分类 (大类/片/小片, 少数民族语言独立建类, 不得并入汉语方言)
CREATE TABLE dialect_classification (
  class_id      TEXT PRIMARY KEY,
  parent_id     TEXT REFERENCES dialect_classification(class_id),
  level         TEXT NOT NULL CHECK (level IN ('group','subgroup','cluster','subcluster','local_variant')),
  name          TEXT NOT NULL,                 -- 如 吴语/赣语/客家话... 具体归属须有出处
  local_self_name TEXT,                        -- 当地自称, 无调查为 NULL
  geographic_scope TEXT,
  source_id     TEXT,
  credibility   TEXT NOT NULL DEFAULT 'unverified'
                CHECK (credibility IN ('verified','sourced','unverified','disputed')),
  dispute_note  TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending'
                CHECK (review_status IN ('pending','approved','rejected'))
);

-- 3. 方言点 (县/乡镇/村级; 同一行政区可多点, 同一方言可跨区)
CREATE TABLE dialect_point (
  point_id      TEXT PRIMARY KEY,
  admin_code    TEXT NOT NULL REFERENCES admin_division(code),
  class_id      TEXT REFERENCES dialect_classification(class_id), -- 未核实归属为 NULL
  point_name    TEXT NOT NULL,                 -- 调查点名称(具体乡镇/村, 不得用省级标签冒充)
  granularity   TEXT NOT NULL CHECK (granularity IN ('county','township','village')),
  local_self_name TEXT,
  survey_status TEXT NOT NULL DEFAULT 'not_collected'
                CHECK (survey_status IN ('not_collected','planned','collecting','collected','verified')),
  source_id     TEXT,
  missing_fields TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX idx_point_admin ON dialect_point(admin_code);

-- 8(先建). 数据来源及授权
CREATE TABLE data_source (
  source_id     TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  organization  TEXT,
  source_type   TEXT NOT NULL CHECK (source_type IN
                ('field_collection','public_dataset','academic','local_records','legacy_hardcoded','ai_generated')),
  url           TEXT,
  license       TEXT,                          -- 许可原文/名称, 未核实为 NULL
  commercial_use TEXT NOT NULL DEFAULT 'unknown'
                CHECK (commercial_use IN ('allowed','forbidden','unknown','needs_application')),
  redistribution TEXT NOT NULL DEFAULT 'unknown'
                CHECK (redistribution IN ('allowed','forbidden','unknown','needs_application')),
  authorization_proof TEXT,                    -- 授权证明文件引用(路径/编号), 无为 NULL
  obtained_at   TEXT,
  notes         TEXT
);

-- 7. 发音人匿名信息 (不存真实姓名/身份证/联系方式于语料库; 联系方式另库隔离)
CREATE TABLE speaker (
  speaker_id    TEXT PRIMARY KEY,              -- 匿名编号, 如 YS-2026-001
  point_id      TEXT REFERENCES dialect_point(point_id),
  age_band      TEXT CHECK (age_band IN ('18-29','30-44','45-59','60-74','75+','unknown')),
  gender        TEXT CHECK (gender IN ('female','male','other','undisclosed')),
  local_years   INTEGER,                       -- 当地生活年限, 未知 NULL
  native_use    TEXT,                          -- 本地使用情况(母语/日常使用/仅能听懂...)
  consent_id    TEXT,                          -- -> consent_record, 无同意书不得采集
  missing_fields TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE consent_record (
  consent_id    TEXT PRIMARY KEY,
  speaker_id    TEXT NOT NULL REFERENCES speaker(speaker_id),
  signed_at     TEXT NOT NULL,
  scope_text    INTEGER NOT NULL DEFAULT 0,    -- 文字数据授权 0/1
  scope_audio   INTEGER NOT NULL DEFAULT 0,    -- 录音授权
  scope_commercial INTEGER NOT NULL DEFAULT 0, -- 商业使用单独授权, 默认否
  scope_ai_training INTEGER NOT NULL DEFAULT 0,-- 模型训练单独授权, 默认否
  retention     TEXT,                          -- 保存期限
  document_ref  TEXT NOT NULL,                 -- 签署文件存档引用
  withdrawn_at  TEXT                           -- 撤回时间, 非空即退出可用集
);

-- 4/5. 语料主表 (词汇与句子/上下文统一, record_type 区分)
-- 真实性分级: A 当地核验真实语料 / B 有出处且合法授权公开语料 /
--             C 来源明确未当地核验 / D AI生成推断(仅草稿) / E 硬编码旧词条
CREATE TABLE corpus_record (
  record_id     TEXT PRIMARY KEY,
  record_type   TEXT NOT NULL CHECK (record_type IN ('word','phrase','sentence','dialogue','idiom')),
  point_id      TEXT REFERENCES dialect_point(point_id), -- D/E 旧数据可为 NULL 并标注
  admin_code    TEXT REFERENCES admin_division(code),
  class_id      TEXT REFERENCES dialect_classification(class_id),
  local_self_name TEXT,
  mandarin_text TEXT NOT NULL,                 -- 普通话原文
  dialect_text  TEXT NOT NULL,                 -- 当地方言原文(转写用字须经核验, 未定字标注)
  meaning       TEXT,                          -- 词义
  context       TEXT,                          -- 使用语境/例句上下文
  ipa           TEXT,                          -- IPA 或可靠读音标注, 无为 NULL
  tone          TEXT,                          -- 声调信息, 无为 NULL
  speaker_id    TEXT REFERENCES speaker(speaker_id),
  collected_at  TEXT,
  source_id     TEXT REFERENCES data_source(source_id),
  authenticity_grade TEXT NOT NULL CHECK (authenticity_grade IN ('A','B','C','D','E')),
  authorization_status TEXT NOT NULL DEFAULT 'missing'
                CHECK (authorization_status IN ('granted','missing','pending','withdrawn','not_applicable_legacy')),
  verification_status TEXT NOT NULL DEFAULT 'unverified'
                CHECK (verification_status IN ('unverified','locally_verified','disputed','rejected')),
  is_homograph  INTEGER NOT NULL DEFAULT 0,    -- 普通话与方言同形(占位风险标记)
  is_polysemous INTEGER NOT NULL DEFAULT 0,    -- 多义标记
  version       INTEGER NOT NULL DEFAULT 1,
  withdrawn     INTEGER NOT NULL DEFAULT 0,
  missing_fields TEXT NOT NULL DEFAULT '[]',
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  -- 硬约束: A 级必须当地核验+授权齐全+明确方言点与来源
  CHECK (authenticity_grade <> 'A' OR (verification_status='locally_verified'
         AND (authorization_status='granted' OR withdrawn=1) AND point_id IS NOT NULL AND source_id IS NOT NULL)),
  -- B 级必须有来源、方言点与授权
  CHECK (authenticity_grade <> 'B' OR (source_id IS NOT NULL AND point_id IS NOT NULL
         AND (authorization_status='granted' OR withdrawn=1))),
  -- C 级定义为来源明确但未当地核验: 无来源不得冒充 C; 未授权由 usable_corpus 排除
  CHECK (authenticity_grade <> 'C' OR (source_id IS NOT NULL AND point_id IS NOT NULL)),
  -- D 级永远不得标为已核验
  CHECK (authenticity_grade <> 'D' OR verification_status <> 'locally_verified')
);
CREATE INDEX idx_corpus_point ON corpus_record(point_id, authenticity_grade);
CREATE INDEX idx_corpus_mandarin ON corpus_record(mandarin_text);

-- 6. 真人录音及音频索引 (文件本体存对象存储, 库内只存索引与校验)
CREATE TABLE audio_file (
  audio_id      TEXT PRIMARY KEY,
  record_id     TEXT NOT NULL REFERENCES corpus_record(record_id),
  speaker_id    TEXT REFERENCES speaker(speaker_id),
  file_ref      TEXT NOT NULL,                 -- 存储引用, 不存公开直链于报告
  sha256        TEXT NOT NULL,
  format        TEXT, duration_ms INTEGER, sample_rate INTEGER,
  quality_status TEXT NOT NULL DEFAULT 'unchecked'
                CHECK (quality_status IN ('unchecked','pass','fail')),
  consent_id    TEXT REFERENCES consent_record(consent_id),
  withdrawn     INTEGER NOT NULL DEFAULT 0,
  deletion_status TEXT NOT NULL DEFAULT 'active'
                CHECK (deletion_status IN ('active','withdrawal_pending_delete','deleted')),
  deleted_at    TEXT,
  deletion_verified_by TEXT,
  CHECK (deletion_status <> 'deleted' OR (withdrawn=1 AND deleted_at IS NOT NULL)),
  CHECK (withdrawn=0 OR deletion_status <> 'active')
);

-- 9. 当地核验记录
CREATE TABLE verification_record (
  verification_id TEXT PRIMARY KEY,
  record_id     TEXT NOT NULL REFERENCES corpus_record(record_id),
  verifier_role TEXT NOT NULL,                 -- 当地使用者/研究者/采集员(匿名编号)
  verifier_id   TEXT NOT NULL,
  verdict       TEXT NOT NULL CHECK (verdict IN ('correct','incorrect','disputed','needs_context')),
  comment       TEXT,
  verified_at   TEXT NOT NULL
);

-- 10. 版本与撤回记录 (审计不可删)
CREATE TABLE record_version_log (
  log_id        TEXT PRIMARY KEY,
  record_id     TEXT NOT NULL,
  version       INTEGER NOT NULL,
  change_type   TEXT NOT NULL CHECK (change_type IN ('create','update','verify','withdraw','restore')),
  changed_by    TEXT NOT NULL,
  changed_at    TEXT NOT NULL,
  reason        TEXT,
  snapshot_json TEXT                           -- 变更前快照
);


-- 删除/撤回墓碑日志: 物理删除与备份清理的审计依据, 恢复备份时必须先重放墓碑
CREATE TABLE data_deletion_log (
  deletion_id   TEXT PRIMARY KEY,
  entity_type   TEXT NOT NULL CHECK (entity_type IN ('corpus_record','audio_file','speaker','consent_record')),
  entity_id     TEXT NOT NULL,
  reason        TEXT NOT NULL CHECK (reason IN ('consent_withdrawn','retention_expired','legal_request','duplicate','other')),
  requested_at  TEXT NOT NULL,
  primary_deleted_at TEXT,
  backup_purged_at TEXT,
  verified_by   TEXT,
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','primary_deleted','backup_purged','verified'))
);

-- ===== 数据库层硬约束触发器 (不依赖 Python 检查器) =====
-- A 不得直接 INSERT 伪造: 必须先以 B/C 入库, 写入当地核验记录, 再经升级触发器转 A
CREATE TRIGGER trg_corpus_no_direct_A BEFORE INSERT ON corpus_record
WHEN NEW.authenticity_grade='A'
BEGIN SELECT RAISE(ABORT,'A grade requires prior verification_record; insert as B/C then promote'); END;
-- B 必须指向带授权证明的来源
CREATE TRIGGER trg_corpus_B_proof BEFORE INSERT ON corpus_record
WHEN NEW.authenticity_grade='B' AND NOT EXISTS (
  SELECT 1 FROM data_source WHERE source_id=NEW.source_id
    AND authorization_proof IS NOT NULL AND TRIM(authorization_proof)<>'')
BEGIN SELECT RAISE(ABORT,'B grade requires data_source.authorization_proof'); END;
-- 等级升级: 仅 B/C -> A, 且已有 correct 核验记录 + 授权 granted; D/E 永不得升级/改级
CREATE TRIGGER trg_corpus_grade_change BEFORE UPDATE OF authenticity_grade ON corpus_record
WHEN NEW.authenticity_grade <> OLD.authenticity_grade AND NOT (
  OLD.authenticity_grade IN ('B','C') AND NEW.authenticity_grade='A'
  AND NEW.verification_status='locally_verified' AND NEW.authorization_status='granted'
  AND EXISTS (SELECT 1 FROM verification_record v WHERE v.record_id=OLD.record_id AND v.verdict='correct'))
BEGIN SELECT RAISE(ABORT,'grade change forbidden except B/C->A with correct verification_record'); END;
-- 撤回终局: withdrawn 与 authorization withdrawn 均不可逆, 不得经 UPDATE 回到可用集
CREATE TRIGGER trg_corpus_withdraw_terminal BEFORE UPDATE ON corpus_record
WHEN (OLD.withdrawn=1 AND NEW.withdrawn=0)
  OR (OLD.authorization_status='withdrawn' AND NEW.authorization_status<>'withdrawn')
  OR (OLD.withdrawn=1 AND NEW.authorization_status='granted')
BEGIN SELECT RAISE(ABORT,'withdrawal is terminal'); END;
-- 音频撤回/删除终局, 删除状态不可回退
CREATE TRIGGER trg_audio_withdraw_terminal BEFORE UPDATE ON audio_file
WHEN (OLD.withdrawn=1 AND NEW.withdrawn=0)
  OR (OLD.deletion_status='deleted' AND NEW.deletion_status<>'deleted')
  OR (OLD.deletion_status='withdrawal_pending_delete' AND NEW.deletion_status='active')
BEGIN SELECT RAISE(ABORT,'audio withdrawal/deletion is terminal'); END;
-- 同意撤回不可逆
CREATE TRIGGER trg_consent_withdraw_terminal BEFORE UPDATE ON consent_record
WHEN OLD.withdrawn_at IS NOT NULL AND NEW.withdrawn_at IS NULL
BEGIN SELECT RAISE(ABORT,'consent withdrawal is terminal'); END;

-- 可用集视图: 撤回/授权撤回/未授权(A/B/C)一律退出; D/E 永不进已验证结果
CREATE VIEW usable_corpus AS
SELECT c.* FROM corpus_record c
WHERE c.withdrawn = 0
  AND c.authorization_status = 'granted'
  AND c.authenticity_grade IN ('A','B','C')
  -- 发音人同意已撤回时, 即使语料行授权字段未同步, 也不得进入可用集
  AND NOT EXISTS (SELECT 1 FROM consent_record k
                  WHERE k.speaker_id=c.speaker_id AND k.withdrawn_at IS NOT NULL);

CREATE VIEW usable_audio AS
SELECT a.* FROM audio_file a
JOIN usable_corpus c ON c.record_id=a.record_id
WHERE a.withdrawn=0 AND a.deletion_status='active' AND a.quality_status='pass'
  AND NOT EXISTS (SELECT 1 FROM consent_record k
                  WHERE k.consent_id=a.consent_id AND k.withdrawn_at IS NOT NULL);

CREATE VIEW verified_corpus AS
SELECT * FROM usable_corpus
WHERE authenticity_grade = 'A' AND verification_status = 'locally_verified';

-- 分级统计视图 (D/E 单独统计, 不得并入真实覆盖)
CREATE VIEW grade_stats AS
SELECT authenticity_grade, COUNT(*) AS records,
       SUM(is_homograph) AS homographs, SUM(is_polysemous) AS polysemous
FROM corpus_record WHERE withdrawn = 0
GROUP BY authenticity_grade;

-- 方言点真实覆盖视图 (分子只认 A/B 且授权齐全)
CREATE VIEW point_coverage AS
SELECT p.point_id, p.point_name, p.survey_status,
  (SELECT COUNT(*) FROM corpus_record c WHERE c.point_id=p.point_id
     AND c.withdrawn=0 AND c.authenticity_grade IN ('A','B')
     AND c.authorization_status='granted') AS real_records,
  (SELECT COUNT(*) FROM corpus_record c WHERE c.point_id=p.point_id
     AND c.withdrawn=0 AND c.authenticity_grade='A'
     AND c.verification_status='locally_verified') AS verified_records,
  (SELECT COUNT(*) FROM usable_audio a JOIN corpus_record c ON a.record_id=c.record_id
     WHERE c.point_id=p.point_id) AS audio_records
FROM dialect_point p;

-- 真实覆盖率汇总: 按 DISTINCT 方言点统计, 同点多条语料只算 1 个点
CREATE VIEW coverage_summary AS
SELECT
  (SELECT COUNT(*) FROM dialect_point) AS total_points,
  (SELECT COUNT(DISTINCT c.point_id) FROM usable_corpus c
     WHERE c.authenticity_grade IN ('A','B') AND c.point_id IS NOT NULL) AS real_corpus_points_AB,
  (SELECT COUNT(DISTINCT c.point_id) FROM verified_corpus c
     WHERE c.point_id IS NOT NULL) AS locally_verified_points_A,
  (SELECT COUNT(DISTINCT c.point_id) FROM usable_audio a
     JOIN corpus_record c ON c.record_id=a.record_id
     WHERE c.point_id IS NOT NULL) AS audio_points,
  (SELECT COUNT(DISTINCT c.point_id) FROM usable_corpus c
     WHERE c.authenticity_grade='C' AND c.point_id IS NOT NULL) AS unverified_authorized_points_C;
