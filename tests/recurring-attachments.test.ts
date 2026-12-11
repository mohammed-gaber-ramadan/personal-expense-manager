import { test } from "node:test";
import assert from "node:assert/strict";
import { demoState, restoreDemoState } from "../src/lib/demo";
import { applyAction } from "../src/lib/actions";
import { occurrences, postOccurrence, totals, today } from "../src/lib/finance";
import { encryptBackup, decryptBackup, validateFiles } from "../src/lib/backup";
import { checkUpload, cleanFileName } from "../src/lib/attachment-types";
import { ATTACHMENT_LIMITS } from "../src/lib/model";

const record = {
  id: undefined,
  version: undefined,
  type: "expense",
  amount: 1234,
  date: "2026-01-31",
  accountId: "bank",
  categoryId: "food",
  payee: "Synthetic repeat",
  notes: "",
  labels: [],
  status: "posted",
};
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5N0AAAAASUVORK5CYII=",
  "base64",
);

test("saved demos recover missing starter repeats once, then retain edits, additions and deletions", () => {
  const old = demoState();
  old.rules = [];
  old.occurrences = [];
  const s = restoreDemoState(JSON.stringify(old));
  assert.equal(s.rules.length, 3);
  const posted = structuredClone(s.transactions);
  applyAction(s, "editRule", {
    ...s.rules[0],
    name: "Edited demo rent",
    amount: 700000,
    type: "income",
    categoryId: "other",
  });
  applyAction(s, "rule", {
    name: "Added demo expense",
    amount: 5000,
    type: "expense",
    categoryId: "food",
    accountId: "cash",
    start: "2027-01-01",
    unit: "week",
    interval: 2,
    auto: false,
  });
  const reloaded = restoreDemoState(JSON.stringify(s), true);
  assert.equal(reloaded.rules.length, 4);
  assert.equal(reloaded.rules[0].name, "Edited demo rent");
  assert.equal(reloaded.rules[0].type, "income");
  assert.deepEqual(reloaded.transactions, posted);
  applyAction(reloaded, "editRule", { ...reloaded.rules[0], type: undefined });
  assert.equal(reloaded.rules[0].type, "income");
  applyAction(reloaded, "deleteRule", { id: "rent" });
  assert.ok(
    !restoreDemoState(JSON.stringify(reloaded), true).rules.some(
      (r) => r.id === "rent",
    ),
  );
});

test("invalid repeat type/category edits preserve all starter rules and history", () => {
  const s = demoState(),
    before = structuredClone(s);
  assert.throws(
    () => applyAction(s, "editRule", { ...s.rules[0], type: "income" }),
    /category/i,
  );
  assert.deepEqual(s, before);
});

test("REC-01: repeat is optional; first record has a stable ID and cannot be posted twice", () => {
  const s = demoState();
  const initial = s.rules.length;
  applyAction(s, "transaction", record);
  assert.equal(s.rules.length, initial);
  assert.ok(s.transactions.at(-1)!.id);
  assert.equal(s.transactions.at(-1)!.version, 1);
  applyAction(s, "transaction", {
    ...record,
    repeat: { unit: "month", interval: 1, auto: false },
  });
  const t = s.transactions.at(-1)!;
  const rule = s.rules.at(-1)!;
  assert.equal(t.ruleId, rule.id);
  const dates = occurrences(s, "2026-03-31").filter(
    (o) => o.ruleId === rule.id,
  );
  assert.deepEqual(
    dates.map((o) => o.due),
    ["2026-01-31", "2026-02-28", "2026-03-31"],
  );
  const before = totals(s);
  postOccurrence(s, `${rule.id}:2026-01-31`);
  assert.deepEqual(totals(s), before);
  postOccurrence(s, `${rule.id}:2026-02-28`);
  postOccurrence(s, `${rule.id}:2026-02-28`);
  assert.equal(s.transactions.filter((t) => t.ruleId === rule.id).length, 2);
});

test("REC-02: edit future dates, pause/resume and delete preserve actual posted history", async () => {
  const s = demoState();
  applyAction(s, "transaction", {
    ...record,
    repeat: { unit: "month", interval: 1 },
  });
  const rule = s.rules.at(-1)!;
  const t = structuredClone(s.transactions.at(-1)!);
  applyAction(s, "editRule", {
    ...rule,
    amount: 9900,
    name: "Changed",
    unit: "week",
  });
  assert.deepEqual(s.transactions.at(-1), t);
  assert.equal(rule.effectiveFrom, today(s.preferences.timezone));
  assert.ok(
    occurrences(s, "2027-01-31")
      .filter((o) => o.ruleId === rule.id)
      .every((o) => o.due >= rule.effectiveFrom!),
  );
  applyAction(s, "pauseRule", { id: rule.id });
  assert.equal(
    occurrences(s, "2027-01-31").some((o) => o.ruleId === rule.id),
    false,
  );
  applyAction(s, "pauseRule", { id: rule.id });
  const roundtrip = await decryptBackup(
    await encryptBackup(s, "synthetic recovery phrase"),
    "synthetic recovery phrase",
  );
  assert.deepEqual(roundtrip.state.rules, s.rules);
  const sums = totals(s);
  applyAction(s, "deleteRule", { id: rule.id });
  assert.deepEqual(totals(s), sums);
  assert.equal(s.transactions.at(-1)!.id, t.id);
  assert.equal(s.transactions.at(-1)!.amount, t.amount);
  assert.equal(
    s.rules.some((r) => r.id === rule.id),
    false,
  );
});

test("REC-01: invalid repeat requests leave records untouched; pending stays outside actual totals", () => {
  const s = demoState(),
    before = JSON.stringify(s);
  assert.throws(
    () =>
      applyAction(s, "transaction", {
        ...record,
        repeat: { unit: "month", end: "2025-01-01" },
      }),
    /end date/,
  );
  assert.equal(JSON.stringify(s), before);
  assert.throws(
    () =>
      applyAction(s, "transaction", {
        ...record,
        type: "transfer",
        toAccountId: "cash",
        repeat: { unit: "month" },
      }),
    /Only expenses/,
  );
  assert.equal(JSON.stringify(s), before);
  const sums = totals(s);
  applyAction(s, "transaction", {
    ...record,
    status: "pending",
    repeat: { unit: "month" },
  });
  assert.deepEqual(totals(s), sums);
});

test("LED-03: content allowlist, sizes and safe names", () => {
  assert.equal(checkUpload(png), "image/png");
  assert.throws(() => checkUpload(new Uint8Array()), /empty/);
  assert.throws(
    () => checkUpload(new Uint8Array(ATTACHMENT_LIMITS.fileBytes + 1)),
    /5 MB/,
  );
  assert.throws(
    () => checkUpload(Buffer.from('<svg onload="alert(1)"></svg>')),
    /Only/,
  );
  assert.throws(
    () => checkUpload(Buffer.from("<html><script>alert(1)</script>")),
    /Only/,
  );
  assert.equal(
    cleanFileName("../../receipt\r\n.jpg", "image/png"),
    ".. .. receipt.png",
  );
});

test("LED-03/BKP-01: attachments survive encrypted recovery; missing, corrupt, duplicate files reject", async () => {
  const s = demoState();
  const a = {
    id: "synthetic-receipt",
    name: "إيصال.png",
    type: "image/png" as const,
    size: png.length,
  };
  s.transactions.find((t) => t.type === "expense")!.attachments = [a];
  const files = [{ id: a.id, type: a.type, data: png.toString("base64") }];
  const pass = "synthetic recovery phrase";
  const encrypted = await encryptBackup(s, pass, files);
  assert.ok(!encrypted.includes(a.name));
  const restored = await decryptBackup(encrypted, pass);
  assert.deepEqual(restored.state, JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.files, files);
  assert.deepEqual(totals(restored.state), totals(s));
  await assert.rejects(encryptBackup(s, pass), /missing/);
  assert.throws(() => validateFiles(s, [...files, ...files]), /Duplicate/);
  assert.throws(
    () =>
      validateFiles(s, [
        { ...files[0], data: Buffer.from("bad").toString("base64") },
      ]),
    /damaged/,
  );
});
