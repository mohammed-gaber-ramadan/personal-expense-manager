"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./icon";
import { APP_NAME } from "@/lib/config";

export interface MenuItem {
  id: string;
  label: string;
  hint: string;
  icon: string;
  badge?: number;
}

/**
 * Phone main menu (FND-03): a full-height navigation sheet instead of a small pop-up.
 * Uses a modal <dialog>, so focus stays inside, Escape closes it and the page behind is inert.
 */
export function MobileMenu({
  open,
  onClose,
  items,
  current,
  onSelect,
  t,
  name,
  subtitle,
  language,
  theme,
  onLanguage,
  onTheme,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  items: MenuItem[][];
  current: string;
  onSelect: (id: string) => void;
  t: (s: string) => string;
  name: string;
  subtitle: string;
  language: string;
  theme: "light" | "dark";
  onLanguage: () => void;
  onTheme: () => void;
  footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="mobile-menu"
      aria-label={t("Main menu")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="mobile-menu-sheet">
        <div className="mobile-menu-head">
          <span className="brand">
            <span className="brand-mark">
              <Icon name="brand" size={22} />
            </span>
            <span>{APP_NAME}</span>
          </span>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label={t("Close menu")}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="mobile-menu-profile">
          <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
          <span>
            <strong>{name}</strong>
            <small>{subtitle}</small>
          </span>
        </div>
        <nav aria-label={t("Main navigation")}>
          {items.map((group, g) => (
            <ul key={g} className="mobile-menu-group">
              {group.map((item) => (
                <li key={item.id}>
                  <button
                    className={current === item.id ? "selected" : ""}
                    aria-current={current === item.id ? "page" : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="mobile-menu-icon">
                      <Icon name={item.icon} size={20} />
                    </span>
                    <span className="mobile-menu-text">
                      <strong>{item.label}</strong>
                      <small>{item.hint}</small>
                    </span>
                    {!!item.badge && (
                      <span className="nav-count">{item.badge}</span>
                    )}
                    <Icon name="right" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </nav>
        <div className="mobile-menu-prefs">
          <button className="button" onClick={onLanguage}>
            <Icon name="globe" size={18} />
            {language === "en" ? "العربية" : "English"}
          </button>
          <button
            className="button"
            onClick={onTheme}
            aria-pressed={theme === "dark"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
            {t(theme === "dark" ? "Light theme" : "Dark theme")}
          </button>
        </div>
        {footer}
      </div>
    </dialog>
  );
}
