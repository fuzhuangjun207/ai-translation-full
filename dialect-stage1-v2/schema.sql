-- 方言阶段1整改 schema v2 2026-12-13
CREATE TABLE admin_division(code TEXT NOT NULL,name TEXT NOT NULL,level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 6), --5行政村 6自然村 分开
 parent_code TEXT,division_year INTEGER NOT NULL,valid_from TEXT,valid_to TEXT,status TEXT NOT NULL DEFAULT 'active',
 source TEXT NOT NULL,source_license TEXT NOT NULL,source_version TEXT NOT NULL,fetched_at TEXT NOT NULL,source_sha256 TEXT NOT NULL,
 PRIMARY KEY(code,division_year));
CREATE TABLE division_history_change(event_id TEXT PRIMARY KEY,year INTEGER,type TEXT,level INTEGER,
 old_code TEXT,old_name TEXT,old_path TEXT,new_code TEXT,new_name TEXT,new_path TEXT,doc_no TEXT,source TEXT,source_official TEXT,source_url TEXT);
CREATE TABLE dialect_taxonomy(code TEXT PRIMARY KEY,name TEXT NOT NULL,aliases TEXT,family TEXT,area TEXT,region_scope TEXT,
 is_han_dialect INTEGER NOT NULL,parent_code TEXT); -- 少数民族 is_han_dialect=0 独立模块
CREATE TABLE dialect_point(point_id TEXT PRIMARY KEY,admin_code TEXT NOT NULL,division_year INTEGER NOT NULL,locality_name TEXT,
 longitude REAL,latitude REAL,coverage_status TEXT NOT NULL CHECK(coverage_status IN ('verified','partial','pending','missing')),
 confidence REAL CHECK(confidence BETWEEN 0 AND 1),evidence TEXT,evidence_type TEXT CHECK(evidence_type IN ('field_survey','published_source','manual_review','unknown')),
 source_id TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE point_dialect_link(point_id TEXT NOT NULL,dialect_code TEXT NOT NULL,branch TEXT,local_name TEXT,share_note TEXT,
 PRIMARY KEY(point_id,dialect_code,branch)); -- 一县多方言/一乡多口音/一村多点;禁止县级自动复制到乡村
CREATE TABLE source_registry(source_id TEXT PRIMARY KEY,name TEXT NOT NULL,version TEXT,official_url TEXT,
 license_class TEXT CHECK(license_class IN ('A','B','C','D')),code_license TEXT,model_weight_license TEXT,audio_license TEXT,
 commercial_use TEXT,training_use TEXT,modification TEXT,redistribution TEXT,attribution TEXT,fee TEXT,
 verified_at TEXT,verification_basis TEXT,review_status TEXT NOT NULL);
CREATE TABLE model_registry(model_id TEXT PRIMARY KEY,name TEXT,revision TEXT,model_card_url TEXT,license TEXT,
 capability_claim TEXT,verified_capability TEXT NOT NULL DEFAULT 'unverified',verified_at TEXT,note TEXT);
CREATE TABLE speaker_consent(consent_id TEXT PRIMARY KEY,speaker_pseudonym TEXT,consent_scope TEXT NOT NULL,
 commercial_scope TEXT,training_allowed INTEGER NOT NULL DEFAULT 0,granted_at TEXT NOT NULL,expires_at TEXT,revoked_at TEXT,revocation_effect TEXT);
CREATE TABLE recording(recording_id TEXT PRIMARY KEY,point_id TEXT NOT NULL,
 data_origin TEXT NOT NULL CHECK(data_origin IN ('real_native','ai_synthetic','rule_generated')),
 consent_id TEXT,model_id TEXT,model_version TEXT,generated_at TEXT,source_id TEXT NOT NULL,
 review_status TEXT NOT NULL CHECK(review_status IN ('verified','pending','rejected')),created_at TEXT NOT NULL,
 CHECK((data_origin='real_native' AND consent_id IS NOT NULL) OR (data_origin='ai_synthetic' AND model_id IS NOT NULL AND generated_at IS NOT NULL) OR data_origin='rule_generated'));
CREATE TABLE yubao_point_index(point_id TEXT PRIMARY KEY,name TEXT,admin_code TEXT,dialect_type TEXT,source_url TEXT,
 survey_time TEXT,data_status TEXT,authorization_status TEXT NOT NULL DEFAULT 'pending');
CREATE TABLE coverage_stat(level INTEGER,division_year INTEGER,total_units INTEGER,imported INTEGER,with_point INTEGER,coverage_rate REAL,note TEXT);
-- 可信视图: 实际验证授权有效期/范围/真人/撤回/审核,不是只判非空
CREATE VIEW trusted_recordings AS SELECT r.* FROM recording r JOIN speaker_consent c ON c.consent_id=r.consent_id
 JOIN source_registry s ON s.source_id=r.source_id
 WHERE r.data_origin='real_native' AND r.review_status='verified'
 AND c.revoked_at IS NULL AND (c.expires_at IS NULL OR c.expires_at>datetime('now'))
 AND c.consent_scope LIKE '%public_display%' AND s.review_status='approved' AND s.commercial_use<>'prohibited';
