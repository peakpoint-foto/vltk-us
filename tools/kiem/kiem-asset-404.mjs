#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const args = process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith("--")) a[v.slice(2)] = arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true;
  return a;
}, {});

const DIR = path.resolve(args.dir || ".");
const OVERLAY = args.overlay ? path.resolve(args.overlay) : null;
const PAYLOAD = args.payload ? path.resolve(args.payload) : null;
const ALLOW_FILE = path.resolve(args.allow || path.join("tools/deploy/asset-allow.txt"));
const STRICT = !!args.strict;
const SCAN_JSON = !args["no-json"];
const MEDIA = /\.(png|webp|jpe?g|gif|svg|spr|woff2?|ttf|mp3|wav|ogg)$/i;

const allow = { missing: new Set(), conflict: new Set() };
if (fs.existsSync(ALLOW_FILE)) {
  for (const raw of fs.readFileSync(ALLOW_FILE, "utf8").split("\n")) {
    const s = raw.trim();
    if (!s || s.startsWith("#")) continue;
    const m = /^(missing|conflict)\s+(.+)$/.exec(s);
    if (m) allow[m[1]].add(m[2]);
    else { allow.missing.add(s); allow.conflict.add(s); }
  }
}

const walk = (dir, out = []) => {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};

if (!fs.existsSync(DIR)) {
  console.log(`STOP: --dir không tồn tại: ${DIR}`);
  process.exit(2);
}

const sources = [path.join(DIR, "index.html"), path.join(DIR, "game.html"),
  ...walk(path.join(DIR, "src/game")).filter((f) => /\.(m?js|css|html)$/.test(f))];
if (SCAN_JSON) sources.push(...walk(path.join(DIR, "assets")).filter((f) => f.endsWith(".json")));

const refs = new Set();
const invalid = [];
const external = [];
const RE = /assets\/[A-Za-z0-9_@.+~/-]+?\.(?:png|webp|jpe?g|gif|svg|spr|woff2?|ttf|json|mp3|wav|ogg)/gi;
for (const f of sources) {
  if (!fs.existsSync(f)) continue;
  const txt = fs.readFileSync(f, "utf8");
  for (const m of txt.matchAll(RE)) {
    const p = m[0];
    const after = txt[m.index + p.length] || "";
    if (/[A-Za-z0-9_.-]/.test(after)) continue; // assets/a.png.bak không phải assets/a.png
    const before = txt.slice(Math.max(0, m.index - 200), m.index);
    if (/(?:https?:\/\/[^\s"')]+|\/\/)$/.test(before)) { external.push(p); continue; } // ảnh ngoài miền: không kiểm cây deploy
    if (p.includes("..")) { invalid.push(p); continue; }
    if (p.includes("${")) continue;
    refs.add(p);
  }
}

const stateOf = (root, p) => {
  if (!root) return null;
  const f = path.join(root, p);
  try {
    const s = fs.lstatSync(f);
    if (!s.isFile()) return "bad";
    return s.size > 0 ? "ok" : "bad";
  } catch { return null; }
};
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");

const missing = [], conflicts = [], jsonDiffs = [], broken = [];
for (const p of [...refs].sort()) {
  const sDir = stateOf(DIR, p), sOver = stateOf(OVERLAY, p), sPay = stateOf(PAYLOAD, p);
  if (sDir === "bad" || (!sDir && sOver === "bad")) { broken.push(p); continue; } // file rỗng/hỏng trong git vẫn thắng khi rsync
  const base = sDir === "ok" ? path.join(DIR, p) : sOver === "ok" ? path.join(OVERLAY, p) : sPay === "ok" ? path.join(PAYLOAD, p) : null;
  if (!base) { if (!allow.missing.has(p)) missing.push(p); continue; }
  if (sPay !== "ok" || !PAYLOAD) continue; // chưa có bản chuẩn để đối chiếu
  if (sha(base) === sha(path.join(PAYLOAD, p))) continue;
  const kind = MEDIA.test(p) ? "media" : "json";
  if (allow.conflict.has(p)) continue;
  (kind === "media" ? conflicts : jsonDiffs).push(p);
}

const out = { dir: DIR, overlay: OVERLAY, payload: PAYLOAD, refs: refs.size, allow: allow.missing.size, missing, invalid: [...new Set(invalid)], broken, external: [...new Set(external)], conflicts, jsonDiffs };
if (args.json) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`refs ${refs.size} | allow ${allow.missing.size} | missing ${missing.length} | invalid ${out.invalid.length} | broken ${broken.length} | external ${out.external.length} | media conflicts ${conflicts.length} | json diffs ${jsonDiffs.length}`);
  for (const p of out.invalid.slice(0, 10)) console.log("  INVALID " + p);
  for (const p of broken.slice(0, 10)) console.log("  BROKEN " + p);
  for (const p of missing.slice(0, 20)) console.log("  MISSING " + p);
  for (const p of conflicts.slice(0, 20)) console.log("  CONFLICT " + p);
  for (const p of jsonDiffs.slice(0, 20)) console.log("  JSON-DIFF " + p);
  if (missing.length > 20) console.log(`  ... ${missing.length - 20} more missing`);
}
process.exit(missing.length || out.invalid.length || broken.length || conflicts.length || (STRICT && jsonDiffs.length) ? 1 : 0);
