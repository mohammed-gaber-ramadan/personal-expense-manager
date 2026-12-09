import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { db, workspace, mutate, readWorkspace, persist } from "../src/lib/db";
import { makeTransaction, totals } from "../src/lib/finance";
import { demoState } from "../src/lib/demo";
test("real disk: ownership, atomic projection, idempotency, optimistic conflict, recovery backup", async () => {
  mkdirSync("data/test", { recursive: true });
  process.env.DATABASE_PATH = `data/test/persistence-${crypto.randomUUID()}.sqlite`;
  const d = db(),
    stamp = new Date().toISOString();
  for (const id of ["one", "two"])
    d.prepare("INSERT INTO user VALUES (?,?,?,?,?,?,?)").run(
      id,
      id,
      id + "@example.test",
      1,
      null,
      stamp,
      stamp,
    );
  const a = workspace("one", "One"),
    b = workspace("two", "Two");
  d.transaction(() => persist(a.id, demoState(), 0))();
  const before = readWorkspace(a.id),
    initial = totals(before);
  const next = mutate(a.id, before.revision, "one-post", "transaction", (s) =>
    s.transactions.push(
      makeTransaction(s, {
        type: "expense",
        amount: 12345,
        date: "2026-12-09",
        accountId: "bank",
        categoryId: "food",
      }),
    ),
  );
  assert.equal(totals(readWorkspace(a.id)).expenses, initial.expenses + 12345);
  assert.deepEqual(readWorkspace(b.id).transactions, []);
  const retry = mutate(a.id, before.revision, "one-post", "transaction", () => {
    throw Error("Must not rerun");
  });
  assert.equal(retry.revision, next.revision);
  assert.throws(
    () => mutate(a.id, before.revision, "stale", "transaction", () => {}),
    /CONFLICT/,
  );
  assert.equal(readWorkspace(a.id).revision, next.revision);
  assert.throws(
    () =>
      mutate(a.id, next.revision, "rollback", "transaction", (s) => {
        s.transactions = [];
        throw Error("simulated failure");
      }),
    /simulated/,
  );
  assert.equal(
    readWorkspace(a.id).transactions.length,
    next.transactions.length,
  );
  const file = `data/test/operator-${crypto.randomUUID()}.sqlite`;
  await d.backup(file);
  assert.ok(existsSync(file));
  const restored = new DatabaseSync(file);
  const row = restored
    .prepare("SELECT data FROM workspace WHERE id=?")
    .get(a.id) as { data: string };
  assert.deepEqual(totals(JSON.parse(row.data)), totals(next));
  assert.equal(
    (
      restored.prepare("PRAGMA integrity_check").get() as {
        integrity_check: string;
      }
    ).integrity_check,
    "ok",
  );
  restored.close();
});
