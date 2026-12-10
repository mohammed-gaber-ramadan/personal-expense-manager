"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icon";
import { APP_NAME } from "@/lib/config";
import { RELEASES, VERSION, RELEASE_STAGE } from "@/lib/release";
import { usePublicDisplay, DisplayToggles } from "./public-display";

type L = { en: string; ar: string };
interface Chapter {
  id: string;
  icon: string;
  title: L;
  intro: L;
  steps: L[];
  tip: L;
  try: { href: string; label: L };
}

const CHAPTERS: Chapter[] = [
  {
    id: "start",
    icon: "sparkles",
    title: { en: "Get started", ar: "ابدأ" },
    intro: {
      en: "Try the demo with sample data, or create your own private workspace in a minute.",
      ar: "جرّب العرض التجريبي ببيانات نموذجية، أو أنشئ مساحتك الخاصة في دقيقة.",
    },
    steps: [
      {
        en: "Choose “Create your free workspace”, enter your name, email and a password of at least 10 characters.",
        ar: "اختر «أنشئ مساحتك المجانية» وأدخل اسمك وبريدك وكلمة مرور من 10 أحرف على الأقل.",
      },
      {
        en: "Open the link in the verification email to confirm it is you.",
        ar: "افتح الرابط في رسالة التأكيد لإثبات هويتك.",
      },
      {
        en: "Pick your language, light or dark, time zone and currency (26 to choose from). A colour theme can be chosen in Settings.",
        ar: "اختر اللغة والوضع الفاتح أو الداكن والمنطقة الزمنية والعملة (26 عملة). ويمكنك اختيار سمة الألوان من الإعدادات.",
      },
      {
        en: "Add your first account — for example your cash wallet with what is in it today.",
        ar: "أضف أول حساب — مثل محفظة النقد بما فيها اليوم.",
      },
    ],
    tip: {
      en: "The demo keeps its sample data only in this browser and never mixes with a real workspace.",
      ar: "يحفظ العرض التجريبي بياناته في هذا المتصفح فقط ولا يختلط بأي مساحة حقيقية.",
    },
    try: {
      href: "/?demo=1",
      label: { en: "Open the demo", ar: "افتح العرض التجريبي" },
    },
  },
  {
    id: "add",
    icon: "plus",
    title: { en: "Add a record in seconds", ar: "أضف سجلًا في ثوانٍ" },
    intro: {
      en: "Record a purchase while it is fresh: amount, category, done.",
      ar: "سجّل مشترياتك فور حدوثها: المبلغ، التصنيف، وانتهى.",
    },
    steps: [
      {
        en: "Tap the round + button (phone) or “Add transaction” (desktop). On a keyboard, press N.",
        ar: "اضغط زر + الدائري (الهاتف) أو «إضافة معاملة» (الحاسوب). على لوحة المفاتيح اضغط N.",
      },
      {
        en: "Choose Expense, Income, Transfer or Refund, then type the amount — the number pad opens on phones.",
        ar: "اختر مصروف أو دخل أو تحويل أو استرداد، ثم اكتب المبلغ — تظهر لوحة الأرقام على الهاتف.",
      },
      {
        en: "Pick the category first: tap one of your five recent shortcuts, or choose a main category and then a subcategory.",
        ar: "اختر التصنيف أولًا: اضغط أحد اختصاراتك الخمسة الأخيرة، أو اختر تصنيفًا رئيسيًا ثم فرعيًا.",
      },
      {
        en: "Check the account (it remembers the last one you used), the date and how you paid.",
        ar: "تحقق من الحساب (يتذكر آخر حساب استخدمته) والتاريخ وطريقة الدفع.",
      },
      {
        en: "Save. A confirmation appears and the button locks so nothing is saved twice.",
        ar: "احفظ. يظهر تأكيد ويُقفل الزر حتى لا يُحفظ شيء مرتين.",
      },
    ],
    tip: {
      en: "Mark a record Pending when it has not cleared yet; it stays out of your totals until posted.",
      ar: "اجعل السجل «معلّقًا» إن لم يُخصم بعد؛ يبقى خارج الإجماليات حتى يُرحَّل.",
    },
    try: {
      href: "/?demo=1&view=transactions",
      label: { en: "Add one in the demo", ar: "أضف سجلًا في العرض" },
    },
  },
  {
    id: "accounts",
    icon: "accounts",
    title: { en: "Accounts & payment methods", ar: "الحسابات ووسائل الدفع" },
    intro: {
      en: "Accounts hold money (cash, bank, e-wallet) or debt (credit cards). Payment methods say how you paid.",
      ar: "الحسابات تحفظ المال (نقد، بنك، محفظة) أو الدين (بطاقات الائتمان). ووسائل الدفع تبين كيف دفعت.",
    },
    steps: [
      {
        en: "Add each account with an opening balance; for a credit card enter what you owe.",
        ar: "أضف كل حساب برصيده الافتتاحي؛ ولبطاقة الائتمان أدخل المبلغ المستحق.",
      },
      {
        en: "A card purchase is counted once — it raises the card’s debt, not your bank balance.",
        ar: "الشراء بالبطاقة يُحتسب مرة واحدة — يزيد دين البطاقة لا رصيد البنك.",
      },
      {
        en: "Paying the card is a Transfer from your bank to the card, not a new expense.",
        ar: "سداد البطاقة «تحويل» من البنك إلى البطاقة، وليس مصروفًا جديدًا.",
      },
      {
        en: "If a balance drifts, use Adjust balance: enter the real amount and the difference is recorded separately.",
        ar: "إن اختلف الرصيد، استخدم «تسوية الرصيد»: أدخل المبلغ الفعلي ويُسجَّل الفرق منفصلًا.",
      },
    ],
    tip: {
      en: "Add several methods to one account — for example a debit card and bank transfer for the same bank.",
      ar: "أضف عدة وسائل لحساب واحد — مثل بطاقة خصم وتحويل بنكي للبنك نفسه.",
    },
    try: {
      href: "/?demo=1&view=accounts",
      label: { en: "See accounts", ar: "شاهد الحسابات" },
    },
  },
  {
    id: "categories",
    icon: "categories",
    title: { en: "Categories that fit you", ar: "تصنيفات تناسبك" },
    intro: {
      en: "Separate trees for expenses and income, each with main categories and one level of subcategories.",
      ar: "شجرتان منفصلتان للمصروفات والدخل، لكل منهما تصنيفات رئيسية ومستوى واحد من التصنيفات الفرعية.",
    },
    steps: [
      {
        en: "Rename the starter categories, pick an icon and a colour, and add an optional Arabic name.",
        ar: "أعد تسمية التصنيفات المبدئية واختر أيقونة ولونًا وأضف اسمًا عربيًا اختياريًا.",
      },
      {
        en: "Create subcategories like Groceries under Food; spending in them counts toward Food too.",
        ar: "أنشئ تصنيفات فرعية مثل البقالة تحت الطعام؛ ويُحتسب إنفاقها ضمن الطعام أيضًا.",
      },
      {
        en: "Reorder with the up and down arrows.",
        ar: "أعد الترتيب بأسهم الأعلى والأسفل.",
      },
      {
        en: "To retire one, use Move records and archive: history moves to another category and totals stay the same.",
        ar: "لإيقاف تصنيف، استخدم «نقل السجلات ثم الأرشفة»: ينتقل السجل لتصنيف آخر وتبقى الإجماليات كما هي.",
      },
    ],
    tip: {
      en: "Uncategorized always exists, so nothing is ever lost.",
      ar: "«غير مصنف» موجود دائمًا، فلا يضيع أي سجل.",
    },
    try: {
      href: "/?demo=1&view=categories",
      label: { en: "See categories", ar: "شاهد التصنيفات" },
    },
  },
  {
    id: "ledger",
    icon: "transactions",
    title: { en: "Find any record", ar: "اعثر على أي سجل" },
    intro: {
      en: "Search and filter every record, then share or bookmark the exact view.",
      ar: "ابحث وصفِّ كل السجلات، ثم شارك العرض نفسه أو احفظه.",
    },
    steps: [
      {
        en: "Search by payee, note, label or amount.",
        ar: "ابحث بالجهة أو الملاحظة أو الوسم أو المبلغ.",
      },
      {
        en: "Filter by type, account, category, payment method, label, status and amount range.",
        ar: "صفِّ حسب النوع والحساب والتصنيف ووسيلة الدفع والوسم والحالة ونطاق المبلغ.",
      },
      {
        en: "Sort by newest, oldest, largest or smallest. The web address keeps every filter.",
        ar: "رتّب حسب الأحدث أو الأقدم أو الأكبر أو الأصغر. يحتفظ الرابط بكل عوامل التصفية.",
      },
      {
        en: "Open a record to edit, duplicate or move it to trash — Undo brings it straight back.",
        ar: "افتح السجل لتعديله أو نسخه أو نقله للمحذوفات — و«تراجع» يعيده فورًا.",
      },
    ],
    tip: {
      en: "Tap any chart bar or category on the overview to jump to the matching records.",
      ar: "اضغط أي عمود أو تصنيف في النظرة العامة للانتقال إلى السجلات المطابقة.",
    },
    try: {
      href: "/?demo=1&view=transactions&sort=amount-desc",
      label: { en: "Explore the ledger", ar: "استكشف السجل" },
    },
  },
  {
    id: "overview",
    icon: "overview",
    title: { en: "Understand your money", ar: "افهم أموالك" },
    intro: {
      en: "The overview answers three questions: what came in, what went out, and what is left.",
      ar: "تجيب النظرة العامة عن ثلاثة أسئلة: ما الذي دخل، وما الذي خرج، وما الذي تبقى.",
    },
    steps: [
      {
        en: "Choose Today, This month, Last month, This year or a custom range.",
        ar: "اختر اليوم أو هذا الشهر أو الشهر الماضي أو هذا العام أو فترة مخصصة.",
      },
      {
        en: "Net flow is income minus net expenses (spending after refunds). Transfers and openings never count.",
        ar: "صافي التدفق هو الدخل ناقص صافي المصروفات (بعد الاستردادات). التحويلات والأرصدة الافتتاحية لا تُحتسب.",
      },
      {
        en: "Each card compares with the previous period of the same length.",
        ar: "كل بطاقة تُقارن بالفترة السابقة بنفس الطول.",
      },
      {
        en: "See spending by category and payment method, income sources and your largest expenses.",
        ar: "شاهد الإنفاق حسب التصنيف ووسيلة الدفع ومصادر الدخل وأكبر مصروفاتك.",
      },
    ],
    tip: {
      en: "Pending records are shown apart and only join the totals once posted.",
      ar: "السجلات المعلّقة تظهر منفصلة ولا تدخل الإجماليات إلا بعد ترحيلها.",
    },
    try: {
      href: "/?demo=1&view=overview",
      label: { en: "Open the overview", ar: "افتح النظرة العامة" },
    },
  },
  {
    id: "plan",
    icon: "plan",
    title: { en: "Plan ahead", ar: "خطط مسبقًا" },
    intro: {
      en: "Bills, salaries and budgets in one place, kept separate from what really happened.",
      ar: "الفواتير والرواتب والميزانيات في مكان واحد، منفصلة عما حدث فعلًا.",
    },
    steps: [
      {
        en: "Create a recurring record for rent, subscriptions or salary — weekly, monthly or yearly.",
        ar: "أنشئ سجلًا متكررًا للإيجار أو الاشتراكات أو الراتب — أسبوعيًا أو شهريًا أو سنويًا.",
      },
      {
        en: "A bill on the 31st falls on the last day of shorter months.",
        ar: "الفاتورة في يوم 31 تقع في آخر يوم من الأشهر الأقصر.",
      },
      {
        en: "Confirm or skip each due item; it only changes your balances once posted.",
        ar: "أكّد أو تخطَّ كل بند مستحق؛ ولا يغيّر أرصدتك إلا بعد ترحيله.",
      },
      {
        en: "Set a monthly budget overall or per category and watch what is left.",
        ar: "حدد ميزانية شهرية إجمالية أو لكل تصنيف وتابع ما تبقى.",
      },
    ],
    tip: {
      en: "The 30-day forecast is an estimate and is always labelled as projected.",
      ar: "توقع الثلاثين يومًا تقدير، ويُوسم دائمًا بأنه متوقع.",
    },
    try: {
      href: "/?demo=1&view=plan",
      label: { en: "Open the plan", ar: "افتح التخطيط" },
    },
  },
  {
    id: "backups",
    icon: "backups",
    title: { en: "Keep it safe", ar: "احفظها بأمان" },
    intro: {
      en: "Your records belong to you. Take an encrypted copy and restore it whenever you need.",
      ar: "سجلاتك ملكك. خذ نسخة مشفرة واستعدها متى احتجت.",
    },
    steps: [
      {
        en: "Choose a recovery passphrase you will remember — it is never stored with the file.",
        ar: "اختر عبارة استرداد تتذكرها — لا تُحفظ مع الملف أبدًا.",
      },
      {
        en: "Download the encrypted backup and keep it somewhere safe.",
        ar: "نزّل النسخة المشفرة واحفظها في مكان آمن.",
      },
      {
        en: "To restore, upload the file, enter the passphrase and check the preview before confirming.",
        ar: "للاستعادة، ارفع الملف وأدخل العبارة وراجع المعاينة قبل التأكيد.",
      },
      {
        en: "A recovery copy of your current data is kept first, so a failed restore changes nothing.",
        ar: "تُحفظ نسخة من بياناتك الحالية أولًا، فلا يتغير شيء إن فشلت الاستعادة.",
      },
    ],
    tip: {
      en: "CSV is a report for spreadsheets, not a backup.",
      ar: "ملف CSV تقرير لجداول البيانات وليس نسخة احتياطية.",
    },
    try: {
      href: "/?demo=1&view=backups",
      label: { en: "See backups", ar: "شاهد النسخ الاحتياطية" },
    },
  },
  {
    id: "settings",
    icon: "settings",
    title: { en: "Make it yours, keep it secure", ar: "اجعلها لك وأبقها آمنة" },
    intro: {
      en: "Language, theme, time zone and account security live in Settings.",
      ar: "اللغة والمظهر والمنطقة الزمنية وأمان الحساب في الإعدادات.",
    },
    steps: [
      {
        en: "Switch between English and العربية and between light, dark or following your device.",
        ar: "بدّل بين العربية والإنجليزية وبين الفاتح والداكن أو اتباع جهازك.",
      },
      {
        en: "Change your password; other devices are signed out.",
        ar: "غيّر كلمة المرور؛ ويُسجَّل الخروج من الأجهزة الأخرى.",
      },
      {
        en: "Review signed-in devices and sign any of them out.",
        ar: "راجع الأجهزة المسجّل دخولها وسجّل خروج أي منها.",
      },
      {
        en: "Delete your account and all of its data from the server whenever you choose.",
        ar: "احذف حسابك وكل بياناته من الخادم متى شئت.",
      },
    ],
    tip: {
      en: "Downloaded backups and files in your own Google Drive are yours to keep or delete.",
      ar: "النسخ التي نزّلتها والملفات في Google Drive الخاص بك تبقى لك لتحتفظ بها أو تحذفها.",
    },
    try: {
      href: "/?demo=1&view=settings",
      label: { en: "Open settings", ar: "افتح الإعدادات" },
    },
  },
];

const BENEFITS: { icon: string; title: L; text: L }[] = [
  {
    icon: "plus",
    title: {
      en: "Fast enough for the checkout line",
      ar: "سريع بما يكفي عند الدفع",
    },
    text: {
      en: "Category first, recent shortcuts and remembered account.",
      ar: "التصنيف أولًا واختصارات حديثة وحساب محفوظ.",
    },
  },
  {
    icon: "done",
    title: { en: "Numbers you can trust", ar: "أرقام يمكنك الوثوق بها" },
    text: {
      en: "Exact money math, a balanced ledger and purchases counted once.",
      ar: "حسابات دقيقة ودفتر متوازن ومشتريات تُحتسب مرة واحدة.",
    },
  },
  {
    icon: "plan",
    title: { en: "See what is coming", ar: "اعرف ما هو قادم" },
    text: {
      en: "Recurring bills, budgets and a clearly labelled forecast.",
      ar: "فواتير متكررة وميزانيات وتوقع موسوم بوضوح.",
    },
  },
  {
    icon: "shield",
    title: { en: "Private and portable", ar: "خاص وقابل للنقل" },
    text: {
      en: "Your workspace is yours alone; encrypted backups go where you go.",
      ar: "مساحتك لك وحدك؛ والنسخ المشفرة تنتقل معك.",
    },
  },
  {
    icon: "globe",
    title: { en: "Arabic and English", ar: "العربية والإنجليزية" },
    text: {
      en: "Right-to-left done properly, with Arabic and Western digits.",
      ar: "اتجاه من اليمين لليسار بشكل صحيح، مع الأرقام العربية والغربية.",
    },
  },
  {
    icon: "moon",
    title: { en: "Comfortable day and night", ar: "مريح ليلًا ونهارًا" },
    text: {
      en: "Light, dark or follow your device, on any screen size.",
      ar: "فاتح أو داكن أو حسب جهازك، على أي حجم شاشة.",
    },
  },
];

const FAQ: { q: L; a: L }[] = [
  {
    q: {
      en: "Is the demo my real data?",
      ar: "هل العرض التجريبي بياناتي الحقيقية؟",
    },
    a: {
      en: "No. The demo uses made-up records stored only in your browser. Create a workspace for your own records.",
      ar: "لا. يستخدم العرض سجلات وهمية محفوظة في متصفحك فقط. أنشئ مساحة لسجلاتك الخاصة.",
    },
  },
  {
    q: {
      en: "Why doesn't paying my credit card count as spending?",
      ar: "لماذا لا يُحتسب سداد البطاقة إنفاقًا؟",
    },
    a: {
      en: "You already recorded the purchases on the card. The payment only moves money between your own accounts.",
      ar: "لقد سجّلت المشتريات على البطاقة مسبقًا. السداد ينقل المال بين حساباتك فقط.",
    },
  },
  {
    q: {
      en: "What happens if I forget my backup passphrase?",
      ar: "ماذا لو نسيت عبارة الاسترداد؟",
    },
    a: {
      en: "The file cannot be opened without it — that is what keeps it private. Make a new backup with a new passphrase while you can still sign in.",
      ar: "لا يمكن فتح الملف بدونها — وهذا ما يحفظ خصوصيته. أنشئ نسخة جديدة بعبارة جديدة ما دمت تستطيع تسجيل الدخول.",
    },
  },
  {
    q: {
      en: "Can I change my currency later?",
      ar: "هل يمكنني تغيير العملة لاحقًا؟",
    },
    a: {
      en: "Yes, in Settings. Once you have records you confirm the change first: amounts keep their numbers (100 stays 100) and are not converted at an exchange rate. Multi-currency accounts with rates are planned.",
      ar: "نعم، من الإعدادات. بعد وجود سجلات تؤكد التغيير أولًا: تحتفظ المبالغ بأرقامها (100 تبقى 100) ولا تُحوَّل بسعر صرف. الحسابات متعددة العملات بأسعار الصرف مخطط لها.",
    },
  },
  {
    q: { en: "Does it work offline?", ar: "هل يعمل دون اتصال؟" },
    a: {
      en: "It needs a connection to save. The demo keeps working in your browser.",
      ar: "يحتاج اتصالًا للحفظ. ويستمر العرض التجريبي بالعمل في متصفحك.",
    },
  },
];

const STORE = "pem-guide-done";

export function Guide() {
  const display = usePublicDisplay();
  const { lang, t } = display;
  const pick = (l: L) => l[lang];
  const [active, setActive] = useState(CHAPTERS[0].id);
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(STORE) || "[]"));
    } catch {}
    const hash = location.hash.slice(1);
    if (CHAPTERS.some((c) => c.id === hash)) setActive(hash);
  }, []);
  const toggleDone = (id: string) => {
    const next = done.includes(id)
      ? done.filter((x) => x !== id)
      : [...done, id];
    setDone(next);
    localStorage.setItem(STORE, JSON.stringify(next));
  };
  const open = (id: string) => {
    setActive(id);
    history.replaceState(null, "", "#" + id);
    document.getElementById("chapter")?.focus({ preventScroll: false });
  };
  const index = CHAPTERS.findIndex((c) => c.id === active);
  const chapter = CHAPTERS[index];
  const percent = Math.round((done.length * 100) / CHAPTERS.length);
  const dateText = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(new Date(d + "T12:00:00Z"));

  return (
    <div className="public-page guide-page">
      <a className="skip" href="#chapter">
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
          aria-label={t("Guide navigation", "تنقل الدليل")}
          className="public-links"
        >
          <a href="/welcome/">{t("Home", "الرئيسية")}</a>
          <a href="#benefits">{t("Benefits", "المزايا")}</a>
          <a href="#whats-new">{t("What's new", "الجديد")}</a>
        </nav>
        <div className="public-actions">
          <DisplayToggles {...display} />
          <a
            className="button primary"
            href="/?demo=1"
            aria-label={t("Try the demo", "جرّب العرض")}
          >
            <Icon name="demo" size={17} />
            <span>{t("Try the demo", "جرّب العرض")}</span>
          </a>
        </div>
      </header>

      <section className="guide-hero">
        <span className="eyebrow">{t("Guide", "الدليل")}</span>
        <h1>
          {t(
            "Learn the essentials in ten minutes.",
            "تعلّم الأساسيات في عشر دقائق.",
          )}
        </h1>
        <p>
          {t(
            "Nine short chapters. Open one, follow the steps, try it in the demo and tick it off.",
            "تسعة فصول قصيرة. افتح فصلًا واتبع الخطوات وجرّبه في العرض ثم علّمه كمكتمل.",
          )}
        </p>
        <div className="guide-meta">
          <span className="pill">
            {t("Version", "الإصدار")} <bdi>{VERSION}</bdi>
          </span>
          <span className="pill">{pick(RELEASE_STAGE)}</span>
        </div>
        <div className="guide-progress" aria-live="polite">
          <div
            className="progress"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("Guide progress", "تقدم الدليل")}
          >
            <i style={{ width: percent + "%" }} />
          </div>
          <small>
            {done.length} / {CHAPTERS.length}{" "}
            {t("chapters done", "فصول مكتملة")}
          </small>
        </div>
      </section>

      <div className="guide-layout">
        <nav className="guide-toc" aria-label={t("Chapters", "الفصول")}>
          <ol>
            {CHAPTERS.map((c, i) => (
              <li key={c.id}>
                <button
                  className={c.id === active ? "active" : ""}
                  aria-current={c.id === active ? "step" : undefined}
                  onClick={() => open(c.id)}
                >
                  <span
                    className={
                      "toc-number" + (done.includes(c.id) ? " done" : "")
                    }
                  >
                    {done.includes(c.id) ? (
                      <Icon name="check" size={14} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span>{pick(c.title)}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <article
          id="chapter"
          className="panel guide-chapter"
          tabIndex={-1}
          aria-labelledby="chapter-title"
        >
          <div className="chapter-head">
            <span className="chapter-icon">
              <Icon name={chapter.icon} size={24} />
            </span>
            <div>
              <small className="muted">
                {t("Chapter", "الفصل")} {index + 1} / {CHAPTERS.length}
              </small>
              <h2 id="chapter-title">{pick(chapter.title)}</h2>
            </div>
          </div>
          <p className="chapter-intro">{pick(chapter.intro)}</p>
          <ol className="chapter-steps">
            {chapter.steps.map((s, i) => (
              <li key={i}>
                <span className="step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <span>{pick(s)}</span>
              </li>
            ))}
          </ol>
          <div className="chapter-tip">
            <Icon name="tip" size={18} />
            <p>{pick(chapter.tip)}</p>
          </div>
          <div className="chapter-actions">
            <a className="button primary" href={chapter.try.href}>
              <Icon name="demo" size={17} />
              {pick(chapter.try.label)}
            </a>
            <button
              className={
                "button" + (done.includes(chapter.id) ? " is-done" : "")
              }
              aria-pressed={done.includes(chapter.id)}
              onClick={() => toggleDone(chapter.id)}
            >
              <Icon
                name={done.includes(chapter.id) ? "done" : "check"}
                size={17}
              />
              {done.includes(chapter.id)
                ? t("Done", "مكتمل")
                : t("Mark as done", "علّمه كمكتمل")}
            </button>
          </div>
          <div className="chapter-nav">
            <button
              className="text-button"
              disabled={index === 0}
              onClick={() => open(CHAPTERS[index - 1].id)}
            >
              <Icon name="arrow" size={15} className="flip" />
              {t("Previous", "السابق")}
            </button>
            <button
              className="text-button"
              disabled={index === CHAPTERS.length - 1}
              onClick={() => open(CHAPTERS[index + 1].id)}
            >
              {t("Next", "التالي")}
              <Icon name="arrow" size={15} />
            </button>
          </div>
        </article>
      </div>

      <section id="benefits" className="public-section">
        <h2>{t("Why it helps", "لماذا يفيدك")}</h2>
        <div className="benefit-grid">
          {BENEFITS.map((b) => (
            <article className="panel benefit-card" key={b.icon}>
              <span className="chapter-icon">
                <Icon name={b.icon} size={20} />
              </span>
              <h3>{pick(b.title)}</h3>
              <p>{pick(b.text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="public-section" aria-labelledby="faq-title">
        <h2 id="faq-title">{t("Questions", "أسئلة شائعة")}</h2>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q.en}>
              <summary>{pick(f.q)}</summary>
              <p>{pick(f.a)}</p>
            </details>
          ))}
        </div>
      </section>

      <section
        id="whats-new"
        className="public-section"
        aria-labelledby="new-title"
      >
        <h2 id="new-title">
          <Icon name="history" size={22} /> {t("What's new", "الجديد")}
        </h2>
        <ol className="release-list">
          {RELEASES.map((r, i) => (
            <li key={r.version}>
              <details open={i === 0}>
                <summary>
                  <span className="release-version">
                    <bdi>v{r.version}</bdi>
                  </span>
                  <strong>{pick(r.title)}</strong>
                  <time dateTime={r.date}>{dateText(r.date)}</time>
                  {i === 0 && (
                    <span className="pill">{t("Latest", "الأحدث")}</span>
                  )}
                </summary>
                <ul>
                  {r.items.map((item) => (
                    <li key={item.en}>{pick(item)}</li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <footer className="public-footer">
        <span>
          {APP_NAME} · {t("Version", "الإصدار")} <bdi>{VERSION}</bdi>
        </span>
        <span className="public-footer-links">
          <a href="/welcome/">{t("Home", "الرئيسية")}</a>
          <a href="/signin/">{t("Sign in", "تسجيل الدخول")}</a>
          <a href="/signup/">{t("Create workspace", "أنشئ مساحة")}</a>
        </span>
      </footer>
    </div>
  );
}
