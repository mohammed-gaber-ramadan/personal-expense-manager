"use client";
import { useState, useEffect } from "react";
import { createAuthClient } from "better-auth/react";
import { Icon } from "./icon";
import { Callout } from "./callout";
import { googleRecoveryMessage } from "@/lib/i18n-auth";
type Notice = {
  title: string;
  text: React.ReactNode;
  icon?: string;
  action?: React.ReactNode;
};
import { APP_NAME } from "@/lib/config";
const client = createAuthClient();
export function AuthScreen({ kind }: { kind: "signin" | "signup" | "reset" }) {
  const [error, setError] = useState(""),
    [callbackError, setCallbackError] = useState(""),
    [message, setMessage] = useState<Notice | null>(null),
    [busy, setBusy] = useState(false),
    [token, setToken] = useState(""),
    [ar, setAr] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (kind === "reset") setToken(p.get("token") || "");
    setCallbackError(p.get("error") || "");
    setAr(document.documentElement.lang === "ar");
  }, [kind]);
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const recovery = googleRecoveryMessage(callbackError);
  const feedback =
    error ||
    (callbackError &&
      (kind === "reset"
        ? t(
            "This reset link is invalid or expired. Request a new link.",
            "رابط استعادة كلمة المرور غير صالح أو منتهي الصلاحية. اطلب رابطًا جديدًا.",
          )
        : t(recovery.en, recovery.ar)));
  return (
    <main className="auth-screen">
      <aside className="auth-aside">
        <a href="/welcome/" className="brand">
          <span className="brand-mark">
            <Icon name="brand" size={24} />
          </span>
          {APP_NAME}
        </a>
        <div>
          <h1>
            {t(
              "A little clarity. A lot more peace of mind.",
              "وضوح أكثر. وراحة بال أكبر.",
            )}
          </h1>
          <p>
            {t(
              "Keep track of today, make room for tomorrow, and feel more at home with your money.",
              "تابع يومك، وخطط للغد، واشعر بالاطمئنان مع أموالك.",
            )}
          </p>
          <div className="auth-art" aria-hidden="true">
            <div className="art-card">
              <small>{t("Your money, in focus", "أموالك بوضوح")}</small>
              <strong>EGP 24,850.00</strong>
            </div>
            <div className="art-card">
              <Icon name="shield" size={23} />
              <p style={{ color: "inherit", fontSize: 11, marginTop: 12 }}>
                Your data. Always yours.
              </p>
            </div>
          </div>
        </div>
        <small>{APP_NAME} · English & العربية</small>
      </aside>
      <section className="auth-content">
        <div className="auth-form">
          <a href="/welcome/" className="auth-home">
            <Icon
              name="arrow"
              size={15}
              style={{ transform: "rotate(180deg)" }}
            />
            {t("Back to home", "العودة للرئيسية")}
          </a>
          <h1>
            {kind === "signup"
              ? t("A fresh start.", "بداية جديدة.")
              : kind === "reset"
                ? t("Let’s get you back in.", "استعد الوصول لحسابك.")
                : t("Welcome back.", "أهلًا بعودتك.")}
          </h1>
          <p>
            {kind === "signup"
              ? t(
                  "Your own little space for a healthier money story.",
                  "مساحتك الخاصة لحياة مالية أفضل.",
                )
              : kind === "reset"
                ? t(
                    "Use the email address associated with your workspace.",
                    "استخدم البريد الإلكتروني المرتبط بحسابك.",
                  )
                : t(
                    "A little more clarity is waiting for you.",
                    "القليل من الوضوح في انتظارك.",
                  )}
          </p>
          {message && (
            <Callout
              tone="success"
              icon={message.icon}
              title={message.title}
              actions={message.action}
              onDismiss={() => setMessage(null)}
              dismissLabel={t("Dismiss", "إغلاق")}
            >
              {message.text}
            </Callout>
          )}
          {kind !== "reset" && (
            <>
              <button
                className="button full"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  setCallbackError("");
                  setMessage(null);
                  try {
                    const { error } = await client.signIn.social({
                      provider: "google",
                      callbackURL: "/",
                      errorCallbackURL:
                        kind === "signup" ? "/signup/" : "/signin/",
                    });
                    if (error) setCallbackError(error.code || "unknown");
                  } catch {
                    setCallbackError("unknown");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M22.6 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.2v2.7h3.5c2-1.9 3.4-4.6 3.4-7.9"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c3 0 5.5-1 7.2-2.9l-3.5-2.7c-1 .7-2.2 1.1-3.7 1.1-2.8 0-5.1-1.9-6-4.5H2.4v2.8A11 11 0 0 0 12 23"
                  />
                  <path
                    fill="#FBBC05"
                    d="M6 14a7 7 0 0 1 0-4V7.2H2.4a11 11 0 0 0 0 9.6z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.5c1.6 0 3 .6 4.2 1.6l3.1-3.1A10.6 10.6 0 0 0 12 1a11 11 0 0 0-9.6 6.2L6 10c.9-2.6 3.2-4.5 6-4.5"
                  />
                </svg>
                {t("Continue with Google", "المتابعة باستخدام Google")}
              </button>
              <div className="auth-divider">
                {t("or continue with email", "أو باستخدام البريد الإلكتروني")}
              </div>
            </>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const resend =
                (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                  "value",
                ) === "resend-verification";
              if (resend) {
                const input = e.currentTarget.elements.namedItem("email");
                if (
                  !(input instanceof HTMLInputElement) ||
                  !input.reportValidity()
                )
                  return;
              }
              const f = new FormData(e.currentTarget),
                email = String(f.get("email")).trim(),
                password = String(f.get("password"));
              setBusy(true);
              setError("");
              setCallbackError("");
              setMessage(null);
              try {
                if (resend) {
                  const result = await client.sendVerificationEmail({
                    email,
                    callbackURL: "/",
                  });
                  if (result.error)
                    throw Error(
                      result.error.status === 429
                        ? t(
                            "Too many requests. Please try again later.",
                            "طلبات كثيرة. حاول مرة أخرى لاحقًا.",
                          )
                        : t(
                            "Unable to request a verification email. Please try again.",
                            "تعذّر طلب رسالة التحقق. حاول مرة أخرى.",
                          ),
                    );
                  setMessage({
                    icon: "inbox",
                    title: t("New link requested", "تم طلب رابط جديد"),
                    text: (
                      <>
                        <p>
                          {t(
                            "If this account still needs verification, check your email for a new link.",
                            "إذا كان حسابك لا يزال بحاجة إلى التحقق، فتحقق من بريدك الإلكتروني للحصول على رابط جديد.",
                          )}
                        </p>
                        <p>
                          {t(
                            "It can take a minute. Check your spam or promotions folder too.",
                            "قد يستغرق ذلك دقيقة. تحقق أيضًا من مجلد الرسائل غير المرغوب فيها أو العروض.",
                          )}
                        </p>
                      </>
                    ),
                  });
                  return;
                }
                let result;
                if (kind === "signup") {
                  result = await client.signUp.email({
                    email,
                    password,
                    name: String(f.get("name")),
                    callbackURL: "/",
                  });
                  if (!result.error)
                    setMessage({
                      icon: "inbox",
                      title: t("Check your inbox", "تحقق من بريدك الوارد"),
                      text: (
                        <>
                          <p>
                            {t(
                              "We sent a verification link to",
                              "أرسلنا رابط تأكيد إلى",
                            )}{" "}
                            <bdi dir="ltr">{email}</bdi>.{" "}
                            {t(
                              "Open it to activate your workspace, then sign in.",
                              "افتحه لتفعيل مساحتك، ثم سجّل الدخول.",
                            )}
                          </p>
                          <p>
                            {t(
                              "Nothing after a few minutes? Check your spam folder or use “Resend verification email” below.",
                              "لم يصلك شيء بعد دقائق؟ تحقق من مجلد الرسائل غير المرغوب فيها أو استخدم «إعادة إرسال رسالة التحقق» بالأسفل.",
                            )}
                          </p>
                        </>
                      ),
                    });
                } else if (kind === "signin") {
                  result = await client.signIn.email({
                    email,
                    password,
                    callbackURL: "/",
                  });
                  if (!result.error) location.assign("/");
                } else if (token) {
                  result = await client.resetPassword({
                    newPassword: password,
                    token,
                  });
                  if (!result.error)
                    setMessage({
                      title: t("Password updated", "تم تحديث كلمة المرور"),
                      text: t(
                        "Your password has been reset. You can sign in now.",
                        "تم تغيير كلمة المرور. يمكنك تسجيل الدخول الآن.",
                      ),
                      action: (
                        <a className="button primary" href="/signin/">
                          {t("Sign in", "تسجيل الدخول")}
                        </a>
                      ),
                    });
                } else {
                  result = await client.requestPasswordReset({
                    email,
                    redirectTo: "/reset-password/",
                  });
                  if (!result.error)
                    setMessage({
                      icon: "inbox",
                      title: t("Check your inbox", "تحقق من بريدك الوارد"),
                      text: t(
                        "If this address has an account, a password reset link is on its way. The link works once and expires soon.",
                        "إذا كان البريد مسجلًا، فستصلك رسالة استعادة. يعمل الرابط مرة واحدة وتنتهي صلاحيته قريبًا.",
                      ),
                    });
                }
                if (result.error)
                  throw Error(
                    result.error.code === "EMAIL_NOT_VERIFIED"
                      ? t(
                          "Please confirm your email address first. Use “Resend verification email” below if you need a new link.",
                          "يرجى تأكيد بريدك الإلكتروني أولًا. استخدم «إعادة إرسال رسالة التحقق» بالأسفل إن احتجت رابطًا جديدًا.",
                        )
                      : result.error.status === 429
                        ? t(
                            "Too many attempts. Please wait a moment and try again.",
                            "محاولات كثيرة. انتظر قليلًا وحاول مرة أخرى.",
                          )
                        : result.error.message ||
                          t("Unable to continue.", "تعذّر المتابعة."),
                  );
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {kind === "signup" && (
              <label>
                {t("Your name", "الاسم")}
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={100}
                />
              </label>
            )}
            {!token && (
              <label>
                {t("Email address", "البريد الإلكتروني")}
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  dir="ltr"
                  placeholder="you@example.com"
                />
              </label>
            )}
            {(kind !== "reset" || token) && (
              <label>
                {t("Password", "كلمة المرور")}
                <input
                  name="password"
                  type="password"
                  autoComplete={
                    kind === "signin" ? "current-password" : "new-password"
                  }
                  minLength={10}
                  maxLength={128}
                  required
                  placeholder={
                    kind === "signin"
                      ? "••••••••••"
                      : t("At least 10 characters", "١٠ أحرف على الأقل")
                  }
                />
              </label>
            )}
            {kind === "signin" && (
              <a href="/reset-password/" className="form-help">
                {t("Forgot your password?", "نسيت كلمة المرور؟")}
              </a>
            )}
            {feedback && (
              <Callout
                tone="error"
                compact
                title={t("We couldn’t complete that", "تعذّر إتمام ذلك")}
              >
                {feedback}
              </Callout>
            )}
            <button className="button primary full" disabled={busy}>
              {busy
                ? t("Please wait…", "انتظر…")
                : kind === "signup"
                  ? t("Create account", "إنشاء حساب")
                  : kind === "reset"
                    ? t(
                        token ? "Save new password" : "Send reset link",
                        token ? "حفظ كلمة المرور" : "إرسال رابط الاستعادة",
                      )
                    : t("Sign in", "تسجيل الدخول")}
              <Icon name="arrow" size={16} />
            </button>
            {kind !== "reset" && (
              <button
                type="submit"
                value="resend-verification"
                formNoValidate
                className="button full"
                disabled={busy}
              >
                {t("Resend verification email", "إعادة إرسال رسالة التحقق")}
              </button>
            )}
          </form>
          <div className="auth-foot">
            {kind === "signup"
              ? t("Already have an account?", "لديك حساب؟")
              : t("New here?", "مستخدم جديد؟")}
            <a href={kind === "signup" ? "/signin/" : "/signup/"}>
              {kind === "signup"
                ? t("Sign in", "تسجيل الدخول")
                : t("Create account", "إنشاء حساب")}
            </a>
          </div>
          {kind === "reset" && (
            <div className="auth-foot">
              <a href="/signin/">
                {t("Back to sign in", "العودة لتسجيل الدخول")}
              </a>
            </div>
          )}
          <p className="auth-status">
            {t(
              "This form needs the application server. The static demo uses synthetic data only.",
              "تحتاج هذه الصفحة خادم التطبيق. العرض التجريبي يستخدم بيانات وهمية فقط.",
            )}
          </p>
          <div className="auth-foot">
            <button
              onClick={() => {
                setAr(!ar);
                document.documentElement.lang = ar ? "en" : "ar";
                document.documentElement.dir = ar ? "ltr" : "rtl";
                localStorage.setItem(
                  "pem-display",
                  JSON.stringify({
                    theme: document.documentElement.dataset.theme,
                    language: ar ? "en" : "ar",
                  }),
                );
              }}
            >
              {ar ? "English" : "العربية"}
            </button>
            <span>·</span>
            <button
              aria-label="Toggle theme"
              onClick={() => {
                const theme =
                  document.documentElement.dataset.theme === "dark"
                    ? "light"
                    : "dark";
                document.documentElement.dataset.theme = theme;
                localStorage.setItem(
                  "pem-display",
                  JSON.stringify({ theme, language: ar ? "ar" : "en" }),
                );
              }}
            >
              <Icon name="moon" size={15} />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
