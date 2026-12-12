/** Product version and "What's new" history shown in the guide and on the home page. */
export const VERSION = "0.5.1";
export const RELEASE_STAGE = {
  en: "Preview — not yet publicly launched",
  ar: "نسخة تجريبية — لم تُطلق للعامة بعد",
};

export interface Release {
  version: string;
  date: string;
  title: { en: string; ar: string };
  items: { en: string; ar: string }[];
}

export const RELEASES: Release[] = [
  {
    version: "0.5.1",
    date: "2026-12-12",
    title: {
      en: "Google sign-in recovery",
      ar: "استعادة تسجيل الدخول باستخدام Google",
    },
    items: [
      {
        en: "If Google sign-in is cancelled or expires, you can retry or continue with email. Existing accounts get directions for connecting Google in Settings.",
        ar: "إذا ألغيت تسجيل الدخول باستخدام Google أو انتهت صلاحية الطلب، يمكنك المحاولة مجددًا أو المتابعة بالبريد الإلكتروني. وتظهر للحسابات الحالية إرشادات لربط Google من الإعدادات.",
      },
    ],
  },
  {
    version: "0.5.0",
    date: "2026-12-11",
    title: {
      en: "Repeats, receipts and an in-app guide",
      ar: "التكرار والإيصالات ودليل داخل التطبيق",
    },
    items: [
      {
        en: "Repeat is off by default when adding an expense or income. Choose a schedule and review its next dates.",
        ar: "التكرار مُغلق افتراضيًا عند إضافة مصروف أو دخل. اختر جدولًا وراجع المواعيد القادمة.",
      },
      {
        en: "Create, edit, pause, resume or delete repeating records in Plan. Posted purchases keep their amounts and dates.",
        ar: "أنشئ السجلات المتكررة وعدّلها وأوقفها مؤقتًا واستأنفها أو احذفها من التخطيط. تحتفظ المشتريات المسجلة بمبالغها وتواريخها.",
      },
      {
        en: "Attach images or PDFs, preview and download them, or remove them when editing a record. Encrypted backups include the files.",
        ar: "أرفق صورًا أو ملفات PDF، وعاينها ونزّلها أو أزلها عند تعديل السجل. تشمل النسخ الاحتياطية المشفرة الملفات.",
      },
      {
        en: "The guide now opens inside the app with your menu, and its “Add a record” chapter explains every option of the form, including Repeat and attachments.",
        ar: "يفتح الدليل الآن داخل التطبيق مع قائمتك، ويشرح فصل «أضف سجلًا» كل خيارات النموذج، ومنها التكرار والمرفقات.",
      },
      {
        en: "The income form's Source label now appears in Arabic too.",
        ar: "يظهر حقل «المصدر» في نموذج الدخل باللغة العربية أيضًا.",
      },
    ],
  },
  {
    version: "0.4.0",
    date: "2026-12-10",
    title: { en: "Your colours, your currency", ar: "ألوانك وعملتك" },
    items: [
      {
        en: "Six colour themes — Evergreen, Ocean, Indigo, Sunset, Graphite and Rose — each with light and dark layouts, saved to your profile.",
        ar: "ست سمات ألوان — الأخضر الهادئ والمحيط والنيلي والغروب والجرافيت والوردي — لكل منها تصميم فاتح وداكن، وتُحفظ في ملفك.",
      },
      {
        en: "Interactive charts: hover or use the keyboard for details, hide series, switch between bars, area and a table, and open the exact records.",
        ar: "رسوم تفاعلية: مرّر أو استخدم لوحة المفاتيح للتفاصيل، وأخفِ البيانات، وبدّل بين الأعمدة والمساحة والجدول، وافتح السجلات المطابقة.",
      },
      {
        en: "26 currencies, including 3-decimal ones like KWD and BHD; change your currency at any time with a clear confirmation.",
        ar: "26 عملة، منها عملات بثلاث خانات عشرية مثل الدينار الكويتي والبحريني؛ وغيّر عملتك متى شئت مع تأكيد واضح.",
      },
      {
        en: "Site icon matching the logo in the browser tab (in your theme colour), on phone home screens and as an app icon.",
        ar: "أيقونة للموقع مطابقة للشعار في تبويب المتصفح (بلون سمتك)، وعلى شاشة الهاتف وكأيقونة تطبيق.",
      },
      {
        en: "Every time zone in Settings, grouped by region with its UTC offset, plus one tap to use your device's zone.",
        ar: "كل المناطق الزمنية في الإعدادات مجمّعة حسب المنطقة مع فرق التوقيت، ولمسة واحدة لاستخدام منطقة جهازك.",
      },
      {
        en: "Drop-down menus follow your colour theme in light and dark.",
        ar: "القوائم المنسدلة تتبع سمة الألوان في الوضعين الفاتح والداكن.",
      },
      {
        en: "Fixed: backups that contained balance adjustments or archived payment methods could not be restored.",
        ar: "إصلاح: تعذّرت استعادة النسخ التي تحتوي تسويات رصيد أو وسائل دفع مؤرشفة.",
      },
      {
        en: "Didn't get the verification email? Ask for a new one from the sign-in or sign-up screen.",
        ar: "لم تصلك رسالة التحقق؟ اطلب رسالة جديدة من شاشة تسجيل الدخول أو إنشاء الحساب.",
      },
      {
        en: "Welcome and first-account windows fit laptop screens, and the side menu always shows your profile.",
        ar: "نافذتا الترحيب وأول حساب تناسبان شاشات الحاسوب المحمول، والقائمة الجانبية تُظهر ملفك دائمًا.",
      },
      {
        en: "Clearer confirmations, warnings and error messages, in both languages.",
        ar: "رسائل تأكيد وتنبيه وخطأ أوضح، باللغتين.",
      },
    ],
  },
  {
    version: "0.3.0",
    date: "2026-12-10",
    title: {
      en: "Easier on phones, faster to add",
      ar: "أسهل على الهاتف وأسرع في الإضافة",
    },
    items: [
      {
        en: "Full-height phone menu with every section, language and theme.",
        ar: "قائمة كاملة على الهاتف تضم كل الأقسام واللغة والمظهر.",
      },
      {
        en: "Add form asks for the category first, with subcategories and your five most recent categories as shortcuts.",
        ar: "نموذج الإضافة يبدأ بالتصنيف مع التصنيفات الفرعية وأحدث خمسة تصنيفات استخدمتها كاختصارات.",
      },
      {
        en: "New account defaults to the one you used last.",
        ar: "يُختار تلقائيًا آخر حساب استخدمته.",
      },
      {
        en: "Light/dark button always shows the right icon, also when following the device.",
        ar: "زر الفاتح/الداكن يعرض الأيقونة الصحيحة دائمًا، حتى عند اتباع الجهاز.",
      },
      {
        en: "Interactive guide, version history and a new home page.",
        ar: "دليل تفاعلي وسجل إصدارات وصفحة رئيسية جديدة.",
      },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-12-09",
    title: { en: "Everyday management", ar: "إدارة يومية متكاملة" },
    items: [
      {
        en: "Edit, reorder and archive accounts; correct a balance without touching income or spending.",
        ar: "تعديل الحسابات وترتيبها وأرشفتها، وتصحيح الرصيد دون التأثير على الدخل أو الإنفاق.",
      },
      {
        en: "Several payment methods per account: cash, cards, bank transfer, e-wallet or your own.",
        ar: "عدة وسائل دفع لكل حساب: نقدًا أو بطاقات أو تحويل بنكي أو محفظة إلكترونية أو وسيلة خاصة.",
      },
      {
        en: "Category tree with Uncategorized for expenses and income, sorting and safe move-then-archive.",
        ar: "شجرة تصنيفات مع «غير مصنف» للمصروفات والدخل، وترتيب ونقل آمن قبل الأرشفة.",
      },
      {
        en: "Ledger filters for amount, payment method, label and sort, kept in shareable links.",
        ar: "تصفية السجل حسب المبلغ ووسيلة الدفع والوسم والترتيب، مع روابط قابلة للمشاركة.",
      },
      {
        en: "Overview compares with the previous period and shows income sources, payment methods and largest expenses.",
        ar: "النظرة العامة تقارن بالفترة السابقة وتعرض مصادر الدخل ووسائل الدفع وأكبر المصروفات.",
      },
      {
        en: "Settings: change password, sign out other devices, connect Google sign-in, delete account and data.",
        ar: "الإعدادات: تغيير كلمة المرور، وتسجيل الخروج من الأجهزة الأخرى، وربط Google، وحذف الحساب والبيانات.",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-12-09",
    title: { en: "Foundations", ar: "الأساسيات" },
    items: [
      {
        en: "Exact money math in minor units with a balanced ledger underneath.",
        ar: "حسابات مالية دقيقة بالوحدات الصغرى مع دفتر متوازن في الخلفية.",
      },
      {
        en: "Sign up with email verification, onboarding, accounts, expenses, income, transfers and refunds.",
        ar: "تسجيل مع تأكيد البريد، وإعداد أولي، وحسابات، ومصروفات، ودخل، وتحويلات، واستردادات.",
      },
      {
        en: "Recurring records, monthly budgets and a 30-day forecast (first version).",
        ar: "سجلات متكررة وميزانيات شهرية وتوقع لثلاثين يومًا (إصدار أول).",
      },
      {
        en: "Encrypted backup download and safe restore with a recovery copy.",
        ar: "تنزيل نسخة احتياطية مشفرة واستعادة آمنة مع نسخة للرجوع.",
      },
      {
        en: "English and Arabic, light and dark, on phone, tablet and desktop.",
        ar: "العربية والإنجليزية، فاتح وداكن، على الهاتف والجهاز اللوحي والحاسوب.",
      },
    ],
  },
];
