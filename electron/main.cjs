// Desktop preview shell for the synthetic demo (verification harness, FND-03).
// It serves the static demo build in out/ on 127.0.0.1 and opens it in a window.
//   --screenshot <file.png>  open without taking focus, let it draw, save the window as PNG, quit.
//   --self-test <file.json>  drive the demo like a person (navigate, add an expense, read the
//                            dashboard), save the results, quit.
// Real accounts never use this shell: they run the Next.js server (`npm start`) with SQLite.
const { app, BrowserWindow } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const argv = process.argv;
const option = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? path.resolve(argv[i + 1]) : null;
};
const shot = option("--screenshot");
const selfTest = option("--self-test");
const unattended = !!(shot || selfTest);
const root = path.join(__dirname, "..", "out");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".txt": "text/plain",
};

function serve() {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    let file = path.resolve(root, "." + name);
    if (file !== root && !file.startsWith(root + path.sep))
      return res.writeHead(403).end();
    if (!path.extname(file)) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) return res.writeHead(404).end("Not found");
    res.setHeader(
      "Content-Type",
      types[path.extname(file)] || "application/octet-stream",
    );
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve(server)),
  );
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(win, script, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await win.webContents.executeJavaScript(script)) return true;
    await wait(100);
  }
  return false;
}

async function runSelfTest(win, base) {
  const js = (code) => win.webContents.executeJavaScript(code);
  const steps = [];
  // move: go from the overview to the ledger.
  await js(
    `document.querySelector('.nav-item[aria-label="Transactions"]').click()`,
  );
  const moved = await until(
    win,
    `[...document.querySelectorAll('h1')].some(h => h.textContent.startsWith('Transactions'))`,
  );
  steps.push({
    step: "move",
    passed: moved,
    detail: moved
      ? "Navigated from the overview to the transaction ledger."
      : "The ledger did not open.",
  });
  // act: record an expense through the real form, then reload and read the saved, balanced record.
  await js(`document.querySelector('.add-main').click()`);
  await until(win, `!!document.querySelector('dialog input[name="amount"]')`);
  await js(`(() => {
    const set = (el, value) => {
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    set(document.querySelector('dialog input[name="amount"]'), '25.50');
    set(document.querySelector('dialog select[name="category"]'), 'food');
    set(document.querySelector('dialog input[name="payee"]'), 'Synthetic self-test purchase');
  })()`);
  await wait(200);
  await js(`document.querySelector('dialog .save-button').click()`);
  await until(win, `!document.querySelector('dialog')`);
  await win.loadURL(base + "/?demo=1");
  await until(win, `!!document.querySelector('.summary-card')`);
  const record = await js(`(() => {
    const s = JSON.parse(localStorage.getItem('pem-demo-v1') || 'null');
    const t = s && s.transactions.find(t => t.payee === 'Synthetic self-test purchase');
    return t ? { amount: t.amount, balanced: t.entries.reduce((v, e) => v + e.amount, 0) === 0 } : null;
  })()`);
  const acted = !!record && record.amount === 2550 && record.balanced;
  steps.push({
    step: "act",
    passed: acted,
    detail: acted
      ? "Saved a 25.50 expense through the form, reloaded, and found it stored as 2550 minor units with balanced entries."
      : "The expense was not saved as expected: " + JSON.stringify(record),
  });
  // hud: the overview's money summary is on screen.
  const hud = await js(`(() => {
    const cards = document.querySelectorAll('.summary-card');
    const values = [...document.querySelectorAll('.summary-card .metric-value')].map(v => v.textContent.trim());
    return { cards: cards.length, values };
  })()`);
  const shown = hud.cards === 3 && hud.values.every((v) => /\d/.test(v));
  steps.push({
    step: "hud",
    passed: shown,
    detail: `Income, net expenses and net flow cards drawn: ${hud.values.join(" | ")}`,
  });
  fs.mkdirSync(path.dirname(selfTest), { recursive: true });
  fs.writeFileSync(
    selfTest,
    JSON.stringify(
      {
        version: 1,
        application: "Personal Expense Manager synthetic preview",
        steps,
      },
      null,
      2,
    ),
  );
  return steps.every((s) => s.passed);
}

app.whenReady().then(async () => {
  let ok = true;
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const win = new BrowserWindow({
    width: 1440,
    height: 1000,
    show: false,
    title: "Personal Expense Manager — synthetic demo",
    backgroundColor: "#f6f8f7",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  win.setMenuBarVisibility(false);
  try {
    // Unattended runs start from a fresh demo so results are reproducible.
    if (unattended) await win.webContents.session.clearStorageData();
    await win.loadURL(base + "/?demo=1");
    if (unattended) win.showInactive();
    else win.show();
    await until(win, `!!document.querySelector('.summary-card')`, 30000);
    if (shot) {
      await wait(2000);
      const image = await win.webContents.capturePage();
      fs.mkdirSync(path.dirname(shot), { recursive: true });
      fs.writeFileSync(shot, image.toPNG());
    }
    if (selfTest) ok = (await runSelfTest(win, base)) && ok;
  } catch (e) {
    ok = false;
    console.error(e);
  }
  if (unattended) {
    server.close();
    app.exit(ok ? 0 : 1);
  } else win.on("closed", () => server.close());
});
app.on("window-all-closed", () => app.quit());
