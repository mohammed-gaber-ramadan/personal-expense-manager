// Diagnostic: phone menu final position, add form and settings at phone width (synthetic demo only).
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
const root = path.resolve("out");
const server = createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = path.resolve(root, "." + name);
  if (name.endsWith("/")) f = path.join(f, "index.html");
  if (!existsSync(f)) return res.writeHead(404).end();
  res.setHeader("Content-Type", f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".css") ? "text/css" : "application/octet-stream");
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const b = await chromium.launch({ channel: "msedge" });
for (const lang of ["en", "ar"]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: lang === "ar" ? "dark" : "light" });
  const p = await ctx.newPage();
  await p.goto(base + "/?demo=1");
  await p.locator(".summary-card").first().waitFor();
  if (lang === "ar") {
    await p.getByRole("button", { name: "Change language", exact: true }).click();
    await p.waitForFunction(() => document.documentElement.dir === "rtl");
  }
  await p.locator(".menu-button").click();
  await p.waitForTimeout(600);
  console.log(lang, JSON.stringify(await p.locator("dialog.mobile-menu").boundingBox()));
  await p.screenshot({ path: `checks/m1/phone-menu-${lang}.png` });
  await p.keyboard.press("Escape");
  await p.locator(".mobile-add").click();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `checks/m1/phone-add-${lang}.png` });
  await p.keyboard.press("Escape");
  await p.goto(base + "/?demo=1&view=settings");
  await p.locator(".security-preview").scrollIntoViewIfNeeded();
  await p.screenshot({ path: `checks/m1/phone-settings-${lang}.png` });
  await ctx.close();
}
await b.close();
server.close();
