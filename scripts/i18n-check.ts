import { readFileSync } from "node:fs";
import { translate } from "../src/lib/i18n";
const src = [
  "src/components/money-app.tsx",
  "src/components/manage-forms.tsx",
  "src/components/security-settings.tsx",
  "src/components/mobile-menu.tsx",
  "src/components/charts.tsx",
  "src/components/appearance.tsx",
  "src/components/attachments.tsx",
  "src/components/rule-form.tsx",
]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");
const keys = new Set<string>();
for (const key of [
  "Save changes",
  "Create repeating record",
  "Edit repeating record",
  "Every {n} days",
  "Every {n} weeks",
  "Every {n} months",
  "Every {n} years",
  "Paused",
  "Active",
  "Ended",
  // Chosen with a condition, so the t("…") scan below cannot see them.
  "Source",
  "Payee",
  "Guide & what's new",
  "Guide",
  "Learn the essentials in ten minutes.",
])
  keys.add(key);
// Guide (public and in-app): every English text has an Arabic twin.
{
  const guide = readFileSync("src/components/guide.tsx", "utf8");
  const en = (guide.match(/\ben: "/g) || []).length;
  const ar = (guide.match(/\bar: "/g) || []).length;
  if (en !== ar) {
    console.log(`Guide: ${en} English texts but ${ar} Arabic texts`);
    process.exitCode = 1;
  }
  for (const m of guide.matchAll(/\bt\(\s*"[^"]*",\s*""\s*\)/g)) {
    console.log("Guide: empty Arabic text in " + m[0]);
    process.exitCode = 1;
  }
}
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
if (missing.length) process.exitCode = 1;
