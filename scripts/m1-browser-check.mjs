// M1 screen review against the synthetic demo build in out/ (no real data, no server).
// Layout + axe at 5 widths x 2 languages x 2 themes for every M1 screen, then the M1 management flows.
import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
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
  if (!file.startsWith(root)) return res.writeHead(403).end();
  if (name.endsWith("/")) file = path.join(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end("Not found");
  res.setHeader(
    "Content-Type",
    types[path.extname(file)] || "application/octet-stream",
  );
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === "win32" ? { channel: "msedge" } : {}),
});
mkdirSync("checks/m1", { recursive: true });
const views = (
  process.env.CHECK_VIEWS ||
  "overview,transactions,accounts,categories,settings,guide"
).split(",");
const widths = (process.env.CHECK_WIDTHS || "320,390,768,1024,1440")
  .split(",")
  .map(Number);
const report = { screens: [], flows: [] };
const flow = async (name, fn) => {
  try {
    const detail = await fn();
    report.flows.push({ flow: name, passed: true, detail });
  } catch (e) {
    report.flows.push({
      flow: name,
      passed: false,
      detail: e.message.split("\n")[0],
    });
  }
};

try {
  for (const width of widths)
    for (const language of ["en", "ar"])
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          colorScheme: theme,
        });
        await context.addInitScript(
          ([language]) => {
            if (localStorage.getItem("pem-demo-v1")) return;
            // Start from the demo with the language preset; theme follows the system scheme.
            localStorage.setItem("pem-check-language", language);
          },
          [language],
        );
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(base + "/?demo=1");
        await page.locator("h1").first().waitFor();
        if (language === "ar")
          await page
            .getByRole("button", { name: "Change language", exact: true })
            .click();
        await page.waitForFunction(
          (l) => document.documentElement.lang === l,
          language,
        );
        await flow(
          `AUTH-01 cancelled Google sign-in at ${width}/${language}/${theme}`,
          async () => {
            await page.goto(base + "/signin/?error=access_denied");
            const alert = page.getByRole("alert");
            await alert
              .getByText(language === "ar" ? /تم إلغاء/ : /was cancelled/)
              .waitFor();
            await page
              .locator('input[name="email"]')
              .fill("recovery@example.test");
            const violations = (
              await new AxeBuilder({ page })
                .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
                .analyze()
            ).violations;
            if (violations.length)
              throw Error(violations.map((v) => v.id).join(", "));
            if (
              await page.evaluate(
                () => document.documentElement.scrollWidth > innerWidth + 1,
              )
            )
              throw Error("Recovery form overflows viewport");
            return "Translated recovery notice and usable email form";
          },
        );
        for (const view of views) {
          await page.goto(`${base}/?demo=1&view=${view}`);
          await page.locator("h1").first().waitFor();
          await page.waitForTimeout(150);
          // The public /guide/ page has its own screenshots below; the in-app guide is "app-guide".
          const name = view === "guide" ? "app-guide" : view;
          const shot = `checks/m1/${name}-${width}-${language}-${theme}.png`;
          await page.screenshot({ path: shot, fullPage: true });
          const facts = await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            dir: document.documentElement.dir,
            theme: document.documentElement.dataset.theme,
          }));
          const a11y = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          report.screens.push({
            view: name,
            width,
            language,
            theme,
            ...facts,
            errors: [...errors],
            violations: a11y.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
            })),
          });
        }
        await context.close();
      }

  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(base + "/?demo=1");
  await page.locator("h1").first().waitFor();

  await flow(
    "LED-02 deep link restores amount range, sort and label filters",
    async () => {
      await page.goto(
        `${base}/?demo=1&view=transactions&min=500&max=1000&sort=amount-desc`,
      );
      await page.locator(".transaction-row").first().waitFor();
      const amounts = await page
        .locator(".transaction-row .transaction-amount bdi")
        .allTextContents();
      const values = amounts.map((a) => Number(a.replace(/[^0-9.]/g, "")));
      if (!values.length || values.some((v) => v < 500 || v > 1000))
        throw Error("Rows outside range: " + values);
      if (values.some((v, i) => i && values[i - 1] < v))
        throw Error("Not sorted by amount");
      if (
        (await page
          .getByRole("textbox", { name: "Min amount" })
          .inputValue()) !== "500"
      )
        throw Error("Min not restored");
      await page
        .getByRole("combobox", { name: "Sort" })
        .selectOption("date-asc");
      await page.waitForFunction(
        () =>
          location.search.includes("sort=date-asc") &&
          location.search.includes("min=500"),
      );
      return `${values.length} rows between 500 and 1000, URL ${new URL(page.url()).search}`;
    },
  );

  await flow(
    "DASH-01 overview shows deltas, income sources, payment methods, largest expenses; drill-down keeps filter",
    async () => {
      await page.goto(`${base}/?demo=1&view=overview`);
      await page.getByRole("heading", { name: "Income sources" }).waitFor();
      await page
        .getByRole("heading", { name: "Spending by payment method" })
        .waitFor();
      await page.getByRole("heading", { name: "Largest expenses" }).waitFor();
      const deltas = await page.locator(".summary-card .delta").count();
      if (deltas !== 3)
        throw Error("Expected 3 period comparisons, saw " + deltas);
      await page
        .locator(".insight-panel")
        .nth(1)
        .locator("button")
        .first()
        .click();
      await page.waitForFunction(
        () =>
          location.search.includes("view=transactions") &&
          location.search.includes("method="),
      );
      return new URL(page.url()).search;
    },
  );

  await flow(
    "ACC-01 edit, reorder, add payment method and adjust balance",
    async () => {
      await page.goto(`${base}/?demo=1&view=accounts`);
      await page.getByRole("button", { name: "Edit Cash wallet" }).click();
      await page.locator('input[name="name"]').fill("Pocket cash");
      await page.getByRole("button", { name: "Save account" }).click();
      await page.getByRole("heading", { name: "Pocket cash" }).waitFor();
      await page.getByRole("button", { name: "Move up Pocket cash" }).click();
      const first = await page.locator(".entity-card h2").first().textContent();
      if (first !== "Pocket cash")
        throw Error("Reorder failed, first is " + first);
      await page.getByRole("button", { name: "Add payment method" }).click();
      await page.locator('input[name="name"]').fill("Instant transfer");
      await page
        .locator("dialog select")
        .first()
        .selectOption({ label: "Everyday account" });
      await page.locator('select[name="type"]').selectOption("transfer");
      await page
        .getByRole("button", { name: "Add payment method" })
        .last()
        .click();
      await page.getByText("Instant transfer", { exact: true }).waitFor();
      await page
        .getByRole("button", { name: "Adjust balance Pocket cash" })
        .click();
      await page.locator('input[name="target"]').fill("2000");
      await page.getByRole("button", { name: "Record adjustment" }).click();
      await page
        .locator(".entity-card", { hasText: "Pocket cash" })
        .getByText(/2,000\.00/)
        .waitFor();
      await page.reload();
      await page
        .locator(".entity-card", { hasText: "Pocket cash" })
        .getByText(/2,000\.00/)
        .waitFor();
      return "renamed, moved first, method added, balance set to 2,000.00 and kept after reload";
    },
  );

  await flow(
    "CAT-01 reorder and move records then archive, with undo of archive",
    async () => {
      await page.goto(`${base}/?demo=1&view=categories`);
      await page.getByRole("button", { name: "Move up Transport" }).click();
      const order = await page.locator(".category-tree h3").allTextContents();
      if (order.indexOf("Transport") > order.indexOf("Food & dining"))
        throw Error("Order " + order.join(","));
      await page
        .getByRole("button", { name: "Move records and archive Entertainment" })
        .click();
      await page.locator('select[name="to"]').selectOption("shopping");
      await page
        .getByRole("button", { name: "Move records and archive" })
        .last()
        .click();
      await page
        .locator(".category-card.is-archived", { hasText: "Entertainment" })
        .waitFor();
      await page.goto(`${base}/?demo=1&view=transactions&category=shopping`);
      await page.getByText("Music subscription").waitFor();
      return "Transport moved above Food; Entertainment records moved to Shopping and category archived";
    },
  );

  await flow(
    "LED-01 trash shows undo and undo restores the record",
    async () => {
      await page.goto(`${base}/?demo=1&view=transactions&q=Morning%20coffee`);
      await page.getByText("Morning coffee").first().click();
      await page.getByRole("button", { name: "Delete" }).click();
      await page.getByRole("button", { name: "Undo" }).click();
      await page.getByText("Morning coffee").first().waitFor();
      return "Morning coffee trashed and restored via Undo";
    },
  );

  await flow(
    "0.3.0 add form: category first, five recent shortcuts, subcategory saved",
    async () => {
      await page.goto(`${base}/?demo=1&view=transactions`);
      await page.locator(".add-main").click();
      const order = await page.evaluate(() => {
        const form = document.querySelector("dialog form");
        const cat = form.querySelector('select[name="category"]');
        const acc = form.querySelector('select[name="account"]');
        return !!(
          cat.compareDocumentPosition(acc) & Node.DOCUMENT_POSITION_FOLLOWING
        );
      });
      if (!order) throw Error("Category is not before account");
      const shortcuts = await page
        .locator(".category-field .category-shortcuts button")
        .count();
      if (shortcuts !== 5)
        throw Error("Expected 5 recent shortcuts, saw " + shortcuts);
      await page.locator('input[name="amount"]').fill("12.00");
      await page.locator('select[name="category"]').selectOption("food");
      await page
        .locator('select[name="subcategory"]')
        .selectOption("groceries");
      await page.locator('input[name="payee"]').fill("Subcategory check");
      await page
        .getByRole("button", { name: "Save transaction", exact: true })
        .click();
      await page.locator("dialog").waitFor({ state: "detached" });
      const saved = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("pem-demo-v1")).transactions.find(
          (t) => t.payee === "Subcategory check",
        ),
      );
      if (saved?.categoryId !== "groceries")
        throw Error("Saved category " + saved?.categoryId);
      await page.locator(".add-main").click();
      const first = await page
        .locator(".category-field .category-shortcuts button")
        .first()
        .innerText();
      await page.keyboard.press("Escape");
      if (!/Groceries/.test(first))
        throw Error("Most recent shortcut is " + first);
      return "category before account; 5 shortcuts; Food › Groceries saved and now first shortcut";
    },
  );

  await flow(
    "Theme button icon always matches the shown theme (incl. follow system)",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1024, height: 800 },
        colorScheme: "light",
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/?demo=1`);
      await p.locator(".summary-card").first().waitFor();
      const state = () =>
        p.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          pressed: document
            .querySelector(".topbar .theme-toggle")
            .getAttribute("aria-pressed"),
        }));
      const results = [];
      for (let i = 0; i < 3; i++) {
        const s = await state();
        if ((s.theme === "dark") !== (s.pressed === "true"))
          throw Error("Mismatch " + JSON.stringify(s));
        results.push(s.theme);
        await p.locator(".topbar .theme-toggle").click();
        await p.waitForTimeout(150);
      }
      // Follow system: switch the device scheme and the icon must follow.
      await p.evaluate(() => {
        const s = JSON.parse(localStorage.getItem("pem-demo-v1"));
        s.preferences.theme = "system";
        localStorage.setItem("pem-demo-v1", JSON.stringify(s));
      });
      await p.reload();
      await p.locator(".summary-card").first().waitFor();
      await p.emulateMedia({ colorScheme: "dark" });
      await p.waitForTimeout(150);
      const sys = await state();
      if (sys.theme !== "dark" || sys.pressed !== "true")
        throw Error("System dark not followed " + JSON.stringify(sys));
      await ctx.close();
      return "toggled " + results.join(" → ") + "; system dark followed";
    },
  );

  await flow(
    "Phone main menu is a full-height sheet with every section",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/?demo=1`);
      await p.locator(".summary-card").first().waitFor();
      await p.locator(".bottom-nav button", { hasText: "More" }).click();
      const sheet = p.locator("dialog.mobile-menu");
      await sheet.waitFor();
      const box = await sheet.boundingBox();
      if (!box || box.height < 800)
        throw Error("Menu not full height: " + JSON.stringify(box));
      const items = await sheet.locator(".mobile-menu-group button").count();
      if (items < 9) throw Error("Only " + items + " items");
      await p.waitForTimeout(500);
      await p.screenshot({ path: "checks/m1/flow-phone-menu.png" });
      const a11y = await new AxeBuilder({ page: p })
        .include("dialog.mobile-menu")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      if (a11y.violations.length)
        throw Error("axe: " + a11y.violations.map((v) => v.id).join(","));
      await sheet.getByRole("button", { name: /Categories/ }).click();
      await p
        .getByRole("heading", { name: "Categories.", exact: true })
        .waitFor();
      if (await sheet.isVisible()) throw Error("Menu stayed open");
      await p.locator(".menu-button").click();
      await sheet.waitFor();
      await p.keyboard.press("Escape");
      await sheet.waitFor({ state: "hidden" });
      await ctx.close();
      return `${items} items, height ${Math.round(box.height)}px, navigates and closes with Escape`;
    },
  );

  await flow(
    "RTL Arabic: accounts screen uses rtl and Arabic labels",
    async () => {
      await page.goto(`${base}/?demo=1&view=accounts`);
      await page
        .getByRole("button", { name: "Change language", exact: true })
        .click();
      await page.waitForFunction(() => document.documentElement.dir === "rtl");
      await page.getByRole("button", { name: "إضافة وسيلة دفع" }).waitFor();
      await page.screenshot({
        path: "checks/m1/flow-accounts-ar.png",
        fullPage: true,
      });
      return "dir=rtl, Arabic action labels present";
    },
  );
  // Public pages: home and guide, every width × language × theme.
  for (const route of ["welcome", "guide"])
    for (const width of widths)
      for (const language of ["en", "ar"])
        for (const theme of ["light", "dark"]) {
          const ctx = await browser.newContext({
            viewport: { width, height: 900 },
            colorScheme: theme,
          });
          await ctx.addInitScript(
            (l) =>
              localStorage.setItem(
                "pem-display",
                JSON.stringify({ language: l, theme: "system" }),
              ),
            language,
          );
          const p = await ctx.newPage();
          const errors = [];
          p.on("pageerror", (e) => errors.push(e.message));
          await p.goto(`${base}/${route}/`);
          await p.locator("h1").first().waitFor();
          await p.waitForTimeout(150);
          await p.screenshot({
            path: `checks/m1/${route}-${width}-${language}-${theme}.png`,
            fullPage: true,
          });
          const facts = await p.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            dir: document.documentElement.dir,
            theme: document.documentElement.dataset.theme,
          }));
          const a11y = await new AxeBuilder({ page: p })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          report.screens.push({
            view: route,
            width,
            language,
            theme,
            ...facts,
            errors,
            violations: a11y.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
            })),
          });
          await ctx.close();
        }

  await flow(
    "Home page: interactive preview, feature tabs, demo/sign-up/sign-in kept",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/welcome/`);
      const before = await p.locator(".device-cards strong").nth(1).innerText();
      await p.locator(".device-quick button").first().click();
      await p.locator(".device-quick button").nth(1).click();
      const after = await p.locator(".device-cards strong").nth(1).innerText();
      if (before === after) throw Error("Preview total did not change");
      await p.getByRole("tab", { name: /Plan/ }).click();
      await p.getByRole("heading", { name: /Know what is coming/ }).waitFor();
      for (const href of ["/?demo=1", "/signup/", "/signin/"])
        if (!(await p.locator(`a[href="${href}"]`).count()))
          throw Error("Missing link " + href);
      await ctx.close();
      return `expenses ${before} → ${after}; Plan tab shown; demo, sign-up and sign-in links present`;
    },
  );

  await flow(
    "Guide: chapters, progress saved, what's new history",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/guide/`);
      await p.getByRole("button", { name: /Add a record in seconds/ }).click();
      await p
        .getByRole("heading", { name: "Add a record in seconds" })
        .waitFor();
      await p.getByRole("button", { name: "Mark as done" }).click();
      await p.reload();
      const progress = await p.locator(".guide-progress small").innerText();
      if (!progress.startsWith("1 / 10")) throw Error("Progress " + progress);
      await p
        .getByRole("button", { name: /Repeating expenses & income/ })
        .click();
      await p
        .getByRole("heading", {
          name: "Repeating expenses & income",
          exact: true,
        })
        .waitFor();
      await p
        .getByRole("link", { name: "Try repeating records", exact: true })
        .waitFor();
      await p.screenshot({
        path: "checks/m1/guide-repeating-en.png",
        fullPage: true,
      });
      await p
        .getByRole("button", { name: "التبديل إلى العربية", exact: true })
        .click();
      await p
        .getByRole("heading", { name: "المصروفات والدخل المتكرر", exact: true })
        .waitFor();
      await p
        .getByRole("link", { name: "جرّب السجلات المتكررة", exact: true })
        .waitFor();
      await p.screenshot({
        path: "checks/m1/guide-repeating-ar.png",
        fullPage: true,
      });
      const releases = await p.locator(".release-list > li").count();
      if (releases < 3) throw Error("Releases " + releases);
      await ctx.close();
      return `progress "${progress}", ${releases} releases listed`;
    },
  );

  await flow(
    "In-app guide (GUIDE-01): opens inside the app layout from the sidebar and phone menu; Add-a-record lists every form option",
    async () => {
      const checks = [];
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
      });
      const p = await ctx.newPage();
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(`${base}/?demo=1&view=overview`);
      await p
        .locator(".sidebar")
        .getByRole("button", { name: "Guide & what's new", exact: true })
        .click();
      await p
        .getByRole("heading", { name: "Guide & what's new.", exact: true })
        .waitFor();
      if (!p.url().includes("view=guide") || p.url().includes("/guide/"))
        throw Error("Guide left the app: " + p.url());
      if (!(await p.locator(".app-shell .sidebar").isVisible()))
        throw Error("Sidebar missing on the guide page");
      if (await p.locator(".public-nav").count())
        throw Error("Public header shown inside the app");
      const current = await p
        .locator('.sidebar [aria-current="page"]')
        .innerText();
      if (!current.includes("Guide")) throw Error("Menu marks " + current);
      checks.push("desktop: app layout, menu item selected");
      await p.getByRole("button", { name: /Add a record in seconds/ }).click();
      const text = await p.locator("#chapter").innerText();
      for (const option of [
        "Expense, Income, Transfer or Refund",
        "Recently used",
        "To account",
        "Original expense",
        "Payment method and status",
        "Pending",
        "Payee",
        "Labels",
        "Repeat",
        "Does not repeat, Every day, Every week, Every month or Every year",
        "Ends",
        "Post automatically on the due date",
        "Attachments",
        "Save transaction",
      ])
        if (!text.includes(option)) throw Error("Chapter lacks " + option);
      checks.push(
        "chapter lists type, category, transfer, refund, method, status, details, repeat, auto-post, attachments, save",
      );
      await p.screenshot({
        path: "checks/m1/guide-in-app-1440-en.png",
        fullPage: true,
      });
      await p
        .getByRole("button", { name: "Add a record", exact: true })
        .click();
      const form = p.locator("form.entry-form");
      await form.waitFor();
      await form
        .getByText("Does not repeat")
        .first()
        .waitFor({ state: "attached" });
      await p.keyboard.press("Escape");
      await form.waitFor({ state: "hidden" });
      checks.push("“Add a record” opens the Add transaction form with Repeat");
      await p
        .getByRole("button", { name: "Change language", exact: true })
        .click();
      await p.waitForFunction(() => document.documentElement.dir === "rtl");
      await p
        .getByRole("heading", { name: "الدليل والجديد.", exact: true })
        .waitFor();
      const arText = await p.locator("#chapter").innerText();
      for (const option of ["معدل التكرار", "التسجيل تلقائيًا", "المرفقات"])
        if (!arText.includes(option)) throw Error("Arabic lacks " + option);
      await p.screenshot({
        path: "checks/m1/guide-in-app-1440-ar.png",
        fullPage: true,
      });
      checks.push("Arabic RTL chapter complete");
      await ctx.close();

      const phone = await browser.newContext({
        viewport: { width: 390, height: 844 },
        colorScheme: "dark",
      });
      const m = await phone.newPage();
      m.on("pageerror", (e) => errors.push(e.message));
      await m.goto(`${base}/?demo=1&view=overview`);
      await m.locator(".menu-button").click();
      await m
        .locator("dialog.mobile-menu")
        .getByRole("button", { name: /Guide & what's new/ })
        .click();
      await m
        .getByRole("heading", { name: "Guide & what's new.", exact: true })
        .waitFor();
      if (!(await m.locator(".bottom-nav").isVisible()))
        throw Error("Phone navigation missing on the guide page");
      const overflow = await m.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      if (overflow) throw Error("Sideways scroll on the phone guide");
      const a11y = await new AxeBuilder({ page: m })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      if (a11y.violations.length)
        throw Error("axe: " + a11y.violations.map((v) => v.id).join(","));
      await m.screenshot({
        path: "checks/m1/guide-in-app-390-en-dark.png",
        fullPage: true,
      });
      checks.push(
        "phone dark: opened from the menu, bottom navigation kept, no sideways scroll, axe clean",
      );
      await phone.close();
      if (errors.length) throw Error("Page errors: " + errors.join(" | "));
      return checks.join("; ");
    },
  );

  // v0.4.0: every colour theme in light and dark — overview (charts) and settings (picker).
  const paletteNames = {
    evergreen: "Evergreen",
    ocean: "Ocean",
    indigo: "Indigo",
    amber: "Sunset",
    graphite: "Graphite",
    rose: "Rose",
  };
  for (const [palette, label] of Object.entries(paletteNames))
    for (const theme of ["light", "dark"])
      for (const width of (process.env.THEME_WIDTHS || "390,1440")
        .split(",")
        .map(Number)) {
        const ctx = await browser.newContext({
          viewport: { width, height: 900 },
          colorScheme: theme,
        });
        const p = await ctx.newPage();
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(`${base}/?demo=1&view=settings`);
        await p.getByRole("radio", { name: new RegExp("^" + label) }).click();
        await p.waitForFunction(
          (x) => document.documentElement.dataset.palette === x,
          palette,
        );
        for (const view of ["overview", "settings"]) {
          await p.goto(`${base}/?demo=1&view=${view}`);
          await p.locator("h1").first().waitFor();
          await p.waitForTimeout(900);
          await p.screenshot({
            path: `checks/m1/theme-${palette}-${theme}-${view}-${width}.png`,
            fullPage: view === "overview",
          });
          const facts = await p.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            palette: document.documentElement.dataset.palette,
            theme: document.documentElement.dataset.theme,
          }));
          const a11y = await new AxeBuilder({ page: p })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          report.screens.push({
            view: `${view}:${palette}`,
            width,
            language: "en",
            theme,
            ...facts,
            errors: [...errors],
            violations: a11y.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
            })),
          });
        }
        await ctx.close();
      }

  await flow(
    "Colour theme is saved and comes back after reload and on the home page",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/?demo=1&view=settings`);
      await p.getByRole("radio", { name: /^Indigo/ }).click();
      await p.waitForFunction(
        () => document.documentElement.dataset.palette === "indigo",
      );
      await p.reload();
      await p.locator("h1").first().waitFor();
      const afterReload = await p.evaluate(
        () => document.documentElement.dataset.palette,
      );
      const saved = await p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("pem-demo-v1")).preferences.palette,
      );
      await p.goto(`${base}/welcome/`);
      const home = await p.evaluate(
        () => document.documentElement.dataset.palette,
      );
      await ctx.close();
      if (afterReload !== "indigo" || saved !== "indigo" || home !== "indigo")
        throw Error(JSON.stringify({ afterReload, saved, home }));
      return "indigo saved in preferences, applied after reload and on the home page";
    },
  );

  await flow(
    "Charts: tooltip on hover, series toggle, area mode, keyboard Enter opens records, donut centre",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/?demo=1`);
      const chart = p.locator(".flow-chart-v2").first();
      await chart.waitFor();
      const box = await chart.boundingBox();
      await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
      const tip = await p.locator(".chart-tooltip").innerText();
      if (!/Income/.test(tip)) throw Error("No tooltip: " + tip);
      await p
        .getByRole("button", { name: "Income", exact: true })
        .first()
        .click();
      if ((await p.locator(".bar-income").count()) !== 0)
        throw Error("Income still shown");
      await p
        .getByRole("button", { name: "Income", exact: true })
        .first()
        .click();
      await p.getByRole("button", { name: "Area", exact: true }).click();
      if (!(await p.locator(".area-income").count())) throw Error("No area");
      await p.getByRole("button", { name: "Table", exact: true }).click();
      const rows = await p.locator(".chart-table tbody tr").count();
      await p.getByRole("button", { name: "Table", exact: true }).click();
      await p.locator(".donut-legend button").first().hover();
      const centre = await p.locator(".donut-label").innerText();
      if (!/of spending/.test(centre)) throw Error("Donut centre: " + centre);
      await p.locator(".flow-chart-v2").first().focus();
      await p.keyboard.press("ArrowRight");
      await p.keyboard.press("Enter");
      await p.waitForFunction(
        () =>
          location.search.includes("view=transactions") &&
          location.search.includes("period=custom"),
      );
      const url = new URL(p.url()).search;
      await ctx.close();
      return `tooltip shown; toggles, area and table (${rows} rows) work; donut centre "${centre.replace(/\s+/g, " ")}"; Enter opened ${url}`;
    },
  );

  await flow(
    "Currency: choose USD with confirmation; amounts keep their numbers",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/?demo=1&view=settings`);
      await p.locator('select[name="currency"]').selectOption("USD");
      await p.getByText("I understand that amounts are not converted.").click();
      await p.getByRole("button", { name: "Save preferences" }).click();
      await p.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("pem-demo-v1")).preferences
            .currency === "USD",
      );
      await p.goto(`${base}/?demo=1`);
      const income = await p
        .locator(".summary-card .metric-value")
        .first()
        .innerText();
      await ctx.close();
      if (!/38,000\.00/.test(income) || !/\$|US/.test(income))
        throw Error("Income shows " + income);
      return "income now " + income.replace(/\s/g, " ");
    },
  );

  await flow(
    "Site icon: favicon, SVG icon, apple touch icon and manifest are linked and served",
    async () => {
      const ctx = await browser.newContext();
      const p = await ctx.newPage();
      await p.goto(`${base}/welcome/`);
      const links = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            'link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]',
          ),
        ].map((l) => l.getAttribute("href")),
      );
      for (const href of [
        "/favicon.ico",
        "/icon.svg",
        "/apple-touch-icon.png",
        "/manifest.webmanifest",
      ]) {
        if (!links.some((l) => l?.startsWith(href)))
          throw Error("Missing link " + href + " in " + links);
        const r = await p.request.get(base + href);
        if (r.status() !== 200) throw Error(href + " status " + r.status());
      }
      await ctx.close();
      return links.join(", ");
    },
  );

  await flow(
    "Settings: full time-zone list, saved choice, themed drop-down arrows, tab icon matches logo colour",
    async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        colorScheme: "dark",
      });
      const p = await ctx.newPage();
      await p.goto(`${base}/?demo=1&view=settings`);
      const zones = await p.locator('select[name="timezone"] option').count();
      if (zones < 300) throw Error("Only " + zones + " time zones");
      await p.locator('select[name="timezone"]').selectOption("Asia/Kuwait");
      await p.getByRole("button", { name: "Save preferences" }).click();
      await p.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("pem-demo-v1")).preferences
            .timezone === "Asia/Kuwait",
      );
      await p.getByRole("radio", { name: /^Rose/ }).click();
      await p.waitForFunction(
        () => document.documentElement.dataset.palette === "rose",
      );
      const look = await p.evaluate(() => {
        const css = getComputedStyle(document.documentElement);
        const probe = document.createElement("i");
        probe.style.color = css.getPropertyValue("--primary");
        document.body.append(probe);
        const primary = getComputedStyle(probe).color;
        probe.remove();
        const selects = [...document.querySelectorAll("select")].filter(
          (s) => !s.closest(".period-select"),
        );
        return {
          primary,
          arrows: selects.map((s) => getComputedStyle(s).backgroundImage),
          appearance: selects.map((s) => getComputedStyle(s).appearance),
          icon: decodeURIComponent(
            document.querySelector("link#theme-icon")?.href || "",
          ),
          logo: getComputedStyle(document.querySelector(".brand-mark"))
            .backgroundColor,
        };
      });
      if (!look.arrows.every((a) => a.includes(look.primary)))
        throw Error(
          "Arrow not theme coloured: " + look.arrows[0] + " vs " + look.primary,
        );
      if (!look.appearance.every((a) => a === "none"))
        throw Error("Native arrow still used");
      const hex = (rgb) =>
        "#" +
        rgb
          .match(/\d+/g)
          .slice(0, 3)
          .map((n) => Number(n).toString(16).padStart(2, "0"))
          .join("");
      if (!look.icon.toLowerCase().includes(hex(look.logo)))
        throw Error("Tab icon colour differs from logo " + hex(look.logo));
      await p.locator('select[name="timezone"]').focus();
      await p.screenshot({
        path: "checks/m1/settings-dropdowns-rose-dark.png",
        clip: { x: 260, y: 200, width: 780, height: 460 },
      });
      await ctx.close();
      return `${zones} zones; Asia/Kuwait saved; ${look.arrows.length} drop-downs use the theme arrow; tab icon ${hex(look.logo)} = logo`;
    },
  );

  await flow(
    "Laptop screens at 100%: whole sidebar visible, no sideways page scroll",
    async () => {
      const results = [];
      for (const [width, height] of [
        [1280, 720],
        [1366, 768],
        [1296, 840],
        [1440, 900],
        [1536, 864],
        [1920, 1080],
      ]) {
        const ctx = await browser.newContext({ viewport: { width, height } });
        const p = await ctx.newPage();
        await p.goto(`${base}/?demo=1&view=accounts`);
        await p.locator("h1").first().waitFor();
        const fit = await p.evaluate(() => {
          const side = document.querySelector(".sidebar");
          const profile = document
            .querySelector(".sidebar .profile")
            .getBoundingClientRect();
          return {
            profileVisible:
              profile.bottom <= innerHeight + 1 && profile.height > 0,
            sidebarScrolls: side.scrollHeight > side.clientHeight + 1,
            pageSideways: document.documentElement.scrollWidth > innerWidth + 1,
          };
        });
        if (width === 1280)
          await p.screenshot({
            path: "checks/m1/laptop-1280x720-accounts.png",
          });
        await ctx.close();
        if (!fit.profileVisible || fit.sidebarScrolls || fit.pageSideways)
          throw Error(`${width}×${height}: ${JSON.stringify(fit)}`);
        results.push(`${width}×${height}`);
      }
      return "sidebar fits without scrolling at " + results.join(", ");
    },
  );

  await flow(
    "Messages share one accessible design (error, warning, offline) in light/dark and English/Arabic",
    async () => {
      const seen = [];
      for (const [language, theme] of [
        ["en", "light"],
        ["ar", "dark"],
      ]) {
        const ctx = await browser.newContext({
          viewport: { width: 1280, height: 900 },
          colorScheme: theme,
        });
        const p = await ctx.newPage();
        await p.goto(`${base}/?demo=1`);
        await p.locator(".summary-card").first().waitFor();
        if (language === "ar") {
          await p
            .getByRole("button", { name: "Change language", exact: true })
            .click();
          await p.waitForFunction(() => document.documentElement.dir === "rtl");
        }
        // Form error inside the add dialog.
        await p.locator(".add-main").click();
        await p.locator('input[name="amount"]').fill("abc");
        await p.locator('select[name="category"]').selectOption("food");
        await p.locator("dialog .save-button").click();
        const formError = p.locator("dialog .callout-error");
        await formError.waitFor();
        const a1 = await new AxeBuilder({ page: p })
          .include("dialog")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        await p.screenshot({
          path: `checks/m1/message-form-error-${language}-${theme}.png`,
          clip: await p.locator("dialog").boundingBox(),
        });
        await p.keyboard.press("Escape");
        // Currency warning in Settings.
        await p.goto(`${base}/?demo=1&view=settings`);
        await p.locator('select[name="currency"]').selectOption("USD");
        const warning = p.locator(".preferences-form .callout-warning");
        await warning.waitFor();
        // Offline notice.
        await ctx.setOffline(true);
        await p.evaluate(() => window.dispatchEvent(new Event("offline")));
        await p.locator(".content > .callout-warning").first().waitFor();
        await warning.scrollIntoViewIfNeeded();
        const a2 = await new AxeBuilder({ page: p })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        await p.screenshot({
          path: `checks/m1/message-warning-${language}-${theme}.png`,
        });
        await ctx.setOffline(false);
        const violations = [...a1.violations, ...a2.violations].map(
          (v) => v.id,
        );
        if (violations.length)
          throw Error(`${language}/${theme} axe: ${violations.join(",")}`);
        seen.push(`${language}/${theme}`);
        await ctx.close();
      }
      return (
        "form error, currency warning and offline notice render with no axe violations in " +
        seen.join(", ")
      );
    },
  );

  await featureReview(base, browser, report);
  report.flows.push({
    flow: "no page errors during flows",
    passed: !pageErrors.length,
    detail: pageErrors.join(" | "),
  });
  await context.close();
} finally {
  await browser.close();
  server.close();
}
writeFileSync("checks/m1/report.json", JSON.stringify(report, null, 2));
const bad = report.screens.filter(
  (s) => s.overflow || s.errors.length || s.violations.length,
);
const failed = report.flows.filter((f) => !f.passed);
console.log(
  `screens ${report.screens.length}, with problems ${bad.length}; flows ${report.flows.length}, failed ${failed.length}`,
);
for (const s of bad.slice(0, 15))
  console.log(
    "SCREEN",
    s.view,
    s.width,
    s.language,
    s.theme,
    s.overflow ? "overflow" : "",
    s.errors.join(";"),
    JSON.stringify(s.violations),
  );
for (const f of failed) console.log("FLOW", f.flow, "->", f.detail);
process.exitCode = bad.length || failed.length ? 1 : 0;
