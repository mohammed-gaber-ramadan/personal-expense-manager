import { test } from "node:test";
import assert from "node:assert/strict";
import { encryptArchive, decryptArchive } from "../src/lib/archive-crypto";
import { demoState } from "../src/lib/demo";
import { totals } from "../src/lib/finance";
test("archive cryptography: random salts and nonces, roundtrip of complete synthetic state", async () => {
  const state = demoState(),
    a = await encryptArchive(state, "a long recovery passphrase"),
    b = await encryptArchive(state, "a long recovery passphrase");
  assert.notEqual(a, b);
  assert.ok(!a.includes("Monthly salary"));
  const decoded = await decryptArchive(a, "a long recovery passphrase");
  assert.deepEqual(decoded.payload, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(totals(decoded.payload), totals(state));
});
test("archive cryptography: wrong password, corrupt ciphertext and changed authenticated metadata fail", async () => {
  const original = await encryptArchive(
    { safe: true },
    "a long recovery passphrase",
  );
  await assert.rejects(decryptArchive(original, "this password is wrong"));
  const a = JSON.parse(original);
  a.payload = a.payload.slice(0, -8) + "AAAAAAAA";
  await assert.rejects(
    decryptArchive(JSON.stringify(a), "a long recovery passphrase"),
  );
  const b = JSON.parse(original);
  b.header.created = "2020-01-01T00:00:00.000Z";
  await assert.rejects(
    decryptArchive(JSON.stringify(b), "a long recovery passphrase"),
  );
});
test("archive cryptography: unsupported future format and unsafe sizes are rejected", async () => {
  const a = JSON.parse(await encryptArchive({}, "a long recovery passphrase"));
  a.header.version = 2;
  await assert.rejects(
    decryptArchive(JSON.stringify(a), "a long recovery passphrase"),
    /newer/,
  );
  await assert.rejects(
    decryptArchive("x".repeat(49 * 1024 * 1024), "a long recovery passphrase"),
    /size/,
  );
  await assert.rejects(encryptArchive({}, "short"), /12 characters/);
});
