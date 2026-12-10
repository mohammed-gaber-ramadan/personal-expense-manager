import { mkdirSync, copyFileSync, cpSync, existsSync } from "node:fs";
mkdirSync("out", { recursive: true });
for (const route of [
  "",
  "welcome",
  "guide",
  "signin",
  "signup",
  "reset-password",
]) {
  const src = route
    ? `.next/server/app/${route}.html`
    : ".next/server/app/index.html";
  if (existsSync(src)) {
    mkdirSync(`out/${route}`, { recursive: true });
    copyFileSync(src, `out/${route}/index.html`);
  }
}
cpSync(".next/static", "out/_next/static", { recursive: true });
if (existsSync("public")) cpSync("public", "out", { recursive: true });
console.log(
  "Static synthetic preview written to out/. Real accounts require npm start and SQLite.",
);
