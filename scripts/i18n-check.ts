import { readFileSync } from "node:fs";
import { translate } from "../src/lib/i18n";
const src = [
  "src/components/money-app.tsx",
  "src/components/manage-forms.tsx",
  "src/components/security-settings.tsx",
  "src/components/mobile-menu.tsx",
  "src/components/charts.tsx",
  "src/components/appearance.tsx",
]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");
const keys = new Set<string>();
for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
for (const m of src.matchAll(/\[\s*"[a-z-]+",\s*"([A-Z][^"]*)"\s*\]/g))
  keys.add(m[1]);
const brands = new Set(["Google Drive"]); // proper names stay in Latin script
const missing = [...keys].filter(
  (k) => !brands.has(k) && translate(k, "ar") === k,
);
console.log(
  missing.length
    ? "Missing Arabic: " + missing.join(" | ")
    : "All " + keys.size + " literal UI keys translated",
);
process.exitCode = missing.length ? 1 : 0;
