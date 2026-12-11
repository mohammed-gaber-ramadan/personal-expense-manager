import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { emptyState } from "./demo";
import type { State } from "./model";
import { upgradeState } from "./finance";
class AppDatabase extends DatabaseSync {
  pragma(sql: string) {
    this.exec("PRAGMA " + sql);
  }
  transaction<T>(fn: () => T) {
    return () => {
      this.exec("BEGIN IMMEDIATE");
      try {
        const result = fn();
        this.exec("COMMIT");
        return result;
      } catch (error) {
        this.exec("ROLLBACK");
        throw error;
      }
    };
  }
  backup(target: string) {
    return backup(this, target);
  }
}
let instance: AppDatabase;
export function db() {
  if (instance) return instance;
  const file = process.env.DATABASE_PATH || "./data/expense.sqlite";
  mkdirSync(path.dirname(file), { recursive: true });
  instance = new AppDatabase(file);
  instance.pragma("journal_mode = WAL");
  instance.pragma("foreign_keys = ON");
  instance.pragma("busy_timeout = 5000");
  instance.exec(
    "CREATE TABLE IF NOT EXISTS schema_migration (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)",
  );
  for (const name of readdirSync(path.join(process.cwd(), "migrations"))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      !instance
        .prepare("SELECT name FROM schema_migration WHERE name=?")
        .get(name)
    )
      instance.transaction(() => {
        instance.exec(
          readFileSync(path.join(process.cwd(), "migrations", name), "utf8"),
        );
        instance
          .prepare("INSERT INTO schema_migration VALUES (?,?)")
          .run(name, new Date().toISOString());
      })();
  }
  return instance;
}
export function workspace(userId: string, name: string) {
  const d = db();
  let row = d
    .prepare("SELECT id,data FROM workspace WHERE user_id=?")
    .get(userId) as { id: string; data: string } | undefined;
  if (!row) {
    const id = crypto.randomUUID();
    const state = emptyState(name);
    d.prepare("INSERT OR IGNORE INTO workspace VALUES (?,?,0,?,?)").run(
      id,
      userId,
      JSON.stringify(state),
      new Date().toISOString(),
    );
    row = d
      .prepare("SELECT id,data FROM workspace WHERE user_id=?")
      .get(userId) as { id: string; data: string };
  }
  return { id: row.id, state: upgradeState(JSON.parse(row.data) as State) };
}
export function readWorkspace(id: string) {
  const r = db().prepare("SELECT data FROM workspace WHERE id=?").get(id) as
    { data: string } | undefined;
  if (!r) throw Error("Workspace not found.");
  return upgradeState(JSON.parse(r.data) as State);
}
export function persist(id: string, state: State, expected: number) {
  const d = db();
  const current = d
    .prepare("SELECT revision FROM workspace WHERE id=?")
    .get(id) as { revision: number };
  if (current.revision !== expected)
    throw Error(
      "CONFLICT: Records changed in another tab. Reload and try again.",
    );
  state.revision = expected + 1;
  for (const table of [
    "ledger_entry",
    "ledger_transaction",
    "payment_method",
    "recurrence_occurrence",
    "recurrence_rule",
    "budget",
    "category",
    "finance_account",
  ])
    d.prepare(`DELETE FROM ${table} WHERE workspace_id=?`).run(id);
  for (const a of state.accounts)
    d.prepare("INSERT INTO finance_account VALUES (?,?,?)").run(
      id,
      a.id,
      JSON.stringify(a),
    );
  for (const c of state.categories)
    d.prepare("INSERT INTO category VALUES (?,?,?)").run(
      id,
      c.id,
      JSON.stringify(c),
    );
  for (const m of state.methods)
    d.prepare("INSERT INTO payment_method VALUES (?,?,?,?)").run(
      id,
      m.id,
      m.accountId,
      JSON.stringify(m),
    );
  for (const t of state.transactions) {
    d.prepare("INSERT INTO ledger_transaction VALUES (?,?,?,?,?,?)").run(
      id,
      t.id,
      t.date,
      t.categoryId || null,
      t.accountId,
      JSON.stringify(t),
    );
    t.entries.forEach((e, i) =>
      d
        .prepare("INSERT INTO ledger_entry VALUES (?,?,?,?,?)")
        .run(id, t.id, i, e.accountId, e.amount),
    );
  }
  for (const r of state.rules)
    d.prepare("INSERT INTO recurrence_rule VALUES (?,?,?)").run(
      id,
      r.id,
      JSON.stringify(r),
    );
  for (const o of state.occurrences)
    d.prepare("INSERT INTO recurrence_occurrence VALUES (?,?,?,?,?)").run(
      id,
      o.id,
      o.ruleId,
      o.due,
      JSON.stringify(o),
    );
  for (const b of state.budgets)
    d.prepare("INSERT INTO budget VALUES (?,?,?)").run(
      id,
      b.id,
      JSON.stringify(b),
    );
  d.prepare(
    "UPDATE workspace SET data=?,revision=?,updated_at=? WHERE id=?",
  ).run(JSON.stringify(state), state.revision, new Date().toISOString(), id);
}
/**
 * CFG-01 / REL-01: remove every server copy of a user's workspace (records, schedules, backup jobs,
 * Drive credentials, restore snapshots) in one transaction, children first so foreign keys hold.
 * Files already in the user's own Google Drive or downloaded archives are outside the server's reach.
 */
export function deleteWorkspaceData(userId: string) {
  const d = db();
  const row = d
    .prepare("SELECT id FROM workspace WHERE user_id=?")
    .get(userId) as { id: string } | undefined;
  if (!row) return 0;
  d.transaction(() => {
    for (const table of [
      "ledger_entry",
      "ledger_transaction",
      "payment_method",
      "recurrence_occurrence",
      "recurrence_rule",
      "budget",
      "category",
      "finance_account",
      "backup_job",
      "backup_schedule",
      "integration",
      "restore_snapshot",
      "attachment",
      "idempotency",
      "audit_event",
    ])
      d.prepare(`DELETE FROM ${table} WHERE workspace_id=?`).run(row.id);
    d.prepare("DELETE FROM workspace WHERE id=?").run(row.id);
  })();
  return 1;
}
export function mutate(
  id: string,
  revision: number,
  key: string,
  action: string,
  fn: (s: State) => void,
) {
  const d = db();
  return d.transaction(() => {
    if (
      d
        .prepare("SELECT key FROM idempotency WHERE workspace_id=? AND key=?")
        .get(id, key)
    )
      return readWorkspace(id);
    const s = readWorkspace(id);
    fn(s);
    persist(id, s, revision);
    d.prepare("INSERT INTO idempotency VALUES (?,?,?)").run(
      id,
      key,
      new Date().toISOString(),
    );
    d.prepare("INSERT INTO audit_event VALUES (?,?,?,?)").run(
      crypto.randomUUID(),
      id,
      action,
      new Date().toISOString(),
    );
    return s;
  })();
}
