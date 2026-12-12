const googleRecovery = {
  cancelled: {
    en: "Google sign-in was cancelled. Try again or continue with email.",
    ar: "تم إلغاء تسجيل الدخول باستخدام Google. حاول مجددًا أو تابع بالبريد الإلكتروني.",
  },
  expired: {
    en: "This Google sign-in request expired. Start again or continue with email.",
    ar: "انتهت صلاحية طلب تسجيل الدخول باستخدام Google. ابدأ من جديد أو تابع بالبريد الإلكتروني.",
  },
  unlinked: {
    en: "Sign in using your existing method, then connect Google in Settings.",
    ar: "سجّل الدخول بطريقتك الحالية، ثم اربط حساب Google من الإعدادات.",
  },
  unavailable: {
    en: "Google sign-in is unavailable. You can continue with email.",
    ar: "تسجيل الدخول باستخدام Google غير متاح. يمكنك المتابعة بالبريد الإلكتروني.",
  },
  retry: {
    en: "Google sign-in could not finish. Try again or continue with email.",
    ar: "تعذّر إكمال تسجيل الدخول باستخدام Google. حاول مجددًا أو تابع بالبريد الإلكتروني.",
  },
};

export function googleRecoveryMessage(code: string) {
  switch (code.toLowerCase()) {
    case "access_denied":
      return googleRecovery.cancelled;
    case "state_not_found":
    case "state_mismatch":
    case "invalid_state":
    case "invalid_code":
    case "state_expired":
      return googleRecovery.expired;
    case "account_not_linked":
      return googleRecovery.unlinked;
    case "provider_not_found":
    case "oauth_provider_not_found":
      return googleRecovery.unavailable;
    default:
      return googleRecovery.retry;
  }
}
