#!/usr/bin/env node
// Ma trận QA runtime UI V5: ảnh + metrics.json. Không phụ thuộc _round2_lab.
// Dùng: node tools/ui-v5-matrix.mjs [--base https://staging.vltk.us] [--user qa219220_n14] [--pass ...]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith("--") ? a.concat([[v.slice(2), arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true]]) : a), []));
const BASE = args.base || "https://staging.vltk.us";
const USER = args.user || "qa219220_n14";
const PASS = args.pass || process.env.QA_PASS;
const COOKIE = args["cookie-file"];

const OUT = path.resolve("docs/qa/ui-v5/runtime");
fs.mkdirSync(OUT, { recursive: true });

const require = createRequire(import.meta.url);
let puppeteer;
for (const p of ["puppeteer-core", "/tmp/proto-tools/node_modules/puppeteer-core"]) {
  try { puppeteer = require(p); break; } catch {}
}
if (!puppeteer) { console.error("Thiếu puppeteer-core: npm i puppeteer-core (hoặc đặt ở /tmp/proto-tools)"); process.exit(2); }

const VIEWS = [
  { name: "desktop-1366", w: 1366, h: 900, mobile: false },
  { name: "mobile-390", w: 390, h: 844, mobile: true },
  { name: "landscape-1000", w: 1000, h: 500, mobile: true, landscape: true },
];

const browser = await puppeteer.launch({
  executablePath: process.env.BRAVE || "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  headless: "new", args: ["--disable-gpu", "--hide-scrollbars"],
});
const metrics = [];
for (const view of VIEWS) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.setViewport({ width: view.w, height: view.h, isMobile: view.mobile, hasTouch: view.mobile });
  if (COOKIE) {
    const jar = fs.readFileSync(COOKIE, "utf8").split("\n").map((l) => (l.startsWith("#HttpOnly_") ? l.slice(10) : l)).filter((l) => l && !l.startsWith("#") && l.includes("\t"));
    const cs = jar.map((l) => { const p = l.split("\t"); return { name: p[5], value: p[6], domain: p[0], path: p[2] || "/", secure: true, httpOnly: false }; }).filter((c) => c.name);
    await page.setCookie(...cs);
  } else {
    if (!PASS) { console.error("Thiếu --pass/QA_PASS hoặc --cookie-file"); process.exit(2); }
    await page.goto(BASE + "/dang-nhap", { waitUntil: "load", timeout: 60000 });
    await page.type('input[name="ten"]', USER).catch(() => {});
    await page.type('input[name="mk"]', PASS).catch(() => {});
    await Promise.all([page.waitForNavigation({ waitUntil: "load", timeout: 60000 }).catch(() => {}), page.evaluate(() => document.querySelector("form")?.requestSubmit())]);
  }
  if (view.mobile) await page.evaluate((ls) => { try { localStorage.setItem("vl_dt", "1"); if (ls) localStorage.setItem("vl_dtNgang", "1"); } catch {} }, !!view.landscape).catch(() => {});
  await page.goto(BASE + "/play/?ui=v5" + (view.mobile ? "&dt=1" : ""), { waitUntil: "load", timeout: 90000 });
  if (view.landscape) {
    await page.evaluate(() => { try { localStorage.setItem("vl_dt", "1"); localStorage.setItem("vl_dtNgang", "1"); } catch {} }).catch(() => {});
    if (!(await page.evaluate(() => localStorage.getItem("vl_dtNgang") === "1").catch(() => false))) {
      await page.evaluate(() => { try { localStorage.setItem("vl_dtNgang", "1"); } catch {} }).catch(() => {});
    }
    if (!(await page.evaluate(() => document.body.classList.contains("dt-ngang")).catch(() => false))) {
      await page.reload({ waitUntil: "load" }).catch(() => {});
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  await page.waitForSelector("#s-select.on, #s-login.on", { timeout: 120000 }).catch(() => {});
  if (await page.$("#s-login.on")) {
    await page.type("#lg-name", USER); await page.type("#lg-pass", PASS);
    await page.evaluate(() => document.querySelector("#lg-form")?.requestSubmit());
    await page.waitForSelector("#s-select.on", { timeout: 60000 }).catch(() => {});
  }
  if (await page.$("#cs-go")) await page.evaluate(() => document.querySelector("#cs-go").click());
  await page.waitForFunction(() => !!document.querySelector("#jxhud .jx-top"), { timeout: 120000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 5000));
  const m = await page.evaluate(() => {
    const de = document.documentElement, q = (s) => document.querySelector(s);
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const vis = (e) => { const r = rect(e); return r.w > 0 && r.h > 0 && getComputedStyle(e).display !== "none"; };
    const over = [...document.querySelectorAll("#dt > *, #jxhud .jx-top, #jxhud .jx-bot, .jw")].filter(vis).filter((e) => { const r = rect(e); return r.r > innerWidth + 1 || r.b > innerHeight + 1 || r.l < -1 || r.t < -1; }).map((e) => e.id || e.className);
    const pair = ["#snh", "#phtt", "#btg", ".dt-v5nv", ".dt-bd", ".dt-mang", "#tktt", "#tkls"].map((s) => document.querySelector(s)).filter((e) => e && vis(e)).map((e) => rect(e));
    const overlap = [];
    for (let i = 0; i < pair.length; i++) for (let j = i + 1; j < pair.length; j++) { const a = pair[i], b = pair[j]; if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) overlap.push([i, j]); }
    const texts = [...document.querySelectorAll("#dt, #jxhud, .jw")].flatMap((root) => [...root.querySelectorAll("*")]).filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length));
    const fonts = texts.map((e) => parseFloat(getComputedStyle(e).fontSize)).filter(Number.isFinite);
    const serifSmall = texts.filter((e) => { const cs = getComputedStyle(e), fs = parseFloat(cs.fontSize); return fs < 14 && /Andada Pro/.test(cs.fontFamily); }).length;
    const clip = texts.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length;
    const assets = performance.getEntriesByType("resource").filter((r) => r.name.includes("/assets/") && r.transferSize === 0 && r.decodedBodySize === 0).length;
    const box = (sel) => { const e = document.querySelector(sel); if (!e || !vis(e)) return null; const r = rect(e); return [Math.round(r.l), Math.round(r.t), Math.round(r.r), Math.round(r.b)]; };
    return { vw: innerWidth, vh: innerHeight, sw: de.scrollWidth, sh: de.scrollHeight, offscreen: over, overlap, boxes: { task: box(".dt-v5nv"), boss: box("#btg") }, minFont: fonts.length ? Math.min(...fonts) : null, serifSmall, clip, asset404: assets };
  });
  const errBad = errors.filter((e) => !/404|Failed to load resource/.test(e));
  const file = path.join(OUT, `matrix-${view.name}.png`);
  await page.screenshot({ path: file });
  metrics.push({ view: view.name, screenshot: path.relative(process.cwd(), file), ...m, consoleErrors: errors.length, badErrors: errBad.length, bad: errBad.slice(0, 5) });
  console.log(view.name, JSON.stringify(metrics[metrics.length - 1]));
  await ctx.close();
}
fs.writeFileSync(path.join(OUT, "metrics.json"), JSON.stringify({ when: new Date().toISOString(), base: BASE, views: metrics }, null, 2));
console.log("metrics →", path.join(OUT, "metrics.json"));
await browser.close();
