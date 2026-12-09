import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
test("authenticated backup endpoints: preview, atomic restore, recovery snapshot, failed restore preserves records; reset tokens are single-use", async () => {
  process.env.DATABASE_PATH = `data/test/recovery-${crypto.randomUUID()}.sqlite`;
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.BETTER_AUTH_SECRET =
    "synthetic-test-secret-not-for-any-deployment-0000";
  process.env.DEPLOYMENT_KEY = "42".repeat(32);
  Object.assign(process.env, { NODE_ENV: "test" });
  delete process.env.SMTP_HOST;
  const { getAuth } = await import("../src/lib/auth");
  const { POST: backup } = await import("../src/app/api/backup/route");
  const { GET: read, POST: write } =
    await import("../src/app/api/workspace/route");
  const { encryptBackup } = await import("../src/lib/backup");
  const { demoState } = await import("../src/lib/demo");
  const { totals } = await import("../src/lib/finance");
  const { db } = await import("../src/lib/db");
  const { unwrap } = await import("../src/lib/wrap");
  const auth = getAuth(),
    email = `recovery-${crypto.randomUUID()}@example.test`;
  const req = (path: string, data: unknown, cookie = "") =>
    new Request("http://localhost:3000" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        Cookie: cookie,
      },
      body: JSON.stringify(data),
    });
  const mails = () =>
    readdirSync("data/mail")
      .map((f) => ({
        file: f,
        ...JSON.parse(readFileSync("data/mail/" + f, "utf8")),
      }))
      .filter((m) => m.to === email);
  let response = await auth.handler(
    req("/api/auth/sign-up/email", {
      name: "Destination identity",
      email,
      password: "test-only-password-123",
    }),
  );
  assert.equal(response.status, 200);
  const verify = mails().find((m) => m.subject === "Verify your email");
  assert.ok(verify);
  response = await auth.handler(new Request(verify.url));
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const get = async () => {
    const r = await read(
      new Request("http://localhost:3000/api/workspace/", {
        headers: { Cookie: cookie },
      }),
    );
    assert.equal(r.status, 200);
    return r.json();
  };
  const initial = await get();
  const before = JSON.stringify(initial.state),
    fixture = demoState(),
    file = await encryptBackup(fixture, "recovery passphrase for test");
  response = await backup(
    req(
      "/api/backup/",
      { action: "preview", file, passphrase: "recovery passphrase for test" },
      cookie,
    ),
  );
  assert.equal(response.status, 200);
  assert.equal(
    (await response.json()).counts.transactions,
    fixture.transactions.length,
  );
  assert.equal(JSON.stringify((await get()).state), before);
  response = await backup(
    req(
      "/api/backup/",
      {
        action: "restore",
        file,
        passphrase: "wrong test passphrase",
        confirm: "REPLACE",
        revision: initial.state.revision,
      },
      cookie,
    ),
  );
  assert.equal(response.status, 400);
  assert.equal(JSON.stringify((await get()).state), before);
  response = await backup(
    req(
      "/api/backup/",
      {
        action: "restore",
        file,
        passphrase: "recovery passphrase for test",
        confirm: "REPLACE",
        revision: initial.state.revision,
      },
      cookie,
    ),
  );
  assert.equal(
    response.status,
    200,
    JSON.stringify(await response.clone().json()),
  );
  const restored = await get();
  assert.equal(restored.user.name, "Destination identity");
  assert.deepEqual(totals(restored.state), totals(fixture));
  assert.deepEqual(restored.state.preferences, fixture.preferences);
  assert.deepEqual(restored.state.occurrences, fixture.occurrences);
  const snapshot = db()
    .prepare("SELECT payload FROM restore_snapshot")
    .get() as { payload: string };
  assert.deepEqual(JSON.parse(unwrap(snapshot.payload)), JSON.parse(before));
  response = await backup(
    req(
      "/api/backup/",
      {
        action: "restore",
        file,
        passphrase: "recovery passphrase for test",
        confirm: "REPLACE",
        revision: initial.state.revision,
      },
      cookie,
    ),
  );
  assert.equal(response.status, 409);
  assert.deepEqual((await get()).state, restored.state);
  assert.equal(
    (
      db().prepare("SELECT COUNT(*) AS n FROM restore_snapshot").get() as {
        n: number;
      }
    ).n,
    1,
  );
  response = await auth.handler(
    req("/api/auth/request-password-reset", {
      email,
      redirectTo: "/reset-password/",
    }),
  );
  assert.equal(response.status, 200);
  const reset = mails().find((m) => m.subject === "Reset your password");
  assert.ok(reset);
  const redirect = await auth.handler(new Request(reset.url));
  const token = new URL(
    redirect.headers.get("location")!,
    "http://localhost:3000",
  ).searchParams.get("token");
  assert.ok(token);
  response = await auth.handler(
    req("/api/auth/reset-password", {
      token,
      newPassword: "new-test-only-password-456",
    }),
  );
  assert.equal(response.status, 200, await response.clone().text());
  response = await auth.handler(
    req("/api/auth/reset-password", {
      token,
      newPassword: "another-test-password-789",
    }),
  );
  assert.ok(response.status >= 400);
  assert.equal(
    (
      await read(
        new Request("http://localhost:3000/api/workspace/", {
          headers: { Cookie: cookie },
        }),
      )
    ).status,
    401,
  );
});
