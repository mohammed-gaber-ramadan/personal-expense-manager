import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
test("normal auth endpoints to persistent workspace: verification, two-user ownership and revoked session", async () => {
  process.env.DATABASE_PATH = `data/test/auth-${crypto.randomUUID()}.sqlite`;
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.BETTER_AUTH_SECRET =
    "synthetic-test-secret-not-for-any-deployment-0000";
  Object.assign(process.env, { NODE_ENV: "test" });
  delete process.env.SMTP_HOST;
  const { getAuth } = await import("../src/lib/auth");
  const { GET, POST } = await import("../src/app/api/workspace/route");
  const auth = getAuth();
  const request = (path: string, body: unknown, cookie = "") =>
    new Request("http://localhost:3000" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        Cookie: cookie,
      },
      body: JSON.stringify(body),
    });
  async function signUp(email: string) {
    const response = await auth.handler(
      request("/api/auth/sign-up/email", {
        name: "Synthetic tester",
        email,
        password: "test-only-password-123",
      }),
    );
    assert.equal(response.status, 200, await response.text());
    const mail = readdirSync("data/mail")
      .map((f) => JSON.parse(readFileSync("data/mail/" + f, "utf8")))
      .find((m) => m.to === email && m.subject === "Verify your email");
    assert.ok(mail);
    const verified = await auth.handler(new Request(mail.url));
    assert.ok([200, 302].includes(verified.status));
    const cookie = verified.headers
      .getSetCookie()
      .map((v) => v.split(";")[0])
      .join("; ");
    assert.ok(cookie.includes("session_token"));
    return cookie;
  }
  const one = await signUp(`one-${crypto.randomUUID()}@example.test`),
    two = await signUp(`two-${crypto.randomUUID()}@example.test`);
  const read = (cookie: string) =>
    GET(
      new Request("http://localhost:3000/api/workspace/", {
        headers: { Cookie: cookie },
      }),
    );
  const initial = await (await read(one)).json();
  assert.equal(initial.state.transactions.length, 0);
  const created = await POST(
    request(
      "/api/workspace/",
      {
        action: "account",
        data: {
          name: "Cash",
          type: "cash",
          color: "#568e7c",
          icon: "wallet",
          opening: 100000,
        },
        revision: initial.state.revision,
        key: "account-first",
      },
      one,
    ),
  );
  assert.equal(
    created.status,
    200,
    JSON.stringify(await created.clone().json()),
  );
  const { state } = await created.json();
  const account = state.accounts[0].id;
  const second = await (await read(two)).json();
  const theft = await POST(
    request(
      "/api/workspace/",
      {
        action: "transaction",
        data: {
          type: "expense",
          amount: 100,
          date: "2026-12-09",
          accountId: account,
          categoryId: "food",
          payee: "Private",
          notes: "",
          labels: [],
          status: "posted",
        },
        revision: second.state.revision,
        key: "foreign-account",
      },
      two,
    ),
  );
  assert.equal(theft.status, 400);
  assert.equal((await (await read(two)).json()).state.transactions.length, 0);
  const saved = await POST(
    request(
      "/api/workspace/",
      {
        action: "transaction",
        data: {
          type: "expense",
          amount: 1234,
          date: "2026-12-09",
          accountId: account,
          categoryId: "food",
          payee: "Purchase",
          notes: "",
          labels: [],
          status: "posted",
        },
        revision: state.revision,
        key: "expense-first",
      },
      one,
    ),
  );
  assert.equal(saved.status, 200);
  assert.equal((await (await read(one)).json()).state.transactions.length, 2);
  await auth.handler(request("/api/auth/sign-out", {}, one));
  assert.equal((await read(one)).status, 401);
});
