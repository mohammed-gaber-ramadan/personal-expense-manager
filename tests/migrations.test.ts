import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
test("real SQLite: new database migrations, composite ownership and unique schedule slots", () => {
  const d = new DatabaseSync(":memory:");
  d.exec("PRAGMA foreign_keys=ON");
  for (const f of readdirSync("migrations").sort())
    d.exec(readFileSync("migrations/" + f, "utf8"));
  const addUser = d.prepare("INSERT INTO user VALUES (?,?,?,?,?,?,?)");
  for (const id of ["one", "two"]) {
    addUser.run(
      id,
      id,
      id + "@example.test",
      1,
      null,
      "2026-12-09",
      "2026-12-09",
    );
    d.prepare("INSERT INTO workspace VALUES (?,?,0,?,?)").run(
      id,
      id,
      "{}",
      "2026-12-09",
    );
  }
  d.prepare("INSERT INTO finance_account VALUES (?,?,?)").run(
    "one",
    "cash",
    "{}",
  );
  assert.throws(
    () =>
      d
        .prepare("INSERT INTO payment_method VALUES (?,?,?,?)")
        .run("two", "stolen", "cash", "{}"),
    /FOREIGN KEY/,
  );
  d.prepare("INSERT INTO recurrence_rule VALUES (?,?,?)").run(
    "one",
    "rule",
    "{}",
  );
  const occurrence = d.prepare(
    "INSERT INTO recurrence_occurrence VALUES (?,?,?,?,?)",
  );
  occurrence.run("one", "o1", "rule", "2026-12-31", "{}");
  assert.throws(
    () => occurrence.run("one", "o2", "rule", "2026-12-31", "{}"),
    /UNIQUE/,
  );
  assert.equal(
    (d.prepare("PRAGMA integrity_check").get() as { integrity_check: string })
      .integrity_check,
    "ok",
  );
  d.close();
});
