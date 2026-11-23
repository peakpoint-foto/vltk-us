import fs from "node:fs";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { decodePNG, regionStats, contrast } from "./tham-my-lib.mjs";
const require = createRequire(import.meta.url);
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : d; };

// ensureHero GHI ĐÈ ô nhân vật 0 trên server --api mà không sao lưu: chỉ cho máy này và phải xác nhận.
const API = arg("api", "http://localhost:3100");
let apiHost = "";
try { apiHost = new URL(API).hostname; } catch {}
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(apiHost)) { console.error(`--api ${API} không phải localhost: từ chối (script ghi đè ô nhân vật 0)`); process.exit(2); }
if (!process.argv.includes("--xac-nhan")) { console.error(`Script ghi đè ô nhân vật 0 của ${API} bằng hero-fixture, không sao lưu. Thêm --xac-nhan để chạy.`); process.exit(2); }

let puppeteer = null;
for (const p of [process.env.PUPPETEER_PATH, "puppeteer-core", "/tmp/proto-tools/node_modules/puppeteer-core"].filter(Boolean)) { try { puppeteer = require(p); break; } catch {} }
if (!puppeteer) { console.error("Thiếu puppeteer-core: npm i puppeteer-core (hoặc đặt ở /tmp/proto-tools)"); process.exit(2); }

const BASE = arg("base", "http://localhost:3101");
const OUT = arg("out", "docs/qa/ui-v5/tham-my/shots");
const METRICS = arg("metrics", "docs/qa/ui-v5/tham-my/metrics.json");
const HERO_FILE = arg("hero", "docs/qa/ui-v5/tham-my/hero-fixture.json");
const BROWSER = arg("browser", process.env.BRAVE || process.env.CHROME || "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser");
let SHA = process.env.SHA || "";
try { SHA = SHA || execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim(); } catch {}
fs.mkdirSync(OUT, { recursive: true });
const HERO = JSON.parse(fs.readFileSync(HERO_FILE, "utf8")).nv[0];
const only = arg("only", null) ? JSON.parse(arg("only")) : null;

async function ensureHero() {
  const r = await fetch(API + "/api/nv/0", { method: "POST", redirect: "error", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hero: HERO }) });
  if (!r.ok) { console.error(`ensureHero: POST ${API}/api/nv/0 trả ${r.status}, dừng`); process.exit(1); }
}

const CONFIGS = [
  { id: "pc1366", w: 1366, h: 768, dpr: 1, ui: "v5", hudCo: "auto" },
  { id: "pc1280", w: 1280, h: 720, dpr: 1, ui: "v5", hudCo: "auto" },
  { id: "pc1920", w: 1920, h: 1080, dpr: 1, ui: "v5", hudCo: "auto" },
  { id: "pc2560", w: 2560, h: 1440, dpr: 1, ui: "v5", hudCo: "auto" },
  { id: "pc1366d2", w: 1366, h: 768, dpr: 2, ui: "v5" },
  { id: "pc1366d3", w: 1366, h: 768, dpr: 3, ui: "v5" },
  { id: "pc1366z125", w: 1093, h: 614, dpr: 1.25, ui: "v5", zoom: 125 },
  { id: "pc1366z200", w: 683, h: 384, dpr: 2, ui: "v5", zoom: 200 },
  { id: "pc1366hud15", w: 1366, h: 768, dpr: 1, ui: "v5", hudCo: "1.5" },
  { id: "pc1366hud2", w: 1366, h: 768, dpr: 1, ui: "v5", hudCo: "2" },
  { id: "mb360", w: 360, h: 640, dpr: 2, ui: "v5", mobile: true },
  { id: "mb375", w: 375, h: 812, dpr: 3, ui: "v5", mobile: true },
  { id: "mb390", w: 390, h: 844, dpr: 2, ui: "v5", mobile: true },
  { id: "mb412", w: 412, h: 915, dpr: 2, ui: "v5", mobile: true },
  { id: "mb390d1", w: 390, h: 844, dpr: 1, ui: "v5", mobile: true },
  { id: "land844", w: 844, h: 390, dpr: 2, ui: "v5", mobile: true },
  { id: "land844v4", w: 844, h: 390, dpr: 2, ui: "v4", mobile: true },
  { id: "tab768", w: 768, h: 1024, dpr: 2, ui: "v5" },
  { id: "tab1024", w: 1024, h: 768, dpr: 2, ui: "v5" },
  { id: "pc1366v4", w: 1366, h: 768, dpr: 1, ui: "v4" },
  { id: "pc1920v4", w: 1920, h: 1080, dpr: 1, ui: "v4", hudCo: "auto" },
  { id: "mb390v4", w: 390, h: 844, dpr: 2, ui: "v4", mobile: true },
];

const browser = await puppeteer.launch({
  executablePath: BROWSER,
  headless: "new",
  args: ["--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb"],
});

const results = [];
if (process.argv.includes("--merge")) {
  try { const prev = JSON.parse(fs.readFileSync(METRICS, "utf8")); if (prev.results) results.push(...prev.results.filter((r) => !(CONFIGS.some((c) => c.id === r.id) && (!only || only.includes(r.id))))); } catch {}
}
for (const c of CONFIGS.filter((x) => !only || only.includes(x.id))) {
  await ensureHero();
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const net404 = new Map(); const errs = [];
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("favicon")) net404.set(r.url().replace(BASE, ""), r.status()); });
  page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.evaluateOnNewDocument((mob, ui, hudCo) => {
    try {
      localStorage.setItem("vl_dt", mob ? "1" : "0");
      localStorage.setItem("vl_uiV5", ui === "v5" ? "1" : "0");
      localStorage.setItem("vl_hudCo", hudCo || "1");
    } catch {}
  }, !!c.mobile, c.ui, c.hudCo);
  await page.setViewport({ width: c.w, height: c.h, deviceScaleFactor: c.dpr, isMobile: !!c.mobile, hasTouch: !!c.mobile });
  await page.goto(`${BASE}/index.html?ui=${c.ui}`, { waitUntil: "networkidle2", timeout: 90000 }).catch(() => {});
  let ok = false;
  for (let i = 0; i < 8 && !ok; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    ok = !!(await page.$("#jxhud, #dt"));
    if (!ok && (await page.$("#cs-go"))) await page.click("#cs-go").catch(() => {});
  }
  await new Promise((r) => setTimeout(r, 3500));

  const m = await page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); if (!(r.width > 1 && r.height > 1)) return false; for (let n = e; n; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false; } return true; };
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1) }; };
    const name = (e) => { const p = []; let n = e; for (let i = 0; i < 2 && n && n !== document.body; i++) { p.unshift((n.id ? "#" + n.id : n.tagName.toLowerCase()) + (typeof n.className === "string" && n.className.trim() ? "." + n.className.trim().split(/\s+/).slice(0, 2).join(".") : "")); n = n.parentElement; } return p.join(">"); };
    const painted = (e) => { const cs = getComputedStyle(e); const bg = cs.backgroundColor; const a = bg.startsWith("rgba") ? parseFloat(bg.slice(5, -1).split(",")[3]) : (bg === "transparent" ? 0 : 1); const img = cs.backgroundImage !== "none"; const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); return a > 0.05 || img || text; };
    const roots = ["#jxhud", "#dt", "#jxwin", ".jw"].flatMap((s) => [...document.querySelectorAll(s)]).filter(vis);
    const panels = roots.flatMap((r) => [...r.children]).filter(vis);
    const over = panels.filter((e) => { const r = rect(e); return r.r > innerWidth + 1 || r.b > innerHeight + 1 || r.l < -1 || r.t < -1; }).map((e) => ({ n: name(e), r: rect(e) }));
    let ov = [];
    for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) {
      const a = rect(panels[i]), b = rect(panels[j]);
      if (panels[i].contains(panels[j]) || panels[j].contains(panels[i])) continue;
      if (!painted(panels[i]) || !painted(panels[j])) continue;
      const x = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)), y = Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      if (x * y > 24) ov.push({ a: name(panels[i]), b: name(panels[j]), area: Math.round(x * y) });
    }
    const textEls = [...document.querySelectorAll("body *")].filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1) && !e.closest("#s-login,#s-select,#s-create,#s-server,#s-load"));
    const sizes = textEls.map((e) => parseFloat(getComputedStyle(e).fontSize)).filter(Number.isFinite);
    const serif = textEls.filter((e) => /Andada|Noto Serif/.test(getComputedStyle(e).fontFamily));
    const clip = textEls.filter((e) => e.scrollWidth > e.clientWidth + 1).slice(0, 8).map((e) => ({ n: name(e), t: e.textContent.trim().slice(0, 40), sw: e.scrollWidth, cw: e.clientWidth }));
    const txt = document.body.innerText || "";
    const fffd = (txt.match(/\uFFFD/g) || []);
    const cvs = [...document.querySelectorAll("canvas")].map((e) => { const r = rect(e); return { id: e.id || e.className, w: e.width, h: e.height, cssw: Math.round(r.w), cssh: Math.round(r.h), l: r.l, t: r.t }; });
    const res = performance.getEntriesByType("resource");
    const bytes = res.reduce((a, r) => a + (r.decodedBodySize || 0), 0);
    const imgs = [...document.images].filter(vis).map((im) => ({ src: im.currentSrc.split("/").pop(), nw: im.naturalWidth, dw: Math.round(im.getBoundingClientRect().width) }));
    const els = textEls.map((e) => { const cs = getComputedStyle(e); const r = rect(e); return { n: name(e), t: e.textContent.trim().slice(0, 36), l: r.l, t2: r.t, w: r.w, h: r.h, c: cs.color, fs: parseFloat(cs.fontSize), ff: cs.fontFamily.split(",")[0] }; }).filter((e) => e.w > 8 && e.h > 6 && e.w < innerWidth * 0.9 && e.h < 120).sort((a, b) => b.fs - a.fs).slice(0, 18);
    const hudArea = (() => { const cells = new Set(); const S = 8; for (const e of panels) { const r = rect(e); if (!(getComputedStyle(e).position === "fixed" || e.closest("#jxhud"))) continue; for (let y = Math.max(0, r.t); y < Math.min(innerHeight, r.b); y += S) for (let x = Math.max(0, r.l); x < Math.min(innerWidth, r.r); x += S) cells.add(((y / S) | 0) * 1000 + ((x / S) | 0)); } return cells.size * S * S; })();
    const kb = (s) => { const e = document.querySelector(s); if (!e || !vis(e)) return null; const r = rect(e); return [Math.round(r.l), Math.round(r.t), Math.round(r.w), Math.round(r.h)]; };
    return {
      vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio, body: document.body.className,
      boxes: { top: kb("#jxhud .jx-top"), bot: kb("#jxhud .jx-bot"), chat: kb("#jxhud .jx-chatbox"), task: kb(".dt-v5nv, .jx-task, #snh"), jxwin: kb("#jxwin"), npc: kb("#jxhud .jx-mmbox") },
      canvas: cvs, minFont: sizes.length ? Math.min(...sizes) : null, serifSmall: serif.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).length, serifTotal: serif.length,
      clip, overflow: over.slice(0, 8), overlap: ov.slice(0, 8), overlapCount: ov.length,
      fffd: { count: fffd.length, samples: [...new Set(txt.split("\n").filter((s) => s.includes("\uFFFD")).slice(0, 3))] },
      chatLast: (() => {
        const c = document.querySelector("#jxhud .jx-chat"); if (!c) return null;
        const kids = [...c.children]; const last = kids[kids.length - 1]; if (!last) return { ok: true, empty: true };
        const cb = c.getBoundingClientRect(), lb = last.getBoundingClientRect(), tab = document.querySelector("#jxhud .jx-tab");
        const tt = tab ? tab.getBoundingClientRect().top : Infinity;
        return { ok: lb.bottom <= cb.bottom + 0.5 && lb.bottom <= tt + 0.5, lastBottom: Math.round(lb.bottom), listBottom: Math.round(cb.bottom), tabTop: Math.round(tt) };
      })(),

      fonts: { andada: document.fonts.check("12px 'Andada Pro'", "ữ"), andadaVi: document.fonts.check("12px 'Andada Pro'", "ẫỹ"), handjet: document.fonts.check("12px 'Handjet'"), loaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family) },
      bytes, reqs: res.length, badImgs: imgs.filter((i) => !i.nw).length, imgs: imgs.slice(0, 6), textEls: els, hudPct: +(hudArea / (innerWidth * innerHeight) * 100).toFixed(1),
      contrastPanel: ["#jxhud .jx-lv", "#jxhud .jx-chatbox .jx-tab", "#dt .dt-chan > b.dt-cap"].map((sel) => { const e = document.querySelector(sel); if (!e || !vis(e)) return null; const r = rect(e); return { sel, l: r.l, t: r.t, w: r.w, h: r.h }; }).filter(Boolean),
    };
  });

  const fps = await page.evaluate(() => new Promise((res) => { let n = 0, worst = 0, prev = performance.now(), t0 = prev; const tick = (t) => { n++; worst = Math.max(worst, t - prev); prev = t; if (t - t0 < 1500) requestAnimationFrame(tick); else res({ fps: +(n * 1000 / (t - t0)).toFixed(1), worst: +worst.toFixed(1) }); }; requestAnimationFrame(tick); }));

  const file = `${OUT}/${c.id}-v${c.ui === "v5" ? "5" : "4"}-${c.w}x${c.h}-dpr${String(c.dpr).replace(".", "")}${c.zoom ? "-z" + c.zoom : ""}.png`;
  const buf = Buffer.from(await page.screenshot({ encoding: "binary" }));
  fs.writeFileSync(file, buf);
  await new Promise((r) => setTimeout(r, 300));
  fs.writeFileSync(file.replace(/\.png$/, "-t300.png"), await page.screenshot({ encoding: "binary" }));

  const img = decodePNG(buf);
  const reg = (x, y, w, h) => regionStats(img, x, y, w, h);
  const panels = m.textEls.map((e) => { const s = regionStats(img, e.l, e.t2, e.w, e.h); const fg = (e.c.match(/\d+(\.\d+)?/g) || []).map(Number).slice(0, 3); return { n: e.n, t: e.t, fs: e.fs, ratio: contrast(fg, s.bg), bg: s.bg, bgShare: s.bgShare }; }).sort((a, b) => a.ratio - b.ratio);
  const pct = (r) => {
    const kx = img.w / m.vw, ky = img.h / m.vh;
    const x0 = Math.max(0, Math.round(r.l * kx)), y0 = Math.max(0, Math.round(r.t * ky)), x1 = Math.min(img.w, Math.round((r.l + r.w) * kx)), y1 = Math.min(img.h, Math.round((r.t + r.h) * ky));
    const ls = []; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * img.w + x) * img.ch; ls.push(0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]); }
    if (!ls.length) return null; ls.sort((a, b) => a - b);
    return +(((ls[Math.floor(ls.length * 0.9)] + 0.05) / (ls[Math.floor(ls.length * 0.1)] + 0.05)).toFixed(2));
  };
  const mm = m.canvas.find((c) => /mm|mini/i.test(c.id)) || m.canvas[1];
  results.push({
    id: c.id, viewport: `${c.w}x${c.h}`, dpr: c.dpr, zoom: c.zoom || 100, ui: c.ui, hudCo: c.hudCo || "1", mobile: !!c.mobile, ref: `feat/ui-v5@${SHA}`,
    file, fps: fps.fps, worstFrameMs: fps.worst, ...m,
    asset404: [...net404.keys()], asset404Count: net404.size, consoleErrors: errs.slice(0, 6), consoleErrCount: errs.length,
    contrast: { worst: panels.slice(0, 6), under45: panels.filter((p) => p.ratio < 4.5).length, under3: panels.filter((p) => p.ratio < 3).length, tested: panels.length },
    goldFull: reg(0, 0, img.w, img.h), goldTop: reg(0, 0, img.w, Math.min(80, img.h * 0.08)), goldBottom: reg(0, img.h * 0.82, img.w, img.h * 0.18),
    minimap: mm ? regionStats(img, mm.l, mm.t, mm.cssw, mm.cssh) : null,
    contrastPanel: (m.contrastPanel || []).map((c) => ({ sel: c.sel, ratio: pct(c) })).filter((c) => c.ratio != null),
  });
  console.log(c.id, `fps=${fps.fps} worst=${fps.worst} minFont=${m.minFont} clip=${m.clip.length} ov=${m.overlapCount} off=${m.overflow.length} c404=${net404.size} fffd=${m.fffd.count} contrast<3:${results.at(-1).contrast.under3}/${results.at(-1).contrast.tested} hud%=${m.hudPct}`);
  fs.writeFileSync(METRICS, JSON.stringify({ when: new Date().toISOString(), base: BASE, hero: HERO.name, repoSha: SHA, results }, null, 2));
  await ctx.close();
}
await browser.close();
console.log("done", results.length);
