// Finite test helpers shared by the demo and authenticated server browser suites.
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync } from "node:fs";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5N0AAAAASUVORK5CYII=",
  "base64",
);
const palettes = ["evergreen", "ocean", "indigo", "amber", "graphite", "rose"];
function receiptPdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>",
  ];
  let file = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(file));
    file += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(file);
  file += `xref\n0 4\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, "0") + " 00000 n ").join("\n")}\ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(file);
}
const text = {
  en: {
    add: "Add transaction",
    save: "Save transaction",
    create: "New repeating record",
    createSave: "Create repeating record",
    editSave: "Save changes",
    edit: "Edit",
    pause: "Pause",
    resume: "Resume",
    del: "Delete repeating record",
    confirm: "Delete repeating record",
    preview: "Preview",
    download: "Download",
  },
  ar: {
    add: "إضافة معاملة",
    save: "حفظ المعاملة",
    create: "سجل متكرر جديد",
    createSave: "إنشاء سجل متكرر",
    editSave: "حفظ التغييرات",
    edit: "تعديل",
    pause: "إيقاف مؤقت",
    resume: "استئناف",
    del: "حذف السجل المتكرر",
    confirm: "حذف السجل المتكرر",
    preview: "معاينة",
    download: "تنزيل",
  },
};
const stateOf = (page, server) =>
  page.evaluate(
    async (server) =>
      server
        ? (await (await fetch("/api/workspace/")).json()).state
        : JSON.parse(localStorage.getItem("pem-demo-v1")),
    server,
  );
const dialog = (page) => page.locator("dialog[open]").last();
async function fit(page, label, axe = false) {
  const facts = await page.evaluate(() => {
    const d = [...document.querySelectorAll("dialog[open]")].at(-1);
    const target = d || document.documentElement;
    const box = target.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      dialogOverflow: !!d && d.scrollWidth > d.clientWidth + 1,
      outside:
        !!d &&
        (box.left < -1 ||
          box.right > innerWidth + 1 ||
          box.top < -1 ||
          box.bottom > innerHeight + 1),
    };
  });
  assert.ok(
    !facts.overflow && !facts.dialogOverflow && !facts.outside,
    label + " " + JSON.stringify(facts),
  );
  if (axe) {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
      [],
      label,
    );
  }
}

async function starterRepeatsFlow(page, language) {
  const tr = text[language];
  const before = await stateOf(page, false);
  assert.deepEqual(
    before.rules.map((r) => r.id),
    ["rent", "internet", "salary-rule"],
  );
  await page
    .getByRole("button", { name: tr.edit + " Monthly rent", exact: true })
    .click();
  const form = dialog(page);
  const expense = form.locator(".entry-tabs button").nth(0);
  const income = form.locator(".entry-tabs button").nth(1);
  assert.equal(await expense.isEnabled(), true);
  assert.equal(await income.isEnabled(), true);
  assert.equal(
    await income.evaluate((b) => getComputedStyle(b).cursor),
    "pointer",
  );
  const aligned = await form.evaluate((f) => {
    const start = f
      .querySelector('input[name="start"]')
      .getBoundingClientRect();
    const end = f.querySelector('input[name="end"]').getBoundingClientRect();
    return Math.abs(start.x - end.x) < 2 || Math.abs(start.y - end.y) < 2;
  });
  assert.ok(aligned, "Starts and Ends inputs align when side by side");
  await income.click();
  await form.locator('select[name="category"]').selectOption("other");
  await form.locator('input[name="name"]').fill("Edited sample rent");
  await form.locator('input[name="amount"]').fill("6600");
  await form.getByRole("button", { name: tr.editSave, exact: true }).click();
  await form.waitFor({ state: "detached" });
  await page.reload();
  await page.locator(".rule-card").nth(2).waitFor();
  let saved = await stateOf(page, false);
  assert.equal(saved.rules.length, 3);
  assert.equal(saved.rules.find((r) => r.id === "rent").amount, 660000);
  assert.equal(saved.rules.find((r) => r.id === "rent").type, "income");
  assert.deepEqual(saved.transactions, before.transactions);
  await page.getByRole("button", { name: tr.create, exact: true }).click();
  await dialog(page).locator('input[name="name"]').fill("Added sample expense");
  await dialog(page).locator('input[name="amount"]').fill("40");
  await dialog(page).locator('select[name="category"]').selectOption("food");
  await dialog(page)
    .getByRole("button", { name: tr.createSave, exact: true })
    .click();
  await dialog(page).waitFor({ state: "detached" });
  await page.reload();
  await page.locator(".rule-card").nth(3).waitFor();
  saved = await stateOf(page, false);
  assert.equal(saved.rules.length, 4);
  assert.deepEqual(saved.transactions, before.transactions);
}

export async function featureFlow(
  page,
  base,
  { server = false, language = "en", suffix = "demo" } = {},
) {
  const tr = text[language],
    name = `Synthetic receipt ${suffix}`;
  const goto = (view) =>
    page.goto(`${base}/?${server ? "" : "demo=1&"}view=${view}&month=2026-12`);
  await goto("transactions");
  await page.locator("h1").waitFor();
  await page
    .getByRole("button", { name: tr.add, exact: true })
    .filter({ visible: true })
    .first()
    .click();
  const form = dialog(page);
  assert.equal(
    await form.locator('select[name="repeat"]').inputValue(),
    "none",
  );
  await form
    .locator('input[name="amount"]')
    .fill(language === "ar" ? "١٢٫٣٤" : "12.34");
  await form.locator('select[name="category"]').selectOption("food");
  await form.locator('input[name="date"]').fill("2026-12-10");
  await form.locator('input[name="payee"]').fill(name);
  await form.locator('select[name="repeat"]').selectOption("month");
  assert.equal(
    await form.locator('input[name="repeatAuto"]').isChecked(),
    false,
  );
  await form.locator('input[type="file"]').setInputFiles([
    { name: "receipt.png", mimeType: "image/png", buffer: png },
    { name: "receipt.pdf", mimeType: "application/pdf", buffer: receiptPdf() },
  ]);
  await form.locator(".attachment-chips li").nth(1).waitFor();
  await form.getByRole("button", { name: tr.save, exact: true }).click();
  await form.waitFor({ state: "detached" });
  await goto("transactions");
  try {
    await page
      .locator(".transaction-row", { hasText: name })
      .first()
      .waitFor({ timeout: 8000 });
  } catch (e) {
    await page.screenshot({
      path: `checks/features/receipt-reload-${suffix}.png`,
      fullPage: true,
    });
    throw Error(
      `Receipt missing from ledger ${page.url()}: ${(await page.locator("main").innerText()).slice(-1800)}`,
    );
  }
  let s = await stateOf(page, server),
    tx = s.transactions.find((t) => t.payee === name);
  assert.equal(tx.amount, 1234);
  assert.ok(tx.ruleId && tx.attachments.length === 2);
  const amount = tx.amount,
    id = tx.id,
    ruleId = tx.ruleId;
  await page.locator(".transaction-row", { hasText: name }).first().click();
  await dialog(page)
    .getByRole("button", { name: tr.preview + " receipt.png", exact: true })
    .click();
  await page.locator(".attachment-viewer img").waitFor();
  assert.ok(
    await page
      .locator(".attachment-viewer img")
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  );
  await fit(page, suffix + " image viewer", true);
  await page.screenshot({ path: `checks/features/image-${suffix}.png` });
  const waitDownload = page.waitForEvent("download");
  await page
    .locator(".attachment-viewer")
    .getByRole("button", { name: tr.download, exact: true })
    .click();
  const download = await waitDownload;
  assert.equal(download.suggestedFilename(), "receipt.png");
  assert.equal(await download.failure(), null);
  await page.keyboard.press(language === "ar" ? "ArrowLeft" : "ArrowRight");
  await page.locator(".attachment-viewer iframe").waitFor();
  await fit(page, suffix + " PDF viewer", true);
  await page.screenshot({ path: `checks/features/pdf-${suffix}.png` });
  const pdfDownload = page.waitForEvent("download");
  await page
    .locator(".attachment-viewer")
    .getByRole("button", { name: tr.download, exact: true })
    .click();
  assert.equal((await pdfDownload).suggestedFilename(), "receipt.pdf");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await goto("plan");
  const rule = page.locator(".rule-card", { hasText: name });
  await rule
    .getByRole("button", { name: tr.edit + " " + name, exact: true })
    .click();
  await dialog(page).locator('input[name="amount"]').fill("25");
  await dialog(page)
    .getByRole("button", { name: tr.editSave, exact: true })
    .click();
  await dialog(page).waitFor({ state: "detached" });
  s = await stateOf(page, server);
  assert.equal(s.rules.find((r) => r.id === ruleId).amount, 2500);
  assert.equal(s.transactions.find((t) => t.id === id).amount, amount);
  await rule
    .getByRole("button", { name: tr.pause + " " + name, exact: true })
    .click();
  await rule
    .getByRole("button", { name: tr.resume + " " + name, exact: true })
    .waitFor();
  await rule
    .getByRole("button", { name: tr.resume + " " + name, exact: true })
    .click();
  await rule
    .getByRole("button", { name: tr.pause + " " + name, exact: true })
    .waitFor();
  await rule
    .getByRole("button", { name: tr.del + " " + name, exact: true })
    .click();
  await dialog(page)
    .getByRole("button", { name: tr.confirm, exact: true })
    .click();
  await rule.waitFor({ state: "detached" });
  s = await stateOf(page, server);
  assert.ok(
    s.transactions.some(
      (t) => t.id === id && t.amount === amount && t.attachments.length,
    ),
  );
  assert.ok(!s.rules.some((r) => r.id === ruleId));
  // Create from the manager too, then verify an invalid amount leaves its form usable.
  await page
    .getByRole("button", { name: tr.create, exact: true })
    .first()
    .click();
  await dialog(page)
    .locator('input[name="name"]')
    .fill("Synthetic manager rule");
  await dialog(page).locator('input[name="amount"]').fill("0");
  await dialog(page).locator('select[name="category"]').selectOption("food");
  await dialog(page)
    .getByRole("button", { name: tr.createSave, exact: true })
    .click();
  await dialog(page).locator('[role="alert"]').waitFor();
  await dialog(page).locator('input[name="amount"]').fill("30");
  await dialog(page)
    .getByRole("button", { name: tr.createSave, exact: true })
    .click();
  await dialog(page).waitFor({ state: "detached" });
  await page
    .locator(".rule-card", { hasText: "Synthetic manager rule" })
    .waitFor();
  return "Repeat defaults off; photo upload/preview/download and reload; edit, pause, resume, delete preserve purchase; manager create and validation passed";
}

export async function featureReview(base, browser, report) {
  mkdirSync("checks/features", { recursive: true });
  for (const width of (
    process.env.CHECK_FEATURE_WIDTHS || "320,390,768,1024,1440"
  )
    .split(",")
    .map(Number))
    for (const language of ["en", "ar"])
      for (const theme of ["light", "dark"])
        for (const palette of (
          process.env.CHECK_FEATURE_PALETTES || palettes.join(",")
        ).split(",")) {
          const ctx = await browser.newContext({
            viewport: { width, height: 900 },
            colorScheme: theme,
          });
          const page = await ctx.newPage(),
            errors = [];
          page.on("pageerror", (e) => errors.push(e.message));
          const name = `${width}-${language}-${theme}-${palette}`;
          try {
            await page.goto(`${base}/?demo=1&view=plan`);
            await page.locator(".rule-list").waitFor();
            // Opening the demo saves its starter records before any mutation.
            await page
              .getByRole("button", { name: "Change language", exact: true })
              .click();
            await page.waitForFunction(() =>
              localStorage.getItem("pem-demo-v1"),
            );
            const s = await stateOf(page, false);
            s.preferences = { ...s.preferences, language, theme, palette };
            await page.evaluate((s) => {
              localStorage.setItem("pem-demo-v1", JSON.stringify(s));
              localStorage.setItem(
                "pem-display",
                JSON.stringify(s.preferences),
              );
            }, s);
            await page.reload();
            await page.locator(".rule-list").waitFor();
            const axe = width === 390;
            await fit(page, name + " plan", axe);
            if (palette === "evergreen")
              await page.screenshot({
                path: `checks/features/plan-${name}.png`,
                fullPage: true,
              });
            await page
              .getByRole("button", { name: text[language].create, exact: true })
              .first()
              .click();
            await fit(page, name + " schedule", axe);
            if (palette === "evergreen")
              await page.screenshot({
                path: `checks/features/rule-${name}.png`,
              });
            // Clearing dates must not crash a live preview.
            await dialog(page).locator('input[name="start"]').fill("");
            await page.keyboard.press("Escape");
            await page
              .getByRole("button", { name: text[language].add, exact: true })
              .filter({ visible: true })
              .first()
              .click();
            await dialog(page)
              .locator('select[name="repeat"]')
              .selectOption("month");
            await fit(page, name + " expense", axe);
            if (palette === "evergreen")
              await page.screenshot({
                path: `checks/features/expense-${name}.png`,
              });
            await page.keyboard.press("Escape");
            // Seed one synthetic receipt for the report and viewer layout matrix.
            await page.evaluate(
              async ({ data, size }) => {
                const s = JSON.parse(localStorage.getItem("pem-demo-v1"));
                s.transactions.find(
                  (t) => t.type === "expense" && t.date.startsWith("2026-12"),
                ).attachments = [
                  {
                    id: "matrix-image",
                    name: "receipt.png",
                    type: "image/png",
                    size,
                  },
                ];
                const db = await new Promise((resolve, reject) => {
                  const r = indexedDB.open("pem-demo-files", 1);
                  r.onupgradeneeded = () => r.result.createObjectStore("files");
                  r.onsuccess = () => resolve(r.result);
                  r.onerror = () => reject(r.error);
                });
                await new Promise((resolve, reject) => {
                  const tx = db.transaction("files", "readwrite");
                  const bytes = Uint8Array.from(atob(data), (c) =>
                    c.charCodeAt(0),
                  );
                  tx.objectStore("files").put(
                    new Blob([bytes], { type: "image/png" }),
                    "matrix-image",
                  );
                  tx.oncomplete = resolve;
                  tx.onabort = () => reject(tx.error);
                });
                db.close();
                localStorage.setItem("pem-demo-v1", JSON.stringify(s));
              },
              { data: png.toString("base64"), size: png.length },
            );
            await page.goto(`${base}/?demo=1&view=reports&month=2026-12`);
            await page.locator(".receipts-panel").waitFor();
            await fit(page, name + " reports", axe);
            if (palette === "evergreen")
              await page.screenshot({
                path: `checks/features/reports-${name}.png`,
                fullPage: true,
              });
            await page
              .locator(".receipts-panel .attachment-open")
              .first()
              .click();
            await page.locator(".attachment-viewer img").waitFor();
            await fit(page, name + " viewer", axe);
            if (palette === "evergreen")
              await page.screenshot({
                path: `checks/features/viewer-${name}.png`,
              });
            await page.keyboard.press("Escape");
            if ([390, 1440].includes(width) && palette === "evergreen") {
              await page.goto(`${base}/?demo=1&view=plan`);
              await page.locator(".rule-card").nth(2).waitFor();
              await starterRepeatsFlow(page, language);
              const detail = await featureFlow(page, base, {
                language,
                suffix: name,
              });
              report.flows.push({
                flow: "REC/LED " + name,
                passed: true,
                detail,
              });
            }
            assert.deepEqual(errors, []);
            report.screens.push({
              view: "recurring-attachments",
              width,
              language,
              theme,
              palette,
              overflow: false,
              errors: [],
              violations: [],
              axe,
            });
          } catch (e) {
            console.log("FEATURE", name, e.message.split("\n")[0]);
            await page.screenshot({
              path: `checks/features/FAILED-${name}.png`,
            });
            report.flows.push({
              flow: "REC/LED " + name,
              passed: false,
              detail: e.message,
            });
          } finally {
            await ctx.close();
          }
        }
}
