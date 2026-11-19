#!/usr/bin/env node
// D-c — ma trận UI V5: chụp màn hình các viewport từ điện thoại đến desktop.
// Cần Playwright + Chromium (không nằm trong repo):
//   npm i -D playwright && npx playwright install chromium
//
// Dùng:
//   node tools/ui-v5-matrix.mjs --url=https://vltk-web-staging.khoa-vnd92.workers.dev/play/ --cookie="phien=..."
//   node tools/ui-v5-matrix.mjs --url=... --doi=2000 --out=claude/ui-v5-matrix-20261118
//
// Không có --cookie thì chỉ chụp màn chọn server/nhân vật (không vào được game).
// Mỗi viewport: 1 ảnh PNG + console error ghi vào matrix.json.
import { mkdirSync, writeFileSync } from "node:fs";

const thamSo = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  return [k, v === undefined ? true : v];
}));
const URL_GAME = String(thamSo.url || "http://127.0.0.1:8787/play/");
const OUT = String(thamSo.out || `claude/ui-v5-matrix-${new Date().toISOString().slice(0, 10)}`);
const DOI = Math.max(500, Number(thamSo.doi) || 1500);
export const VIEWPORTS = Object.freeze([
  [360, 640, "360x640"], [390, 844, "390x844"], [768, 1024, "768x1024"],
  [1280, 720, "1280x720"], [1366, 768, "1366x768"], [1920, 1080, "1920x1080"],
]);

async function main() {
  let chromium;
  try { ({ chromium } = await import("playwright")); }
  catch { console.error("Thiếu playwright: npm i -D playwright && npx playwright install chromium"); process.exit(2); }
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ket = [];
  try {
    for (const [w, h, ten] of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1,
        ...(thamSo.cookie ? { extraHTTPHeaders: { Cookie: String(thamSo.cookie) } } : {}) });
      const page = await ctx.newPage();
      const loi = [];
      page.on("console", (m) => { if (m.type() === "error") loi.push(m.text().slice(0, 300)); });
      page.on("pageerror", (e) => loi.push(String(e.message).slice(0, 300)));
      const r = await page.goto(URL_GAME, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => ({ status: () => `ERR ${e.message}` }));
      await page.waitForTimeout(DOI);
      const uiV5 = await page.evaluate(() => document.body.classList.contains("ui-v5")).catch(() => null);
      const anh = `${OUT}/${ten}.png`;
      await page.screenshot({ path: anh, fullPage: false });
      ket.push({ ten, w, h, status: r.status ? r.status() : null, uiV5, loi, anh });
      console.log(`${ten}: status=${ket[ket.length - 1].status} uiV5=${uiV5} loi=${loi.length} -> ${anh}`);
      await ctx.close();
    }
  } finally { await browser.close(); }
  writeFileSync(`${OUT}/matrix.json`, JSON.stringify({ url: URL_GAME, at: new Date().toISOString(), ket }, null, 2));
  const loiNang = ket.filter((x) => x.status !== 200 || x.loi.length);
  console.log(loiNang.length ? `CẢNH BÁO: ${loiNang.length}/${ket.length} viewport có lỗi/không 200` : `OK: ${ket.length} viewport 200, không console error`);
  process.exit(loiNang.length ? 1 : 0);
}

if (process.argv[1] && process.argv[1].endsWith("ui-v5-matrix.mjs")) main();
