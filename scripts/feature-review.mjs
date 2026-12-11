// Standalone finite review of the synthetic build; never opens real data.
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { featureReview } from "./feature-browser-check.mjs";
const root = path.resolve("out");
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const server = createServer((req, res) => {
  const name = decodeURIComponent(
    new URL(req.url, "http://localhost").pathname,
  );
  let file = path.resolve(root, "." + name);
  if (!file.startsWith(root + path.sep) && file !== root)
    return res.writeHead(403).end();
  if (name.endsWith("/")) file = path.join(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end();
  res.setHeader(
    "Content-Type",
    types[path.extname(file)] || "application/octet-stream",
  );
  res.end(readFileSync(file));
});
let browser;
const report = { screens: [], flows: [] };
try {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === "win32" ? { channel: "msedge" } : {}),
  });
  await featureReview(
    `http://127.0.0.1:${server.address().port}`,
    browser,
    report,
  );
} finally {
  await browser?.close();
  server.close();
  mkdirSync("checks/features", { recursive: true });
  writeFileSync("checks/features/report.json", JSON.stringify(report, null, 2));
}
const failed = report.flows.filter((f) => !f.passed);
console.log(
  `Feature combinations ${report.screens.length}; flows ${report.flows.length}; failures ${failed.length}`,
);
for (const f of failed) console.log(f.flow, f.detail);
process.exitCode = failed.length ? 1 : 0;
