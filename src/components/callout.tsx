"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./icon";

export type Tone = "success" | "info" | "warning" | "error";
const ICONS: Record<Tone, string> = {
  success: "success",
  info: "info",
  warning: "alert",
  error: "alert",
};

/**
 * One design for every in-page message (confirmations, notices, warnings and errors): a tinted
 * card with a coloured icon badge, an optional title, the message and optional actions. Errors are
 * announced immediately (role="alert"); everything else politely (role="status"). Colours come from
 * the active colour theme, in light and dark.
 */
export function Callout({
  tone = "info",
  title,
  children,
  icon,
  actions,
  onDismiss,
  dismissLabel = "Dismiss",
  className = "",
  compact = false,
  role,
}: {
  tone?: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  icon?: string;
  actions?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
  compact?: boolean;
  role?: "alert" | "status" | "note";
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Errors scroll themselves into view, so a problem at the end of a long form is never missed.
  useEffect(() => {
    if (tone === "error" && !className.includes("callout-floating"))
      ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [tone, className, children]);
  return (
    <div
      ref={ref}
      className={`callout callout-${tone}${compact ? " callout-compact" : ""} ${className}`.trim()}
      role={role || (tone === "error" ? "alert" : "status")}
    >
      <span className="callout-icon" aria-hidden="true">
        <Icon name={icon || ICONS[tone]} size={compact ? 16 : 19} />
      </span>
      <div className="callout-body">
        {title && <strong className="callout-title">{title}</strong>}
        {children && <div className="callout-text">{children}</div>}
        {actions && <div className="callout-actions">{actions}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          className="callout-close"
          onClick={onDismiss}
          aria-label={dismissLabel}
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
