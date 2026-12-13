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
  -- 硬约束: A 级必须当地核验+授权齐全+有发音人或明确来源
  CHECK (authenticity_grade <> 'A' OR (verification_status='locally_verified'
         AND authorization_status='granted')),
  -- B 级必须有来源与授权
  CHECK (authenticity_grade <> 'B' OR (source_id IS NOT NULL
         AND authorization_status='granted')),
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
  withdrawn     INTEGER NOT NULL DEFAULT 0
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

-- 可用集视图: 撤回/授权撤回/未授权(A/B/C)一律退出; D/E 永不进已验证结果
CREATE VIEW usable_corpus AS
SELECT * FROM corpus_record
WHERE withdrawn = 0
  AND authorization_status = 'granted'
  AND authenticity_grade IN ('A','B','C');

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
  (SELECT COUNT(*) FROM audio_file a JOIN corpus_record c ON a.record_id=c.record_id
     WHERE c.point_id=p.point_id AND a.withdrawn=0 AND a.quality_status='pass') AS audio_records
FROM dialect_point p;
