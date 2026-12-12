import { test } from "node:test";
import assert from "node:assert/strict";
import { googleRecoveryMessage } from "../src/lib/i18n-auth";

test("Google recovery distinguishes cancellation, stale requests, existing accounts and missing configuration", () => {
  for (const [code, expected] of [
    ["access_denied", "cancelled"],
    ["state_not_found", "expired"],
    ["state_mismatch", "expired"],
    ["account_not_linked", "existing method"],
    ["PROVIDER_NOT_FOUND", "unavailable"],
  ]) {
    const message = googleRecoveryMessage(code);
    assert.ok(message.en.includes(expected));
    assert.match(message.ar, /[\u0600-\u06ff]/);
  }
});

test("unrecognized provider errors use fixed bilingual copy", () => {
  assert.deepEqual(
    googleRecoveryMessage("untrusted provider text"),
    googleRecoveryMessage(""),
  );
  assert.match(googleRecoveryMessage("").en, /continue with email/);
});
