-- oradbmon DuckDB bootstrap schema (initial foundation)
-- Notes:
-- - This file defines an idempotent bootstrap baseline (CREATE ... IF NOT EXISTS).
-- - Schema evolution is tracked via app_meta keys (see schema_version).
-- - Do NOT store plaintext secrets (Oracle credentials, SMTP passwords, tokens, etc.).
--   Encrypted secret material must be stored as ciphertext (e.g. BLOB) produced by
--   application-layer encryption (Fernet). Keys are managed outside the database.

BEGIN TRANSACTION;

CREATE TABLE IF NOT EXISTS app_meta (
    key VARCHAR PRIMARY KEY,
    value VARCHAR,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Application users and auth metadata (passwords stored as hashes only)
CREATE TABLE IF NOT EXISTS app_users (
    id VARCHAR PRIMARY KEY,
    username VARCHAR NOT NULL UNIQUE,
    password_hash VARCHAR NOT NULL,
    role VARCHAR NOT NULL DEFAULT 'reader',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    locale VARCHAR,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP,
    password_changed_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_app_users_username ON app_users(username);
CREATE INDEX IF NOT EXISTS idx_app_users_is_active ON app_users(is_active);

-- Oracle target inventory (multi-target). Credentials stored encrypted only.
CREATE TABLE IF NOT EXISTS oracle_targets (
    id VARCHAR PRIMARY KEY,
    name VARCHAR NOT NULL,
    host_ip VARCHAR NOT NULL,
    port INTEGER NOT NULL,
    service_name VARCHAR NOT NULL,
    oracle_username VARCHAR NOT NULL,
    oracle_password_ciphertext BLOB, -- encrypted secret material; NULL allowed only if unset by design
    oracle_password_key_id VARCHAR,  -- optional key/reference metadata for rotation support
    environment VARCHAR,
    description VARCHAR,
    status VARCHAR NOT NULL DEFAULT 'unknown',
    last_test_status VARCHAR,
    last_tested_at TIMESTAMP,
    last_test_error VARCHAR, -- sanitized/non-sensitive summary only
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_oracle_targets_name ON oracle_targets(name);
CREATE INDEX IF NOT EXISTS idx_oracle_targets_status ON oracle_targets(status);

-- Monitoring snapshots/history placeholders (metrics/collection postponed in MVP)
CREATE TABLE IF NOT EXISTS monitoring_snapshots (
    id VARCHAR PRIMARY KEY,
    target_id VARCHAR,
    source VARCHAR NOT NULL DEFAULT 'manual',
    status VARCHAR NOT NULL DEFAULT 'placeholder',
    collected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payload_json VARCHAR, -- structured/non-secret snapshot payload placeholder
    notes VARCHAR,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_monitoring_snapshots_target_collected
    ON monitoring_snapshots(target_id, collected_at);

-- Alerts history placeholder (MVP UI/API structures; ingestion may be manual/on-demand)
CREATE TABLE IF NOT EXISTS alerts_history (
    id VARCHAR PRIMARY KEY,
    target_id VARCHAR,
    source VARCHAR NOT NULL DEFAULT 'manual',
    category VARCHAR,
    severity VARCHAR,
    status VARCHAR NOT NULL DEFAULT 'open',
    title VARCHAR,
    message VARCHAR,
    details_json VARCHAR,
    triggered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    acknowledged_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alerts_history_target_triggered
    ON alerts_history(target_id, triggered_at);
CREATE INDEX IF NOT EXISTS idx_alerts_history_status ON alerts_history(status);

-- Alert log analysis results placeholder (on-demand analysis in MVP)
CREATE TABLE IF NOT EXISTS alert_log_analyses (
    id VARCHAR PRIMARY KEY,
    target_id VARCHAR,
    source_filename VARCHAR,
    source_hash VARCHAR,
    analysis_status VARCHAR NOT NULL DEFAULT 'completed',
    summary VARCHAR,
    findings_json VARCHAR,
    analyzed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by_user_id VARCHAR,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alert_log_analyses_target_analyzed
    ON alert_log_analyses(target_id, analyzed_at);

-- Application settings placeholders (messaging/params). Sensitive values, if any,
-- must be stored encrypted or referenced indirectly; avoid plaintext secrets.
CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR PRIMARY KEY,
    value_json VARCHAR,
    is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by_user_id VARCHAR,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMIT;
