-- LED-03: receipts and files attached to records. Bytes live in SQLite with the workspace that
-- owns them, so operator backups, ownership checks and account deletion cover them too.
-- No foreign key to ledger_transaction: ledger rows are rewritten on every save.
CREATE TABLE IF NOT EXISTS attachment (
  workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  transaction_id TEXT,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size > 0),
  data BLOB NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS attachment_transaction ON attachment(workspace_id, transaction_id);
