"use client";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "./icon";
import { Callout } from "./callout";

type T = (s: string) => string;
interface SessionRow {
  id: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  userAgent?: string | null;
}
interface LinkedAccount {
  id: string;
  providerId: string;
  accountId: string;
}

async function call(path: string, body?: unknown) {
  const r = await fetch("/api/auth/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok)
    throw Error(
      data?.message || data?.error || "The request could not be completed.",
    );
  return data;
}

function device(agent?: string | null) {
  if (!agent) return "Unknown device";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Chrome\//.test(agent)
      ? "Chrome"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Safari\//.test(agent)
          ? "Safari"
          : "Browser";
  const os = /iPhone|iPad/.test(agent)
    ? "iOS"
    : /Android/.test(agent)
      ? "Android"
      : /Windows/.test(agent)
        ? "Windows"
        : /Mac OS/.test(agent)
          ? "macOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "";
  return [browser, os].filter(Boolean).join(" · ");
}

/** CFG-01 / AUTH-01: password, devices, sign-in methods and account deletion for a signed-in user. */
export function SecuritySettings({
  t,
  lang,
  google,
}: {
  t: T;
  lang: string;
  google: boolean;
}) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [current, setCurrent] = useState("");
  const [accounts, setAccounts] = useState<LinkedAccount[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmLink, setConfirmLink] = useState(false);
  const hasPassword = accounts.some((a) => a.providerId === "credential");
  const date = (s: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(s));

  const load = useCallback(async () => {
    try {
      const [list, me, linked] = await Promise.all([
        call("list-sessions"),
        call("get-session"),
        call("list-accounts"),
      ]);
      setSessions(list || []);
      setCurrent(me?.session?.token || "");
      setAccounts(linked || []);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    load();
    const params = new URLSearchParams(location.search);
    if (params.get("error"))
      setError(
        t(
          "Google did not confirm the connection. Nothing changed. You can try again.",
        ),
      );
  }, [load, t]);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(t(done));
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function confirmIdentity(form: FormData) {
    if (!hasPassword) return;
    await call("verify-password", {
      password: String(form.get("password") || ""),
    });
  }

  return (
    <div className="security-settings">
      {(message || error) && (
        <Callout
          tone={error ? "error" : "success"}
          compact
          onDismiss={() => {
            setMessage("");
            setError("");
          }}
          dismissLabel={t("Close")}
        >
          {error || message}
        </Callout>
      )}

      <section aria-labelledby="password-heading">
        <h3 id="password-heading">
          <Icon name="key" size={18} /> {t("Password")}
        </h3>
        {hasPassword ? (
          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const form = e.currentTarget;
              if (f.get("newPassword") !== f.get("repeat")) {
                setError(t("The new passwords do not match."));
                return;
              }
              run(async () => {
                await call("change-password", {
                  currentPassword: f.get("currentPassword"),
                  newPassword: f.get("newPassword"),
                  revokeOtherSessions: true,
                });
                form.reset();
              }, "Password changed. Other devices were signed out.");
            }}
          >
            <label>
              {t("Current password")}
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <label>
              {t("New password")}
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </label>
            <label>
              {t("Repeat new password")}
              <input
                name="repeat"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </label>
            <button className="button" disabled={busy}>
              {t("Change password")}
            </button>
          </form>
        ) : (
          <p className="muted">
            {t(
              "You sign in with Google. To add a password, sign out and use “Forgot password” with the same email.",
            )}
          </p>
        )}
      </section>

      <section aria-labelledby="methods-heading">
        <h3 id="methods-heading">
          <Icon name="link" size={18} /> {t("Sign-in methods")}
        </h3>
        <ul className="plain-list">
          {accounts.map((a) => (
            <li key={a.id}>
              <span>
                <strong>
                  {a.providerId === "credential"
                    ? t("Email and password")
                    : "Google"}
                </strong>
              </span>
              {a.providerId !== "credential" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run(async () => {
                      await confirmIdentity(f);
                      await call("unlink-account", {
                        providerId: a.providerId,
                        accountId: a.accountId,
                      });
                    }, "Google sign-in was disconnected.");
                  }}
                  className="inline-form compact"
                >
                  {hasPassword && (
                    <input
                      name="password"
                      type="password"
                      required
                      aria-label={t("Confirm with your password")}
                      placeholder={t("Password")}
                      autoComplete="current-password"
                    />
                  )}
                  <button
                    className="button"
                    disabled={busy || accounts.length < 2}
                    title={
                      accounts.length < 2
                        ? t("This is your only way to sign in.")
                        : undefined
                    }
                  >
                    <Icon name="unlink" size={16} /> {t("Disconnect")}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {accounts.length < 2 &&
          accounts.some((a) => a.providerId !== "credential") && (
            <p className="muted">
              {t(
                "This is your only way to sign in, so it cannot be disconnected.",
              )}
            </p>
          )}
        {!accounts.some((a) => a.providerId === "google") &&
          (google ? (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(async () => {
                  await confirmIdentity(f);
                  const r = await call("link-social", {
                    provider: "google",
                    callbackURL: "/?view=settings",
                    errorCallbackURL: "/?view=settings&error=link",
                  });
                  if (r?.url) location.assign(r.url);
                }, "Opening Google…");
              }}
            >
              <p className="muted">
                {t(
                  "Connect a Google account with the same verified email so you can sign in either way. This is separate from Google Drive backups.",
                )}
              </p>
              {hasPassword && (
                <label>
                  {t("Confirm with your password")}
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                  />
                </label>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirmLink}
                  onChange={(e) => setConfirmLink(e.target.checked)}
                />
                {t(
                  "I want to add Google as a sign-in method for this account.",
                )}
              </label>
              <button className="button" disabled={busy || !confirmLink}>
                <Icon name="link" size={16} /> {t("Connect Google sign-in")}
              </button>
            </form>
          ) : (
            <p className="muted">
              {t("Google sign-in is not configured on this server yet.")}
            </p>
          ))}
      </section>

      <section aria-labelledby="devices-heading">
        <h3 id="devices-heading">
          <Icon name="monitor" size={18} /> {t("Signed-in devices")}
        </h3>
        <ul className="plain-list">
          {sessions.map((s) => (
            <li key={s.id}>
              <span>
                <strong>{device(s.userAgent)}</strong>
                {s.token === current && (
                  <span className="pill">{t("This device")}</span>
                )}
                <small className="muted">
                  {t("Signed in")} {date(s.createdAt)} · {t("Expires")}{" "}
                  {date(s.expiresAt)}
                </small>
              </span>
              {s.token !== current && (
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => call("revoke-session", { token: s.token }),
                      "Device signed out.",
                    )
                  }
                >
                  {t("Sign out")}
                </button>
              )}
            </li>
          ))}
        </ul>
        {sessions.length > 1 && (
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              run(
                () => call("revoke-other-sessions", {}),
                "All other devices were signed out.",
              )
            }
          >
            {t("Sign out all other devices")}
          </button>
        )}
      </section>

      <section aria-labelledby="delete-heading" className="danger-zone">
        <h3 id="delete-heading">
          <Icon name="trash" size={18} /> {t("Delete account and data")}
        </h3>
        <p className="muted">
          {t(
            "This permanently removes your sign-in, sessions, every record, recurring rule, budget, scheduled job, restore snapshot and stored Drive connection from this server. Backup files you downloaded or that are in your own Google Drive are not deleted; remove those yourself if you want them gone. Download a backup first if you may need your records later.",
          )}
        </p>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (String(f.get("confirm")).trim().toUpperCase() !== "DELETE") {
              setError(t("Type DELETE to confirm."));
              return;
            }
            run(async () => {
              await call(
                "delete-user",
                hasPassword ? { password: f.get("password") } : {},
              );
              location.assign("/welcome/?deleted=1");
            }, "Account deleted.");
          }}
        >
          {hasPassword ? (
            <label>
              {t("Password")}
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
          ) : (
            <p className="muted">
              {t(
                "For safety, sign in again within 10 minutes before deleting.",
              )}
            </p>
          )}
          <label>
            {t("Type DELETE to confirm")}
            <input name="confirm" required autoComplete="off" />
          </label>
          <button className="button danger" disabled={busy}>
            {t("Delete my account")}
          </button>
        </form>
      </section>
    </div>
  );
}
