// Renders public/icon.svg into the PNG and ICO sizes browsers and phones ask for.
// Run after changing the SVG: node scripts/make-icons.mjs
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

const svg = readFileSync("public/icon.svg", "utf8");
const browser = await chromium.launch({
  ...(process.platform === "win32" ? { channel: "msedge" } : {}),
});
async function png(size, padding = 0) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  const inner = size - padding * 2;
  await page.setContent(
    `<html><body style="margin:0;background:transparent"><div style="padding:${padding}px;width:${inner}px;height:${inner}px">${svg.replace("<svg ", `<svg width="${inner}" height="${inner}" `)}</div></body></html>`,
  );
  const buffer = await page.screenshot({
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
  await page.close();
  return buffer;
}
const write = async (file, size) => writeFileSync(file, await png(size));
await write("public/apple-touch-icon.png", 180);
await write("public/icon-192.png", 192);
await write("public/icon-512.png", 512);
// favicon.ico holding 16, 32 and 48 px PNG images (the ICO format allows embedded PNGs).
const images = [await png(16), await png(32), await png(48)];
const header = Buffer.alloc(6 + images.length * 16);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach((img, i) => {
  const size = [16, 32, 48][i];
  const e = 6 + i * 16;
  header.writeUInt8(size, e);
  header.writeUInt8(size, e + 1);
  header.writeUInt8(0, e + 2);
  header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(img.length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += img.length;
});
writeFileSync("public/favicon.ico", Buffer.concat([header, ...images]));
await browser.close();
console.log(
  "Icons written: favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png",
);
