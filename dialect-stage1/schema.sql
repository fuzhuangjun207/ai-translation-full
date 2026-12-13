-- 方言阶段1 schema (SQLite/Postgres通用子集) 2026-12-13
-- 五级区划年度版本: 行政村与自然村分开统计
CREATE TABLE admin_division(
 code TEXT NOT NULL,            -- GB/T2260/统计代码,乡级9位村级12位
 name TEXT NOT NULL,
 level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 6), --1省2地级3县4乡5行政村6自然村
 parent_code TEXT,
 division_year INTEGER NOT NULL,
 valid_from TEXT, valid_to TEXT,
 source TEXT NOT NULL, source_license TEXT NOT NULL,
 PRIMARY KEY(code,division_year));
CREATE TABLE dialect_point(      -- 调查点: 一地多点/多口音/多方言
 point_id TEXT PRIMARY KEY,
 admin_code TEXT NOT NULL, division_year INTEGER NOT NULL,
 locality_name TEXT, longitude REAL, latitude REAL,
 dialect_code TEXT NOT NULL, branch TEXT, local_name TEXT,
 coverage_status TEXT NOT NULL CHECK(coverage_status IN ('verified','partial','pending','missing')),
 confidence REAL CHECK(confidence BETWEEN 0 AND 1),
 data_origin TEXT NOT NULL CHECK(data_origin IN ('real_native','ai_synthetic','rule_generated','unknown')),
 source_id TEXT NOT NULL, authorization_id TEXT,
 version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE point_dialect_link(point_id TEXT,dialect_code TEXT,branch TEXT,share_note TEXT,PRIMARY KEY(point_id,dialect_code,branch));
CREATE TABLE source_registry(source_id TEXT PRIMARY KEY,name TEXT,url TEXT,license_class TEXT CHECK(license_class IN ('A','B','C','D')),
 code_license TEXT, audio_license TEXT, commercial_use TEXT, training_use TEXT, redistribution TEXT, attribution TEXT, fee TEXT, verified_at TEXT);
CREATE TABLE speaker_consent(consent_id TEXT PRIMARY KEY,point_id TEXT,speaker_pseudonym TEXT,
 consent_scope TEXT, commercial_scope TEXT, training_allowed INTEGER, granted_at TEXT, revoked_at TEXT, revocation_effect TEXT);
CREATE TABLE lexeme(id TEXT PRIMARY KEY,point_id TEXT,dialect_form TEXT,mandarin TEXT,ipa TEXT,tone TEXT,example TEXT,
 data_type TEXT,original_source TEXT,authorization_basis TEXT,review_status TEXT,reviewer TEXT,created_at TEXT,updated_at TEXT,
 data_origin TEXT CHECK(data_origin IN ('real_native','ai_synthetic','rule_generated')));
CREATE TABLE coverage_stat(level INTEGER,division_year INTEGER,total_units INTEGER,with_point INTEGER,coverage_rate REAL,note TEXT);
-- 约束: ai_synthetic 不进可信视图; 无授权 pending
CREATE VIEW trusted_points AS SELECT * FROM dialect_point WHERE data_origin='real_native' AND coverage_status='verified' AND authorization_id IS NOT NULL;
