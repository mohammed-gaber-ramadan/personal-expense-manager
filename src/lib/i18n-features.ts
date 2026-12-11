/** REC-01/02 and LED-03. Stable English keys; user-entered names are never translated. */
export const arFeatures: Record<string, string> = {
  Repeating: "متكرر",
  Attachments: "المرفقات",
  // GUIDE-01: the guide is a page inside the app layout.
  "Learn the essentials in ten minutes.": "تعلّم الأساسيات في عشر دقائق.",
  Guide: "الدليل",
  // The income form's label for who paid you.
  Source: "المصدر",
  "With or without files": "بمرفقات أو بدونها",
  "With receipts or files": "مع إيصالات أو ملفات",
  "Repeating records": "السجلات المتكررة",
  "Expenses and income that repeat every day, week, month or year.":
    "مصروفات ودخل تتكرر يوميًا أو أسبوعيًا أو شهريًا أو سنويًا.",
  "New repeating record": "سجل متكرر جديد",
  "Edit repeating record": "تعديل سجل متكرر",
  "Create repeating record": "إنشاء سجل متكرر",
  "Save changes": "حفظ التغييرات",
  "Nothing repeats yet": "لا توجد سجلات متكررة بعد",
  "Choose “Repeat” when you add an expense, or create a repeating record here.":
    "اختر «تكرار» عند إضافة مصروف، أو أنشئ سجلًا متكررًا هنا.",
  "No more dates": "لا توجد مواعيد أخرى",
  Next: "التالي",
  Ends: "ينتهي",
  posted: "مسجل",
  "Receipts and files": "الإيصالات والملفات",
  "Show in Transactions": "عرض في المعاملات",
  Record: "السجل",
  Files: "الملفات",
  "No receipts in this period": "لا توجد إيصالات في هذه الفترة",
  "Attach a photo or PDF when you add or edit an expense.":
    "أرفق صورة أو ملف PDF عند إضافة مصروف أو تعديله.",
  "{active} active · {paused} paused": "{active} نشط · {paused} متوقف مؤقتًا",
  "Manage repeating records": "إدارة السجلات المتكررة",
  Paused: "متوقف مؤقتًا",
  Ended: "منتهٍ",
  "Future dates of this schedule will no longer appear or be posted.":
    "لن تظهر المواعيد القادمة لهذا الجدول أو تُسجل بعد الآن.",
  "The {n} records already posted stay in your history, reports and backups.":
    "تبقى السجلات الـ {n} المسجلة سابقًا في تاريخك وتقاريرك ونسخك الاحتياطية.",
  "Keep it": "الاحتفاظ به",
  "Delete repeating record": "حذف السجل المتكرر",
  Repeat: "تكرار",
  "How often": "معدل التكرار",
  "Does not repeat": "لا يتكرر",
  "Every day": "كل يوم",
  "Every week": "كل أسبوع",
  "Every month": "كل شهر",
  "Every year": "كل سنة",
  "Every {n} days": "كل {n} أيام",
  "Every {n} weeks": "كل {n} أسابيع",
  "Every {n} months": "كل {n} أشهر",
  "Every {n} years": "كل {n} سنوات",
  "Post automatically on the due date": "التسجيل تلقائيًا في موعد الاستحقاق",
  "Off: each date waits in Plan for you to confirm or skip it.":
    "عند الإيقاف: ينتظر كل موعد في التخطيط لتأكيده أو تخطيه.",
  "This record is the first one. Next dates":
    "هذا هو السجل الأول. المواعيد القادمة",
  "None (the schedule has ended)": "لا يوجد (انتهى الجدول)",
  "In shorter months it falls on the last day.":
    "في الأشهر الأقصر يكون الموعد في آخر يوم.",
  "In non-leap years, February 29 falls on February 28.":
    "في السنوات غير الكبيسة يكون موعد ٢٩ فبراير في ٢٨ فبراير.",
  "Manage it later in Plan → Repeating records.":
    "أدره لاحقًا من التخطيط ← السجلات المتكررة.",
  "This record belongs to a repeating schedule. Edit the schedule in Plan → Repeating records.":
    "هذا السجل تابع لجدول متكرر. عدّل الجدول من التخطيط ← السجلات المتكررة.",
  "You can attach up to 5 files to a record.":
    "يمكنك إرفاق ٥ ملفات بحد أقصى لكل سجل.",
  Remove: "إزالة",
  "Uploading…": "جارٍ الرفع…",
  "Attach a photo or file": "إرفاق صورة أو ملف",
  "JPG, PNG, WebP, GIF or PDF · up to 5 MB each · 5 per record":
    "JPG أو PNG أو WebP أو GIF أو PDF · حتى ٥ م.ب للملف · ٥ لكل سجل",
  "25 MB total attachment storage per workspace.":
    "مساحة المرفقات الإجمالية ٢٥ م.ب لكل مساحة عمل.",
  Preview: "معاينة",
  Download: "تنزيل",
  "This file can’t be shown": "تعذّر عرض هذا الملف",
  "It may have been removed. Try downloading it instead.":
    "ربما أُزيل الملف. جرّب تنزيله.",
  "Loading…": "جارٍ التحميل…",
  Previous: "السابق",
  "Changes apply to upcoming dates. Records already posted keep their amount and date.":
    "تُطبق التغييرات على المواعيد القادمة. تحتفظ السجلات المسجلة بمبالغها وتواريخها.",
  "For example: Rent, Gym, Salary": "مثلًا: الإيجار، النادي، الراتب",
  Repeats: "يتكرر",
  Every: "كل",
  Starts: "يبدأ",
  "Next dates": "المواعيد القادمة",
  "Only expenses and income can repeat.": "يمكن تكرار المصروفات والدخل فقط.",
  "The end date must be on or after the record's date.":
    "يجب ألا يسبق تاريخ الانتهاء تاريخ السجل.",
  "The end date must be on or after the start date.":
    "يجب ألا يسبق تاريخ الانتهاء تاريخ البداية.",
  "A repeating record cannot change type. Create a separate record instead.":
    "لا يمكن تغيير نوع سجل متكرر. أنشئ سجلًا منفصلًا.",
  "The same file is attached twice.": "أُرفق الملف نفسه مرتين.",
  "Files can be attached to expenses, income and refunds.":
    "يمكن إرفاق الملفات بالمصروفات والدخل والاستردادات.",
  "The file is empty.": "الملف فارغ.",
  "Each file must be 5 MB or smaller.": "يجب ألا يتجاوز حجم الملف ٥ م.ب.",
  "Only JPG, PNG, WebP, GIF images and PDF files can be attached.":
    "يمكن إرفاق صور JPG وPNG وWebP وGIF وملفات PDF فقط.",
  "Your attachment storage is full (25 MB). Remove some files first.":
    "مساحة المرفقات ممتلئة (٢٥ م.ب). أزل بعض الملفات أولًا.",
  "An attached file was not found. Upload it again.":
    "لم يُعثر على ملف مرفق. ارفعه مجددًا.",
  "This file already belongs to another record. Upload a separate copy.":
    "هذا الملف مرتبط بسجل آخر. ارفع نسخة منفصلة.",
  "An attached file is missing from storage. Backup was not created.":
    "ملف مرفق مفقود من التخزين. لم تُنشأ النسخة الاحتياطية.",
  "This file is no longer in this browser's demo storage.":
    "لم يعد الملف في تخزين العرض التجريبي لهذا المتصفح.",
  "The file could not be uploaded.": "تعذّر رفع الملف.",
  "Choose a file to attach.": "اختر ملفًا لإرفاقه.",
  "Rule not found.": "لم يُعثر على الجدول المتكرر.",
  "Invalid recurrence dates.": "تواريخ التكرار غير صحيحة.",
  "Invalid amount.": "أدخل مبلغًا أكبر من الصفر.",
};
