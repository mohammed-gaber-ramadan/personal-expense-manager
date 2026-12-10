"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icon";
import { applyBrandIcon } from "@/lib/brand-icon";

export type Lang = "en" | "ar";
type ThemePref = "light" | "dark" | "system";

/**
 * Language and theme for signed-out pages (home, guide). Uses the same stored preference as the app
 * (`pem-display`), which the layout script applies before first paint.
 */
export function usePublicDisplay() {
  const [lang, setLang] = useState<Lang>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () => {
      try {
        return JSON.parse(localStorage.getItem("pem-display") || "{}") as {
          language?: Lang;
          theme?: ThemePref;
          palette?: string;
        };
      } catch {
        return {};
      }
    };
    const p = read();
    setLang(p.language === "ar" ? "ar" : "en");
    document.documentElement.dataset.palette = p.palette || "evergreen";
    const m = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const pref = read().theme || "system";
      const resolved =
        pref === "system" ? (m.matches ? "dark" : "light") : pref;
      document.documentElement.dataset.theme = resolved;
      setTheme(resolved);
      applyBrandIcon();
    };
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, []);
  const save = (patch: { language?: Lang; theme?: ThemePref }) => {
    let p = {};
    try {
      p = JSON.parse(localStorage.getItem("pem-display") || "{}");
    } catch {}
    localStorage.setItem("pem-display", JSON.stringify({ ...p, ...patch }));
  };
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  return {
    lang,
    theme,
    t: (en: string, ar: string) => (lang === "ar" ? ar : en),
    toggleLang: () => {
      const next = lang === "en" ? "ar" : "en";
      save({ language: next });
      setLang(next);
    },
    toggleTheme: () => {
      const next = theme === "dark" ? "light" : "dark";
      save({ theme: next });
      document.documentElement.dataset.theme = next;
      setTheme(next);
      applyBrandIcon();
    },
  };
}

export function DisplayToggles({
  lang,
  theme,
  toggleLang,
  toggleTheme,
}: ReturnType<typeof usePublicDisplay>) {
  return (
    <>
      <button
        className="icon-button lang-button"
        onClick={toggleLang}
        aria-label={lang === "en" ? "التبديل إلى العربية" : "Switch to English"}
        lang={lang === "en" ? "ar" : "en"}
      >
        {lang === "en" ? "ع" : "EN"}
      </button>
      <button
        className="icon-button theme-toggle"
        onClick={toggleTheme}
        aria-label={lang === "ar" ? "المظهر الداكن" : "Dark theme"}
        aria-pressed={theme === "dark"}
      >
        <Icon name={theme === "dark" ? "sun" : "moon"} size={19} />
      </button>
    </>
  );
}
