PRAGMA foreign_keys = ON;

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'inventory', 'orders', 'viewer')),
  csrf_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  sandbox_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  status_code INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (sandbox_id) REFERENCES sandboxes(id) ON DELETE CASCADE
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  window_started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX idx_sessions_sandbox ON sessions(sandbox_id, expires_at);
CREATE INDEX idx_audit_sandbox_created ON audit_logs(sandbox_id, created_at DESC);
CREATE INDEX idx_audit_request ON audit_logs(request_id);
CREATE INDEX idx_rate_limits_expiry ON rate_limits(expires_at);
