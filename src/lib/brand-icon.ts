/**
 * The site icon is the same mark as the logo in the header: the "wallet cards" glyph on a rounded
 * square in the theme's primary colour. public/icon.svg is the Evergreen version (generated files:
 * node scripts/make-icons.mjs); in the browser the tab icon is redrawn in the active colour theme.
 */
export function brandIconSvg(background: string, foreground: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="${background}"/><g transform="translate(12 12) scale(1.6667)" fill="none" stroke="${foreground}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2"/><path d="M3 11h3c.8 0 1.6.3 2.1.9l1.1.9c1.6 1.6 4.1 1.6 5.7 0l1.1-.9c.5-.5 1.3-.9 2.1-.9H21"/></g></svg>`;
}

/** Point the tab icon at the logo drawn in the current theme colours. */
export function applyBrandIcon() {
  if (typeof document === "undefined") return;
  const css = getComputedStyle(document.documentElement);
  const bg = css.getPropertyValue("--primary").trim() || "#296b56";
  const fg = css.getPropertyValue("--surface").trim() || "#ffffff";
  const href = "data:image/svg+xml," + encodeURIComponent(brandIconSvg(bg, fg));
  let link = document.querySelector<HTMLLinkElement>("link#theme-icon");
  if (!link) {
    link = document.createElement("link");
    link.id = "theme-icon";
    link.rel = "icon";
    link.type = "image/svg+xml";
    document.head.appendChild(link);
  }
  // Browsers use the last matching icon link, so keep the themed one last.
  document.head.appendChild(link);
  if (link.href !== href) link.href = href;
}
