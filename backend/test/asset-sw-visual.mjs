import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const json = (p) => JSON.parse(read(p));
const sha = (p) => createHash("sha256").update(readFileSync(new URL(p, root))).digest("hex");

const PROFILES = ["pc1366", "pc1920", "pc2560", "pc1366d3", "mb390", "tab768"];
const CONDITIONS = {
  pc1366: ["1366x768", 1], pc1920: ["1920x1080", 1], pc2560: ["2560x1440", 1],
  pc1366d3: ["1366x768", 3], mb390: ["390x844", 2], tab768: ["768x1024", 2],
};

function validate({ metrics, manifest, index, sw, tai, map, hero }) {
  const bad = [];
  const ids = metrics.results.map((r) => r.id).sort();
  if (JSON.stringify(ids) !== JSON.stringify([...PROFILES].sort())) bad.push("thiếu/cấu hình lạ: " + ids.join(","));
  if (!/^\d{4}-\d{2}-\d{2}T/.test(String(metrics.when || ""))) bad.push("thiếu when");
  if (!/^https?:\/\//.test(String(metrics.base || ""))) bad.push("thiếu base");
  if (!/^[0-9a-f]{7,40}$/i.test(String(metrics.repoSha || ""))) bad.push("thiếu repoSha");
  if (!metrics.hero || metrics.hero !== hero.nv?.[0]?.name) bad.push("hero không khớp fixture");
  for (const r of metrics.results) {
    const want = CONDITIONS[r.id];
    if (!want || r.viewport !== want[0] || r.dpr !== want[1]) bad.push(`${r.id}: điều kiện đo lệch`);
    if (!r.ref) bad.push(`${r.id}: thiếu ref`);
    if (r.ui !== "v5") bad.push(`${r.id}: không phải V5`);
    if (!String(r.body || "").includes("ui-v5")) bad.push(`${r.id}: body thiếu ui-v5`);
    if (r.clip.length) bad.push(`${r.id}: cắt chữ`);
    if (r.overflow.length) bad.push(`${r.id}: overflow`);
    if (r.overlap.length) bad.push(`${r.id}: chồng lấn`);
    if (r.minFont < 12) bad.push(`${r.id}: chữ ${r.minFont}px`);
    if (r.badImgs) bad.push(`${r.id}: ảnh hỏng`);
    if (r.asset404Count) bad.push(`${r.id}: 404`);
    const err = (r.consoleErrors || []).filter((e) => !/WebSocket connection to .*\/api\/ws/.test(String(e)));
    if (err.length) bad.push(`${r.id}: console error`);
    if (r.fffd?.count) bad.push(`${r.id}: U+FFFD`);
    if (!r.goldTop || !Number.isFinite(r.goldTop.goldPct)) bad.push(`${r.id}: thiếu goldTop`);
    if (!r.goldFull || !Number.isFinite(r.goldFull.goldPct)) bad.push(`${r.id}: thiếu goldFull`);
    if (!Array.isArray(r.contrastPanel) || !r.contrastPanel.length) bad.push(`${r.id}: thiếu contrastPanel`);
    for (const c of r.contrastPanel || []) if (c.ratio < 4.5) bad.push(`${r.id}: contrast ${c.sel}`);
    const cv = (r.canvas || []).find((c) => c.id === "cv");
    if (!cv) bad.push(`${r.id}: thiếu canvas`);
    else if (Math.abs(cv.w - Math.round(cv.cssw * Math.min(2, r.dpr))) > 1) bad.push(`${r.id}: canvas/DPR`);
  }
  if (metrics.results.filter((r) => r.dpr === 3 && r.ui === "v5").length !== 1) bad.push("thiếu profile DPR3");
  if (metrics.results.filter((r) => r.mobile).length !== 1) bad.push("thiếu profile mobile dọc");
  if (metrics.results.filter((r) => !r.mobile && r.id.startsWith("tab")).length !== 1) bad.push("thiếu tablet");

  if (manifest.gateSha256 !== sha("tools/kiem/kiem-asset-404.mjs")) bad.push("gateSha256 lệch");
  if (manifest.allowlistSha256 !== sha("tools/deploy/asset-allow.txt")) bad.push("allowlistSha256 lệch");
  if (!(manifest.payloadMinFiles > 0)) bad.push("payloadMinFiles");

  const files = [...(index.jmoFiles || [])].sort();
  if (files.length !== 17) bad.push("jmoFiles != 17");
  for (const k of files) if (!existsSync(new URL(`assets/web/map/full/jmo/${k}.json`, root))) bad.push("thiếu jmo " + k);

  if (!sw.includes('const KHO = "vl-tn-2"')) bad.push("SW generation");
  if (!tai.includes('const KHO = "vl-tn-2"')) bad.push("preloader generation");
  if (!map.includes('caches.open("vl-tn-2")')) bad.push("map cache generation");
  if (/vl-tn-1/.test(sw + tai + map)) bad.push("còn generation cũ");
  if (!/selectsever\.webp/.test(read("src/game/main.js")) || !/character-courtyard\.webp/.test(read("src/game/main.js"))) bad.push("mất preload entry");
  const css = read("src/game/ui-v5.css");
  if (!css.includes("body.ui-v5")) bad.push("mất scope V5");
  if (/^\s*body\.ui-v5[^{]*#jxhud/m.test(css) === false) bad.push("thiếu HUD V5");
  return bad;
}

const input = {
  metrics: json("docs/qa/ui-v5/tham-my/metrics.json"),
  manifest: json("tools/deploy/asset-manifest.json"),
  index: json("assets/web/map/full/index.json"),
  sw: read("src/sw.js"), tai: read("src/game/tai-truoc.js"), map: read("src/game/map.js"),
  hero: json("docs/qa/ui-v5/tham-my/hero-fixture.json"),
};
const bad = validate(input);
assert.deepEqual(bad, [], "asset/SW/visual gate phải xanh: " + bad.join("; "));

const cfg = { file: fileURLToPath(new URL("docs/qa/ui-v5/tham-my/metrics.json", root)), allow: fileURLToPath(new URL("docs/qa/ui-v5/tham-my/allow.json", root)) };
const gate = spawnSync(process.execPath, [fileURLToPath(new URL("tools/kiem/tham-my-nguong.mjs", root)), "--file", cfg.file, "--allow", cfg.allow], { encoding: "utf8" });
assert.equal(gate.status, 0, "tham-my-nguong phải xanh: " + (gate.stdout || gate.stderr));

const mutants = [
  ["mất goldTop", (x) => { delete x.metrics.results[0].goldTop; }],
  ["gate hash sai", (x) => { x.manifest.gateSha256 = "0".repeat(64); }],
  ["thiếu jmo", (x) => { x.index.jmoFiles = x.index.jmoFiles.filter((k) => k !== "c37"); }],
  ["SW generation cũ", (x) => { x.sw = x.sw.replace('const KHO = "vl-tn-2"', 'const KHO = "vl-tn-1"'); }],
  ["map generation cũ", (x) => { x.map = x.map.replace('caches.open("vl-tn-2")', 'caches.open("vl-tn-1")'); }],
  ["preloader generation cũ", (x) => { x.tai = x.tai.replace('const KHO = "vl-tn-2"', 'const KHO = "vl-tn-1"'); }],
];
for (const [ten, mutate] of mutants) {
  const copy = structuredClone(input);
  mutate(copy);
  assert.ok(validate(copy).length, "đột biến phải đỏ: " + ten);
}

console.log(`asset-sw-visual: ${PROFILES.length} profile, 17 jmo, ${mutants.length} mutant đỏ`);
