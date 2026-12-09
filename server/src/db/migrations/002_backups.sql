CREATE TABLE backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dashboard_id TEXT NOT NULL,
  config TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_backups_dashboard ON backups(dashboard_id);
