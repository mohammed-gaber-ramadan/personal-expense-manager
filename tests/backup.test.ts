import { test } from "node:test";
import assert from "node:assert/strict";
import { demoState } from "../src/lib/demo";
import {
  encryptBackup,
  decryptBackup,
  validateState,
  csv,
} from "../src/lib/backup";
import { totals } from "../src/lib/finance";
test("encrypted recovery matches canonical counts, balances and preferences", async () => {
  const s = demoState();
  const file = await encryptBackup(s, "a long recovery passphrase");
  assert.ok(!file.includes("Monthly salary"));
  const restored = await decryptBackup(file, "a long recovery passphrase");
  assert.deepEqual(restored.state, JSON.parse(JSON.stringify(s)));
  assert.deepEqual(totals(restored.state), totals(s));
});
test("wrong passphrase, corruption, future versions, oversized payloads reject without mutation", async () => {
  const s = demoState(),
    before = JSON.stringify(s),
    file = await encryptBackup(s, "a long recovery passphrase");
  await assert.rejects(decryptBackup(file, "the wrong passphrase"));
  const corrupt = JSON.parse(file);
  corrupt.payload = corrupt.payload.slice(0, -10) + "AAAAAAAAAA";
  await assert.rejects(
    decryptBackup(JSON.stringify(corrupt), "a long recovery passphrase"),
  );
  const future = JSON.parse(file);
  future.header.version = 99;
  await assert.rejects(
    decryptBackup(JSON.stringify(future), "a long recovery passphrase"),
    /newer/,
  );
  await assert.rejects(
    decryptBackup("x".repeat(49 * 1024 * 1024), "a long recovery passphrase"),
    /size/,
  );
  assert.equal(JSON.stringify(s), before);
});
test("restore rejects forged balanced entries and duplicate identities", () => {
  const s = demoState();
  s.transactions[0].entries[0].amount++;
  s.transactions[0].entries[1].amount--;
  assert.throws(() => validateState(s), /entries/);
  const d = demoState();
  d.accounts.push(d.accounts[0]);
  assert.throws(() => validateState(d), /Duplicate/);
});
test("CSV report guards formula execution in user names", () => {
  const s = demoState();
  s.transactions[0].payee = '=HYPERLINK("https://bad")';
  assert.ok(csv(s).includes("\"'=HYPERLINK("));
});
