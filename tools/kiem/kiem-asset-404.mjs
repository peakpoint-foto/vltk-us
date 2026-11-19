#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith("--")) a[v.slice(2)] = arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true;
  return a;
}, {});

const stop = (msg) => {
  console.log(`STOP: ${msg}`);
  process.exit(2);
};

for (const k of ["dir", "overlay", "payload", "allow"]) {
  if (args[k] === true) stop(`--${k} cần đường dẫn`);
}

const DIR = path.resolve(args.dir || ".");
const gocAsset = (p) => {
  const r = path.resolve(p);
  return path.basename(r) === "assets" ? path.dirname(r) : r;
};
const OVERLAY = args.overlay ? gocAsset(args.overlay) : null;
const PAYLOAD = args.payload ? gocAsset(args.payload) : null;
const ALLOW_FILE = path.resolve(args.allow || path.join(ROOT, "tools/deploy/asset-allow.txt"));
const STRICT = !!args.strict;
const SCAN_JSON = !args["no-json"];
const MEDIA = /\.(png|webp|jpe?g|gif|svg|spr|jmo|woff2?|ttf|mp3|wav|ogg)$/i;
const EXT = "png|webp|jpe?g|gif|svg|spr|jmo|woff2?|ttf|json|mp3|wav|ogg";
const RE = new RegExp(`assets/[A-Za-z0-9_@.+~/-]+?\\.(?:${EXT})`, "gi");

if (!fs.existsSync(DIR)) stop(`--dir không tồn tại: ${DIR}`);

const allow = { missing: new Set(), conflict: new Set() };
if (fs.existsSync(ALLOW_FILE)) {
  for (const raw of fs.readFileSync(ALLOW_FILE, "utf8").split("\n")) {
    const s = raw.trim();
    if (!s || s.startsWith("#")) continue;
    const m = /^(missing|conflict)\s+(.+)$/.exec(s);
    const p = (m ? m[2] : s).trim();
    if (!p.startsWith("assets/") || p.includes("..") || /[*?[\]]/.test(p)) {
      stop(`allowlist không hợp lệ (path chính xác, không wildcard): ${s}`);
    }
    if (m) allow[m[1]].add(p);
    else {
      allow.missing.add(p);
      allow.conflict.add(p);
    }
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

const rootHtml = fs.readdirSync(DIR, { withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith(".html"))
  .map((e) => path.join(DIR, e.name));
const jsonFiles = SCAN_JSON ? walk(path.join(DIR, "assets")).filter((f) => f.endsWith(".json")) : [];
const sources = [
  ...rootHtml,
  ...walk(path.join(DIR, "src/game")).filter((f) => /\.(m?js|css|html)$/.test(f)),
  ...jsonFiles,
];

const refs = new Set();
const invalid = [];
const external = [];
const badJson = [];
for (const f of sources) {
  if (!fs.existsSync(f)) continue;
  let txt;
  try {
    txt = fs.readFileSync(f, "utf8");
  } catch {
    continue;
  }
  if (f.endsWith(".json")) {
    try {
      JSON.parse(txt);
    } catch {
      badJson.push(path.relative(DIR, f));
      continue;
    }
  }
  for (const m of txt.matchAll(RE)) {
    const p = m[0];
    const truoc = txt[m.index - 1] || "";
    if (/[A-Za-z0-9_]/.test(truoc)) continue;
    const after = txt[m.index + p.length] || "";
    if (/[A-Za-z0-9_.-]/.test(after)) continue;
    const before = txt.slice(Math.max(0, m.index - 2000), m.index);
    if (/(?:https?:\/\/[^\s"')]+|\/\/)$/.test(before)) {
      external.push(p);
      continue;
    }
    if (p.includes("..")) {
      invalid.push(p);
      continue;
    }
    refs.add(p);
  }
}

if (!refs.size) {
  console.log("STOP: không tìm thấy tham chiếu assets/ trong bundle");
  process.exit(2);
}

const stateOf = (root, p) => {
  if (!root) return null;
  const f = path.join(root, p);
  try {
    const s = fs.lstatSync(f);
    if (!s.isFile()) return "bad";
    return s.size > 0 ? "ok" : "bad";
  } catch {
    return null;
  }
};
const sha = (f) => {
  try {
    return crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
  } catch {
    return null;
  }
};

const missing = [];
const conflicts = [];
const jsonDiffs = [];
const broken = [];
for (const p of [...refs].sort()) {
  const sDir = stateOf(DIR, p);
  const sOver = stateOf(OVERLAY, p);
  const sPay = stateOf(PAYLOAD, p);
  if (sDir === "bad" || (!sDir && sOver === "bad")) {
    broken.push(p);
    continue;
  }
  const base = sDir === "ok" ? path.join(DIR, p) : sOver === "ok" ? path.join(OVERLAY, p) : sPay === "ok" ? path.join(PAYLOAD, p) : null;
  if (!base) {
    if (!allow.missing.has(p)) missing.push(p);
    continue;
  }
  if (sPay !== "ok" || !PAYLOAD) continue;
  const hBase = sha(base);
  if (hBase === null) {
    broken.push(p);
    continue;
  }
  const hPay = sha(path.join(PAYLOAD, p));
  if (hPay === null) {
    broken.push(p);
    continue;
  }
  if (hBase === hPay) continue;
  const kind = MEDIA.test(p) ? "media" : "json";
  if (allow.conflict.has(p)) continue;
  (kind === "media" ? conflicts : jsonDiffs).push(p);
}

const out = {
  dir: DIR,
  overlay: OVERLAY,
  payload: PAYLOAD,
  refs: refs.size,
  allow: new Set([...allow.missing, ...allow.conflict]).size,
  missing,
  invalid: [...new Set(invalid)],
  badJson: [...new Set(badJson)],
  broken,
  external: [...new Set(external)],
  conflicts,
  jsonDiffs,
};
if (args.json) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`refs ${refs.size} | allow ${out.allow} | missing ${missing.length} | invalid ${out.invalid.length} | bad json ${out.badJson.length} | broken ${broken.length} | external ${out.external.length} | media conflicts ${conflicts.length} | json diffs ${jsonDiffs.length}`);
  for (const p of out.invalid.slice(0, 10)) console.log("  INVALID " + p);
  for (const p of out.badJson.slice(0, 10)) console.log("  BAD-JSON " + p);
  for (const p of broken.slice(0, 10)) console.log("  BROKEN " + p);
  for (const p of missing.slice(0, 20)) console.log("  MISSING " + p);
  for (const p of conflicts.slice(0, 20)) console.log("  CONFLICT " + p);
  for (const p of jsonDiffs.slice(0, 20)) console.log("  JSON-DIFF " + p);
  if (missing.length > 20) console.log(`  ... ${missing.length - 20} more missing`);
}
process.exit(missing.length || out.invalid.length || out.badJson.length || broken.length || conflicts.length || (STRICT && jsonDiffs.length) ? 1 : 0);
