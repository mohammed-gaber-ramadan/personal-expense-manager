"use client";
import { useState } from "react";
import { Icon } from "./icon";
import { Callout } from "./callout";
import { APP_NAME } from "@/lib/config";
import { VERSION, RELEASES } from "@/lib/release";
import { usePublicDisplay, DisplayToggles } from "./public-display";

type L = { en: string; ar: string };

/** Sample purchases for the interactive phone preview (synthetic, never stored). */
const QUICK: {
  id: string;
  icon: string;
  color: string;
  label: L;
  amount: number;
}[] = [
  {
    id: "coffee",
    icon: "coffee",
    color: "#b78b51",
    label: { en: "Coffee", ar: "قهوة" },
    amount: 45,
  },
  {
    id: "groceries",
    icon: "shopping",
    color: "#568e7c",
    label: { en: "Groceries", ar: "بقالة" },
    amount: 320,
  },
  {
    id: "taxi",
    icon: "car",
    color: "#7e86b4",
    label: { en: "Taxi", ar: "تاكسي" },
    amount: 85,
  },
  {
    id: "fuel",
    icon: "fuel",
    color: "#e0a458",
    label: { en: "Fuel", ar: "وقود" },
    amount: 400,
  },
];

const FEATURES: {
  id: string;
  icon: string;
  tab: L;
  title: L;
  text: L;
  points: L[];
}[] = [
  {
    id: "track",
    icon: "plus",
    tab: { en: "Track", ar: "سجّل" },
    title: {
      en: "Capture a purchase before you leave the till.",
      ar: "سجّل مشترياتك قبل أن تغادر المتجر.",
    },
    text: {
      en: "Amount, category, save. Your five most recent categories sit one tap away and your last account is remembered.",
      ar: "المبلغ، التصنيف، حفظ. أحدث خمسة تصنيفات على بعد لمسة، وآخر حساب محفوظ.",
    },
    points: [
      { en: "Main categories and subcategories", ar: "تصنيفات رئيسية وفرعية" },
      {
        en: "Cash, bank, cards and e-wallets",
        ar: "نقد وبنوك وبطاقات ومحافظ إلكترونية",
      },
      {
        en: "Refunds linked to the original purchase",
        ar: "استردادات مرتبطة بالشراء الأصلي",
      },
    ],
  },
  {
    id: "understand",
    icon: "overview",
    tab: { en: "Understand", ar: "افهم" },
    title: {
      en: "See where it went, in plain numbers.",
      ar: "اعرف أين ذهبت أموالك بأرقام واضحة.",
    },
    text: {
      en: "Income, net expenses and net flow for any period, compared with the one before, with every chart opening the exact records behind it.",
      ar: "الدخل وصافي المصروفات وصافي التدفق لأي فترة، مقارنة بالفترة السابقة، وكل رسم يفتح السجلات خلفه.",
    },
    points: [
      {
        en: "Spending by category and payment method",
        ar: "الإنفاق حسب التصنيف ووسيلة الدفع",
      },
      {
        en: "Income sources and largest expenses",
        ar: "مصادر الدخل وأكبر المصروفات",
      },
      { en: "Pending records kept apart", ar: "السجلات المعلّقة منفصلة" },
    ],
  },
  {
    id: "plan",
    icon: "plan",
    tab: { en: "Plan", ar: "خطّط" },
    title: {
      en: "Know what is coming before it arrives.",
      ar: "اعرف ما هو قادم قبل وصوله.",
    },
    text: {
      en: "Recurring bills and income, monthly budgets per category and a 30-day forecast that never mixes with what really happened.",
      ar: "فواتير ودخل متكرر، وميزانيات شهرية لكل تصنيف، وتوقع لثلاثين يومًا لا يختلط بما حدث فعلًا.",
    },
    points: [
      {
        en: "Bills on the 31st handled in short months",
        ar: "فواتير يوم 31 تُعالَج في الأشهر القصيرة",
      },
      {
        en: "Budgets that count child categories once",
        ar: "ميزانيات تحتسب الفروع مرة واحدة",
      },
      {
        en: "Confirm, skip or post due items",
        ar: "أكّد أو تخطَّ أو رحّل البنود المستحقة",
      },
    ],
  },
  {
    id: "protect",
    icon: "shield",
    tab: { en: "Protect", ar: "احمِ" },
    title: {
      en: "Your records, encrypted and portable.",
      ar: "سجلاتك مشفرة وقابلة للنقل.",
    },
    text: {
      en: "Download an encrypted backup locked with your own passphrase, preview a restore before it happens, and keep a recovery copy automatically.",
      ar: "نزّل نسخة مشفرة بعبارتك الخاصة، وعاين الاستعادة قبل تنفيذها، مع نسخة رجوع تلقائية.",
    },
    points: [
      { en: "Private workspace for every account", ar: "مساحة خاصة لكل حساب" },
      {
        en: "Delete everything from the server any time",
        ar: "احذف كل شيء من الخادم متى شئت",
      },
      { en: "No ads, no selling of data", ar: "بلا إعلانات ولا بيع للبيانات" },
    ],
  },
];

const STEPS: { icon: string; title: L; text: L }[] = [
  {
    icon: "sparkles",
    title: { en: "Create your workspace", ar: "أنشئ مساحتك" },
    text: {
      en: "Email or Google, then pick language, currency and theme.",
      ar: "بالبريد أو Google، ثم اختر اللغة والعملة والمظهر.",
    },
  },
  {
    icon: "accounts",
    title: { en: "Add your accounts", ar: "أضف حساباتك" },
    text: {
      en: "Cash, bank, cards and wallets with today's balances.",
      ar: "النقد والبنوك والبطاقات والمحافظ بأرصدة اليوم.",
    },
  },
  {
    icon: "plus",
    title: { en: "Record as you go", ar: "سجّل أولًا بأول" },
    text: {
      en: "A few taps per purchase — the overview does the rest.",
      ar: "لمسات قليلة لكل شراء — والنظرة العامة تتكفل بالباقي.",
    },
  },
];

export function Landing({ error }: { error?: string }) {
  const display = usePublicDisplay();
  const { lang, t } = display;
  const pick = (l: L) => l[lang];
  const [tab, setTab] = useState(FEATURES[0].id);
  const [added, setAdded] = useState<{ key: number; id: string }[]>([]);
  const feature = FEATURES.find((f) => f.id === tab)!;
  const fmt = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-EG", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0,
    }).format(n);
  const income = 18000;
  const base = 9640;
  const spent =
    base +
    added.reduce((s, a) => s + QUICK.find((q) => q.id === a.id)!.amount, 0);
  const recent = [...added].reverse().slice(0, 3);

  return (
    <div className="public-page landing">
      <a className="skip" href="#top">
        {t("Skip to content", "انتقل إلى المحتوى")}
      </a>
      <header className="public-nav">
        <a href="/welcome/" className="brand">
          <span className="brand-mark">
            <Icon name="brand" />
          </span>
          <span>{APP_NAME}</span>
        </a>
        <nav
          aria-label={t("Home navigation", "تنقل الصفحة الرئيسية")}
          className="public-links"
        >
          <a href="#features">{t("Features", "المزايا")}</a>
          <a href="#how">{t("How it works", "كيف يعمل")}</a>
          <a href="#privacy">{t("Privacy", "الخصوصية")}</a>
          <a href="/guide/">{t("Guide", "الدليل")}</a>
        </nav>
        <div className="public-actions">
          <DisplayToggles {...display} />
          <a className="button" href="/signin/">
            {t("Sign in", "تسجيل الدخول")}
          </a>
        </div>
      </header>

      <main id="top">
        <section className="landing-hero">
          <div className="hero-copy">
            <a className="release-chip" href="/guide/#whats-new">
              <span className="pill">v{VERSION}</span>
              {pick(RELEASES[0].title)}
              <Icon name="arrow" size={14} />
            </a>
            <h1>
              {t("Every pound, dollar and riyal,", "كل جنيه ودولار وريال،")}
              <span>{t(" finally making sense.", " أخيرًا بوضوح تام.")}</span>
            </h1>
            <p>
              {t(
                "A calm, private money manager for everyday spending, upcoming bills and monthly reviews — in English and Arabic, on your phone and your desktop.",
                "مدير أموال هادئ وخاص للإنفاق اليومي والفواتير القادمة والمراجعة الشهرية — بالعربية والإنجليزية، على هاتفك وحاسوبك.",
              )}
            </p>
            <div className="hero-actions">
              <a href="/signup/" className="button primary large">
                {t("Create your free workspace", "أنشئ مساحتك المجانية")}
                <Icon name="arrow" size={18} />
              </a>
              <a className="button large" href="/?demo=1">
                <Icon name="demo" size={18} />
                {t("Explore the demo", "استكشف العرض التجريبي")}
              </a>
            </div>
            <ul className="hero-facts">
              <li>
                <Icon name="globe" size={16} /> English · العربية
              </li>
              <li>
                <Icon name="moon" size={16} /> {t("Light & dark", "فاتح وداكن")}
              </li>
              <li>
                <Icon name="lock" size={16} />{" "}
                {t("Encrypted backups", "نسخ احتياطية مشفرة")}
              </li>
            </ul>
            {error && (
              <Callout
                tone="error"
                compact
                actions={
                  <button className="button" onClick={() => location.reload()}>
                    {t("Retry", "إعادة المحاولة")}
                  </button>
                }
              >
                {error}
              </Callout>
            )}
          </div>

          <div
            className="hero-device"
            aria-label={t(
              "Interactive preview with sample data",
              "معاينة تفاعلية ببيانات نموذجية",
            )}
            role="group"
          >
            <div className="device-frame">
              <div className="device-top">
                <small>{t("This month", "هذا الشهر")}</small>
                <span className="pill">{t("Sample", "نموذج")}</span>
              </div>
              <div className="device-cards">
                <div>
                  <small>{t("Income", "الدخل")}</small>
                  <strong>
                    <bdi>{fmt(income)}</bdi>
                  </strong>
                </div>
                <div>
                  <small>{t("Expenses", "المصروفات")}</small>
                  <strong aria-live="polite">
                    <bdi>{fmt(spent)}</bdi>
                  </strong>
                </div>
                <div className="device-flow">
                  <small>{t("Net flow", "صافي التدفق")}</small>
                  <strong>
                    <bdi>{fmt(income - spent)}</bdi>
                  </strong>
                  <span className="meter">
                    <i
                      style={{
                        inlineSize:
                          Math.max(
                            4,
                            Math.round(((income - spent) * 100) / income),
                          ) + "%",
                      }}
                    />
                  </span>
                </div>
              </div>
              <p className="device-hint">
                {t("Tap to add a sample expense:", "اضغط لإضافة مصروف نموذجي:")}
              </p>
              <div className="device-quick">
                {QUICK.map((q) => (
                  <button
                    key={q.id}
                    onClick={() =>
                      setAdded((a) => [
                        ...a,
                        { key: Date.now() + Math.random(), id: q.id },
                      ])
                    }
                    style={{ "--cat-color": q.color } as React.CSSProperties}
                  >
                    <Icon name={q.icon} size={16} />
                    <span>{pick(q.label)}</span>
                    <small>
                      <bdi>{fmt(q.amount)}</bdi>
                    </small>
                  </button>
                ))}
              </div>
              <ul className="device-list">
                {recent.length ? (
                  recent.map((r) => {
                    const q = QUICK.find((x) => x.id === r.id)!;
                    return (
                      <li key={r.key} className="device-row-new">
                        <span
                          className="device-dot"
                          style={{ background: q.color }}
                        >
                          <Icon name={q.icon} size={14} />
                        </span>
                        <span>{pick(q.label)}</span>
                        <strong>
                          <bdi>−{fmt(q.amount)}</bdi>
                        </strong>
                      </li>
                    );
                  })
                ) : (
                  <li className="device-empty">
                    {t(
                      "Your newest records appear here.",
                      "تظهر أحدث سجلاتك هنا.",
                    )}
                  </li>
                )}
              </ul>
              {added.length > 0 && (
                <button
                  className="text-button device-reset"
                  onClick={() => setAdded([])}
                >
                  <Icon name="undo" size={14} />{" "}
                  {t("Reset preview", "إعادة المعاينة")}
                </button>
              )}
            </div>
          </div>
        </section>

        <section id="features" className="public-section">
          <span className="eyebrow">{t("Features", "المزايا")}</span>
          <h2>
            {t(
              "Everything a monthly money review needs.",
              "كل ما تحتاجه مراجعتك المالية الشهرية.",
            )}
          </h2>
          <div
            className="feature-tabs"
            role="tablist"
            aria-label={t("Features", "المزايا")}
          >
            {FEATURES.map((f) => (
              <button
                key={f.id}
                role="tab"
                id={"tab-" + f.id}
                aria-selected={tab === f.id}
                aria-controls="feature-panel"
                className={tab === f.id ? "active" : ""}
                onClick={() => setTab(f.id)}
                onKeyDown={(e) => {
                  const i = FEATURES.findIndex((x) => x.id === tab);
                  const step =
                    (e.key === "ArrowRight") !== (lang === "ar") ? 1 : -1;
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    const next =
                      FEATURES[(i + step + FEATURES.length) % FEATURES.length];
                    setTab(next.id);
                    document.getElementById("tab-" + next.id)?.focus();
                  }
                }}
                tabIndex={tab === f.id ? 0 : -1}
              >
                <Icon name={f.icon} size={18} />
                {pick(f.tab)}
              </button>
            ))}
          </div>
          <div
            className="panel feature-panel"
            role="tabpanel"
            id="feature-panel"
            aria-labelledby={"tab-" + tab}
          >
            <div>
              <h3>{pick(feature.title)}</h3>
              <p>{pick(feature.text)}</p>
              <ul>
                {feature.points.map((p) => (
                  <li key={p.en}>
                    <Icon name="check" size={16} />
                    {pick(p)}
                  </li>
                ))}
              </ul>
              <a
                className="text-button"
                href={
                  "/?demo=1&view=" +
                  (tab === "track"
                    ? "transactions"
                    : tab === "understand"
                      ? "overview"
                      : tab === "plan"
                        ? "plan"
                        : "backups")
                }
              >
                {t("See it in the demo", "شاهده في العرض")}
                <Icon name="arrow" size={15} />
              </a>
            </div>
            <div className={"feature-art art-" + tab} aria-hidden="true">
              <span className="art-icon">
                <Icon name={feature.icon} size={34} />
              </span>
              <i />
              <i />
              <i />
            </div>
          </div>
        </section>

        <section id="how" className="public-section">
          <span className="eyebrow">{t("How it works", "كيف يعمل")}</span>
          <h2>{t("Up and running in three steps.", "جاهز في ثلاث خطوات.")}</h2>
          <ol className="how-steps">
            {STEPS.map((s, i) => (
              <li className="panel" key={s.icon}>
                <span className="how-number">{i + 1}</span>
                <Icon name={s.icon} size={22} />
                <h3>{pick(s.title)}</h3>
                <p>{pick(s.text)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="privacy" className="public-section privacy-band">
          <div>
            <span className="eyebrow">{t("Privacy", "الخصوصية")}</span>
            <h2>
              {t("Your money story stays yours.", "قصتك المالية تبقى لك.")}
            </h2>
            <p>
              {t(
                "Each workspace belongs to one person. Backups are encrypted with a passphrase only you know, and you can delete your account and every record whenever you choose.",
                "كل مساحة تخص شخصًا واحدًا. تُشفَّر النسخ الاحتياطية بعبارة تعرفها أنت فقط، ويمكنك حذف حسابك وكل سجل متى شئت.",
              )}
            </p>
          </div>
          <ul>
            {[
              [
                "lock",
                t(
                  "Encrypted, passphrase-protected backups",
                  "نسخ احتياطية مشفرة محمية بعبارة مرور",
                ),
              ],
              [
                "shield",
                t(
                  "Private workspace and signed-in device control",
                  "مساحة خاصة وتحكم في الأجهزة المسجّلة",
                ),
              ],
              [
                "trash",
                t(
                  "One-step deletion of your account and data",
                  "حذف الحساب والبيانات بخطوة واحدة",
                ),
              ],
              [
                "download",
                t(
                  "Spreadsheet-ready report export",
                  "تصدير تقارير جاهزة لجداول البيانات",
                ),
              ],
            ].map(([icon, text]) => (
              <li key={icon}>
                <Icon name={icon} size={18} />
                {text}
              </li>
            ))}
          </ul>
        </section>

        <section className="public-section cta-band">
          <h2>{t("Start with clarity today.", "ابدأ بوضوح اليوم.")}</h2>
          <p>
            {t(
              "Free to start. Explore with sample data first if you like.",
              "مجاني للبدء. استكشف ببيانات نموذجية أولًا إن أردت.",
            )}
          </p>
          <div className="hero-actions">
            <a href="/signup/" className="button primary large">
              {t("Create your free workspace", "أنشئ مساحتك المجانية")}
            </a>
            <a href="/?demo=1" className="button large">
              {t("Explore the demo", "استكشف العرض التجريبي")}
            </a>
            <a href="/signin/" className="button large">
              {t("Sign in", "تسجيل الدخول")}
            </a>
          </div>
        </section>
      </main>

      <footer className="public-footer">
        <span>
          {APP_NAME} · {t("Version", "الإصدار")} <bdi>{VERSION}</bdi>
        </span>
        <span className="public-footer-links">
          <a href="/guide/">{t("Guide", "الدليل")}</a>
          <a href="/guide/#whats-new">{t("What's new", "الجديد")}</a>
          <a href="/signin/">{t("Sign in", "تسجيل الدخول")}</a>
        </span>
      </footer>
    </div>
  );
}
