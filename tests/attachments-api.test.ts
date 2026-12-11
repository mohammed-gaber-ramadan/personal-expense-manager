import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

test("LED-03 server: two-user file isolation, trusted links, atomic writes, download, recovery and deletion", async () => {
  process.env.DATABASE_PATH = `data/test/files-${crypto.randomUUID()}.sqlite`;
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.BETTER_AUTH_SECRET =
    "synthetic-test-secret-not-for-any-deployment-0000";
  process.env.DEPLOYMENT_KEY = "42".repeat(32);
  Object.assign(process.env, { NODE_ENV: "test" });
  delete process.env.SMTP_HOST;
  const { getAuth } = await import("../src/lib/auth");
  const { POST: upload, GET: download } =
    await import("../src/app/api/attachments/route");
  const { POST: write, GET: read } =
    await import("../src/app/api/workspace/route");
  const { POST: backup } = await import("../src/app/api/backup/route");
  const { db, deleteWorkspaceData } = await import("../src/lib/db");
  const { unwrap } = await import("../src/lib/wrap");
  const { decryptBackup } = await import("../src/lib/backup");
  const auth = getAuth(),
    base = "http://localhost:3000";
  const request = (path: string, data: unknown, cookie = "") =>
    new Request(base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: base,
        Cookie: cookie,
      },
      body: JSON.stringify(data),
    });
  const get = (path: string, cookie = "") =>
    new Request(base + path, { headers: { Cookie: cookie } });
  async function signUp() {
    const email = `files-${crypto.randomUUID()}@example.test`;
    assert.equal(
      (
        await auth.handler(
          request("/api/auth/sign-up/email", {
            name: "Synthetic",
            email,
            password: "test-only-password-123",
          }),
        )
      ).status,
      200,
    );
    const mail = readdirSync("data/mail")
      .map((f) => JSON.parse(readFileSync(`data/mail/${f}`, "utf8")))
      .find((m) => m.to === email);
    const response = await auth.handler(new Request(mail.url));
    return response.headers
      .getSetCookie()
      .map((v) => v.split(";")[0])
      .join("; ");
  }
  const owner = await signUp(),
    stranger = await signUp();
  const current = async () =>
    (await (await read(get("/api/workspace/", owner))).json()).state;
  const act = async (action: string, data: unknown, revision?: number) =>
    write(
      request(
        "/api/workspace/",
        {
          action,
          data,
          revision: revision ?? (await current()).revision,
          key: crypto.randomUUID(),
        },
        owner,
      ),
    );
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5N0AAAAASUVORK5CYII=",
    "base64",
  );
  const fileRequest = (cookie: string, bytes = png, name = "إيصال.png") => {
    const form = new FormData();
    form.append("file", new File([bytes], name, { type: "image/png" }));
    return new Request(base + "/api/attachments/", {
      method: "POST",
      headers: { Origin: base, Cookie: cookie },
      body: form,
    });
  };
  assert.equal((await upload(fileRequest(""))).status, 401);
  assert.equal(
    (await upload(fileRequest(owner, Buffer.from("<svg>forged image</svg>"))))
      .status,
    400,
  );
  const uploaded = await upload(fileRequest(owner));
  assert.equal(uploaded.status, 200);
  const a = (await uploaded.json()).attachment;
  assert.equal(
    (await download(get(`/api/attachments/?id=${a.id}`, stranger))).status,
    404,
  );
  const response = await download(
    get(`/api/attachments/?id=${a.id}&download=1`, owner),
  );
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match(response.headers.get("cache-control")!, /no-store/);
  assert.match(response.headers.get("content-disposition")!, /attachment/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  assert.equal(
    (
      await act("account", {
        name: "Cash",
        type: "cash",
        color: "#568e7c",
        icon: "wallet",
        opening: 0,
      })
    ).status,
    200,
  );
  const state = await current();
  const record = {
    type: "expense",
    amount: 100,
    date: "2026-12-10",
    accountId: state.accounts[0].id,
    categoryId: "food",
    payee: "Private receipt",
    notes: "",
    labels: [],
    status: "posted",
    attachments: [{ ...a, name: "forged", size: 1 }],
  };
  const other = (await (await read(get("/api/workspace/", stranger))).json())
    .state;
  assert.equal(
    (
      await write(
        request(
          "/api/workspace/",
          {
            action: "transaction",
            data: record,
            revision: other.revision,
            key: "foreign-file",
          },
          stranger,
        ),
      )
    ).status,
    400,
  );
  assert.equal((await act("transaction", record)).status, 200);
  let t = (await current()).transactions.at(-1);
  assert.equal(t.attachments[0].name, a.name);
  assert.equal((await act("transaction", record)).status, 400); // one file cannot belong to two records
  const staleRevision = (await current()).revision - 1;
  assert.equal(
    (await act("transaction", { ...t, attachments: [] }, staleRevision)).status,
    409,
  );
  assert.equal(
    (await download(get(`/api/attachments/?id=${a.id}`, owner))).status,
    200,
  );
  const passphrase = "synthetic recovery phrase";
  const exported = await backup(
    request("/api/backup/", { action: "export", passphrase }, owner),
  );
  assert.equal(exported.status, 200, await exported.clone().text());
  const archive = await exported.text();
  const decoded = await decryptBackup(archive, passphrase);
  assert.equal(decoded.files.length, 1);
  // A restore replaces files in the same transaction and the safety snapshot retains the old bytes.
  assert.equal(
    (
      await backup(
        request(
          "/api/backup/",
          {
            action: "restore",
            file: archive,
            passphrase,
            confirm: "REPLACE",
            revision: (await current()).revision,
          },
          owner,
        ),
      )
    ).status,
    200,
  );
  const snapshot = db()
    .prepare("SELECT payload FROM restore_snapshot")
    .get() as { payload: string };
  const safety = JSON.parse(unwrap(snapshot.payload));
  assert.deepEqual(safety.files, decoded.files);
  assert.equal(
    (await download(get(`/api/attachments/?id=${a.id}`, owner))).status,
    200,
  );
  t = (await current()).transactions.at(-1);
  assert.equal((await act("trash", { id: t.id })).status, 200);
  assert.equal(
    (await download(get(`/api/attachments/?id=${a.id}`, owner))).status,
    200,
  );
  assert.equal((await act("restoreTransaction", { id: t.id })).status, 200);
  t = (await current()).transactions.at(-1);
  assert.equal(
    (await act("transaction", { ...t, attachments: [] })).status,
    200,
  );
  assert.equal(
    (await download(get(`/api/attachments/?id=${a.id}`, owner))).status,
    404,
  );
  await upload(fileRequest(owner));
  const session = await auth.api.getSession({
    headers: new Headers({ Cookie: owner }),
  });
  deleteWorkspaceData(session!.user.id);
  assert.equal(
    (
      db().prepare("SELECT COUNT(*) AS n FROM attachment").get() as {
        n: number;
      }
    ).n,
    0,
  );
});
