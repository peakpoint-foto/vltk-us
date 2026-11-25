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
const PACKAGED = !!args.packaged;
const SCAN_JSON = !args["no-json"];
const MEDIA = /\.(png|webp|jpe?g|gif|svg|spr|jmo|woff2?|ttf|mp3|wav|ogg)$/i;
const EXT = "png|webp|jpe?g|gif|svg|spr|jmo|woff2?|ttf|json|mp3|wav|ogg";

if (!fs.existsSync(DIR)) stop(`--dir không tồn tại: ${DIR}`);
if (!fs.existsSync(path.join(DIR, "src/game"))) stop("thiếu src/game");
if (!fs.existsSync(path.join(DIR, "index.html")) && !fs.existsSync(path.join(DIR, "game.html"))) {
  stop("thiếu index.html/game.html");
}
if (OVERLAY && !fs.existsSync(path.join(OVERLAY, "assets"))) stop(`overlay thiếu assets: ${OVERLAY}`);
if (PAYLOAD && !fs.existsSync(path.join(PAYLOAD, "assets"))) stop(`payload thiếu assets: ${PAYLOAD}`);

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

const exactPath = (root, p) => {
  if (!root) return null;
  let cur = root;
  for (const seg of p.split("/")) {
    if (!seg) continue;
    let ds;
    try {
      ds = fs.readdirSync(cur);
    } catch {
      return null;
    }
    if (!ds.includes(seg)) return null;
    cur = path.join(cur, seg);
  }
  return cur;
};
const exactDir = (root, p) => {
  const f = exactPath(root, p);
  try {
    return f && fs.statSync(f).isDirectory() ? f : null;
  } catch {
    return null;
  }
};
const trongRoot = (root, f) => {
  try {
    const rr = fs.realpathSync(root);
    const rf = fs.realpathSync(f);
    return rf === rr || rf.startsWith(rr + path.sep);
  } catch {
    return false;
  }
};

const SIGN = {
  png: (b) => b.length >= 8 && b[0] === 0x89 && b.toString("latin1", 1, 4) === "PNG",
  jpg: (b) => b.length >= 2 && b[0] === 0xff && b[1] === 0xd8,
  jpeg: (b) => b.length >= 2 && b[0] === 0xff && b[1] === 0xd8,
  gif: (b) => b.toString("latin1", 0, 3) === "GIF",
  webp: (b) => b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
  woff2: (b) => b.toString("latin1", 0, 4) === "wOF2",
  woff: (b) => b.toString("latin1", 0, 4) === "wOFF",
  ttf: (b) => (b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0) || b.toString("latin1", 0, 4) === "true" || b.toString("latin1", 0, 4) === "OTTO",
  svg: (b) => {
    const s = b.toString("utf8").replace(/^\uFEFF/, "").trimStart();
    return s.startsWith("<svg") || s.startsWith("<?xml");
  },
  mp3: (b) => b.toString("latin1", 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  wav: (b) => b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WAVE",
  ogg: (b) => b.toString("latin1", 0, 4) === "OggS",
};
const dinhDangOk = (f, p) => {
  const fn = SIGN[path.extname(p).slice(1).toLowerCase()];
  if (!fn) return true;
  try {
    return fn(fs.readFileSync(f));
  } catch {
    return false;
  }
};

const stateOf = (root, p) => {
  if (!root) return null;
  const f = exactPath(root, p);
  if (!f) return null;
  try {
    const s = fs.lstatSync(f);
    if (s.isSymbolicLink() || !s.isFile() || s.size <= 0) return "bad";
    if (!trongRoot(root, f)) return "bad";
    if (!dinhDangOk(f, p)) return "bad";
    return "ok";
  } catch {
    return null;
  }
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

const ASSET_EXT = new RegExp(`\\.(${EXT})$`, "i");
const THO_RE = new RegExp(`assets/[A-Za-z0-9_@.+~/-]+?\\.(?:${EXT})`, "gi");
const TOKEN_RE = /url\(\s*["']?([^"')\s]+)["']?\s*\)|["'`]([^"'`\s]+)["'`]/gi;
const refs = new Set();
const invalid = [];
const external = [];
const badJson = [];

const giaiToken = (token, srcRel) => {
  let raw = token.replace(/\\\//g, "/").trim();
  if (!raw) return null;
  if (/^(?:https?:)?\/\//i.test(raw)) return { external: raw };
  raw = raw.split(/[?#]/)[0];
  let t;
  try {
    t = decodeURIComponent(raw);
  } catch {
    t = raw;
  }
  if (t.includes("${")) return { dynamic: true };
  if (t.startsWith("/")) t = t.slice(1);
  else if (/^\.{1,2}\//.test(t)) {
    t = path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), t));
  }
  if (t.includes("..") || t === ".." || path.posix.isAbsolute(t)) {
    if (t.includes("..") && !raw.split("/").includes("assets") && !/^\.{1,2}\//.test(raw) && !raw.startsWith("assets")) {
      return null;
    }
    return { invalid: raw };
  }
  if (!t.startsWith("assets/")) {
    if (raw.split("/").includes("assets")) return { invalid: raw };
    return null;
  }
  if (!ASSET_EXT.test(t)) return null;
  return { p: t };
};

const quet = (text, srcRel) => {
  for (const m of text.matchAll(TOKEN_RE)) {
    const token = m[1] || m[2];
    if (!token) continue;
    const kq = giaiToken(token, srcRel);
    if (!kq) continue;
    if (kq.external) external.push(kq.external);
    else if (kq.invalid) invalid.push(kq.invalid);
    else if (kq.p) refs.add(kq.p);
  }
  const scan = text.replace(/\\\//g, "/");
  for (const m of scan.matchAll(THO_RE)) {
    const p = m[0];
    const truoc = scan[m.index - 1] || "";
    if (/[A-Za-z0-9_]/.test(truoc)) continue;
    const after = scan[m.index + p.length] || "";
    if (/[A-Za-z0-9_.-]/.test(after)) continue;
    const before = scan.slice(Math.max(0, m.index - 2000), m.index);
    const tokenTho = (before + p).split(/[\s"'`()=,;:]/).pop() || "";
    if (/^(?:https?:)?\/\//i.test(tokenTho)) continue;
    if (p.includes("..")) {
      invalid.push(p);
      continue;
    }
    refs.add(p);
  }
};

for (const f of sources) {
  if (!fs.existsSync(f)) continue;
  let txt;
  try {
    txt = fs.readFileSync(f, "utf8");
  } catch {
    continue;
  }
  const rel = path.relative(DIR, f).split(path.sep).join("/");
  if (f.endsWith(".json")) {
    try {
      JSON.parse(txt);
    } catch {
      badJson.push(rel);
      continue;
    }
  }
  quet(txt, rel);
}

const nguonFile = (p) => {
  for (const r of PACKAGED ? [DIR] : [DIR, OVERLAY, PAYLOAD]) {
    const f = exactPath(r, p);
    try {
      if (f && fs.statSync(f).isFile()) return f;
    } catch {}
  }
  return null;
};

const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
const popcount = (n) => {
  let c = 0;
  for (; n; n >>= 1) c += n & 1;
  return c;
};
const kiemJmoChuoi = (j, f, loi) => {
  const s = j[f];
  if (typeof s !== "string" || !s.length || s.length % 4 !== 0 || !B64.test(s)) {
    loi.push(`${f} base64 sai`);
    return;
  }
  const b = Buffer.from(s, "base64");
  const can = Math.ceil((j.gw * j.gh) / 8);
  if (!Number.isFinite(can) || b.length < can) {
    loi.push(`${f} bitmap ngắn`);
    return;
  }
  if (f === "obs") {
    let bits = 0;
    for (const x of b) bits += popcount(x);
    if (bits !== j.blocked) loi.push(`obs bits ${bits} != blocked ${j.blocked}`);
  }
};

const mapErrors = [];
const mapIndex = nguonFile("assets/web/map/full/index.json");
if (mapIndex) {
  refs.add("assets/web/map/full/index.json");
  let idx;
  try {
    idx = JSON.parse(fs.readFileSync(mapIndex, "utf8"));
  } catch {
    idx = undefined;
  }
  if (!idx || typeof idx !== "object" || Array.isArray(idx)) {
    mapErrors.push("MAP-INDEX JSON/object");
  } else {
    if (idx.format !== "vl-full-maps") mapErrors.push("MAP-INDEX format");
    else if (!idx.maps || typeof idx.maps !== "object" || Array.isArray(idx.maps) || Object.keys(idx.maps).length === 0) {
      mapErrors.push("MAP-INDEX maps");
    } else {
      const jmoUsed = [...new Set(Object.values(idx.maps).map((m) => m && m.jmo).filter(Boolean))].sort();
      if (Array.isArray(idx.jmoFiles)) {
        const jmoList = [...idx.jmoFiles].sort();
        if (JSON.stringify(jmoList) !== JSON.stringify(jmoUsed)) {
          mapErrors.push(`MAP-JMO-FILES không khớp maps.jmo (${jmoList.length} vs ${jmoUsed.length})`);
        }
        for (const k of jmoList) {
          if (!/^[A-Za-z0-9_-]+$/.test(k)) mapErrors.push(`MAP-JMO-FILE sai tên ${k}`);
          const p = `assets/web/map/full/jmo/${k}.json`;
          refs.add(p);
          if (!nguonFile(p)) mapErrors.push(`MAP-JMO-FILE ${k}`);
        }
      } else if (jmoUsed.length) {
        mapErrors.push("MAP-JMO-FILES thiếu jmoFiles");
      }
      for (const [key, m] of Object.entries(idx.maps)) {
        if (!m || typeof m !== "object") {
          mapErrors.push(`MAP ${key} không phải object`);
          continue;
        }
        if (m.jmo) {
          let j = idx.jmo && idx.jmo[m.jmo];
          if (!j && Array.isArray(idx.jmoFiles) && idx.jmoFiles.includes(m.jmo)) {
            const f = nguonFile(`assets/web/map/full/jmo/${m.jmo}.json`);
            if (f) {
              try {
                j = JSON.parse(fs.readFileSync(f, "utf8"));
              } catch {}
            }
          }
          if (!j) mapErrors.push(`MAP-JMO ${key} -> ${m.jmo} thiếu index.jmo`);
          else {
            for (const k of ["w", "h", "gw", "gh", "cw", "ch", "regions", "blocked"]) {
              if (!Number.isInteger(j[k]) || j[k] < 0) mapErrors.push(`MAP-JMO ${key}.${k} thiếu/sai`);
            }
            if (!Number.isInteger(j.w) || j.w < 1) mapErrors.push(`MAP-JMO ${key}.w sai`);
            if (!Number.isInteger(j.h) || j.h < 1) mapErrors.push(`MAP-JMO ${key}.h sai`);
            if (!Number.isInteger(j.gw) || j.gw < 1) mapErrors.push(`MAP-JMO ${key}.gw sai`);
            if (!Number.isInteger(j.gh) || j.gh < 1) mapErrors.push(`MAP-JMO ${key}.gh sai`);
            if (!Number.isInteger(j.cw) || j.cw < 1) mapErrors.push(`MAP-JMO ${key}.cw sai`);
            if (!Number.isInteger(j.ch) || j.ch < 1) mapErrors.push(`MAP-JMO ${key}.ch sai`);
            if (!Number.isInteger(j.regions) || j.regions < 1) mapErrors.push(`MAP-JMO ${key}.regions sai`);
            if (!Number.isInteger(j.blocked) || j.blocked < 0 || j.blocked > j.gw * j.gh) {
              mapErrors.push(`MAP-JMO ${key}.blocked sai`);
            }
            if (Number.isInteger(m.w) && j.w !== m.w) mapErrors.push(`MAP-JMO ${key}.w != map.w`);
            if (Number.isInteger(m.h) && j.h !== m.h) mapErrors.push(`MAP-JMO ${key}.h != map.h`);
            if (Number.isFinite(j.w) && Number.isFinite(j.gw) && Number.isFinite(j.cw) && j.gw * j.cw !== j.w) {
              mapErrors.push(`MAP-JMO ${key} width lệch`);
            }
            if (Number.isFinite(j.h) && Number.isFinite(j.gh) && Number.isFinite(j.ch) && j.gh * j.ch !== j.h) {
              mapErrors.push(`MAP-JMO ${key} height lệch`);
            }
            const jLoi = [];
            kiemJmoChuoi(j, "obs", jLoi);
            if (typeof j.an === "string") kiemJmoChuoi(j, "an", jLoi);
            for (const l of jLoi) mapErrors.push(`MAP-JMO ${key}.${l}`);
          }
        }
        for (const rel of [m.objects, m.mini && m.mini.file]) {
          if (!rel) continue;
          const p = "assets/web/map/" + String(rel).replace(/^\/+/, "");
          refs.add(p);
          if (!nguonFile(p)) mapErrors.push(`MAP-FILE ${key} ${rel}`);
        }
        if (m.tiles && m.tiles.dir) {
          const p = "assets/web/map/" + String(m.tiles.dir).replace(/^\/+/, "");
          if (!Number.isInteger(m.tiles.nx) || m.tiles.nx < 1) mapErrors.push(`MAP-TILES ${key}.nx sai`);
          if (!Number.isInteger(m.tiles.ny) || m.tiles.ny < 1) mapErrors.push(`MAP-TILES ${key}.ny sai`);
          if (Number.isInteger(m.tiles.nx) && Number.isInteger(m.tiles.ny)
            && Number.isInteger(m.tiles.n) && m.tiles.n > m.tiles.nx * m.tiles.ny) {
            mapErrors.push(`MAP-TILES ${key}.n > nx*ny`);
          }
          const roots = PACKAGED ? [DIR] : [DIR, OVERLAY, PAYLOAD];
          const dirs = roots.map((r) => exactDir(r, p)).filter(Boolean);
          if (!dirs.length) mapErrors.push(`MAP-TILES ${key} ${m.tiles.dir}`);
          else {
            const names = new Set();
            for (const d of dirs) {
              for (const x of fs.readdirSync(d)) {
                const mm = /^(\d+)_(\d+)\.(webp|jpe?g|png)$/i.exec(x);
                if (!mm) continue;
                const tx = Number(mm[1]);
                const ty = Number(mm[2]);
                if (Number.isInteger(m.tiles.nx) && Number.isInteger(m.tiles.ny)
                  && (tx < 0 || tx >= m.tiles.nx || ty < 0 || ty >= m.tiles.ny)) {
                  mapErrors.push(`MAP-TILE-RANGE ${key} ${x}`);
                  continue;
                }
                names.add(x);
              }
            }
            if (!Number.isInteger(m.tiles.n) || m.tiles.n < 1) mapErrors.push(`MAP-TILES ${key}.n sai`);
            else if (names.size < m.tiles.n) mapErrors.push(`MAP-TILES ${key} ${names.size}<${m.tiles.n}`);
            if (names.size === 0) mapErrors.push(`MAP-TILES ${key} rỗng`);
            if (PACKAGED && PAYLOAD) {
              const pd = exactDir(PAYLOAD, p);
              if (pd) {
                for (const x of fs.readdirSync(pd)) {
                  const mm = /^(\d+)_(\d+)\.(webp|jpe?g|png)$/i.exec(x);
                  if (!mm) continue;
                  const tx = Number(mm[1]);
                  const ty = Number(mm[2]);
                  if (Number.isInteger(m.tiles.nx) && Number.isInteger(m.tiles.ny)
                    && (tx < 0 || tx >= m.tiles.nx || ty < 0 || ty >= m.tiles.ny)) continue;
                  if (!names.has(x)) mapErrors.push(`MAP-TILE-THIẾU ${key} ${x}`);
                }
              }
            }
            for (const x of names) refs.add(p + x);
          }
        }
      }
    }
  }
}

if (!refs.size) stop("không tìm thấy tham chiếu assets/ trong bundle");

const missing = [];
const conflicts = [];
const jsonDiffs = [];
const broken = [];
const queue = [...refs].sort();
const visited = new Set();
while (queue.length) {
  const p = queue.shift();
  if (visited.has(p)) continue;
  visited.add(p);
  const sDir = stateOf(DIR, p);
  const sOver = stateOf(OVERLAY, p);
  const sPay = stateOf(PAYLOAD, p);
  if (sDir === "bad" || (!PACKAGED && !sDir && sOver === "bad")) {
    broken.push(p);
    continue;
  }
  const base = sDir === "ok"
    ? path.join(DIR, p)
    : PACKAGED
      ? null
      : sOver === "ok"
        ? path.join(OVERLAY, p)
        : sPay === "ok"
          ? path.join(PAYLOAD, p)
          : null;
  if (!base) {
    if (!allow.missing.has(p)) missing.push(p);
    continue;
  }
  if (p.endsWith(".json")) {
    let txt;
    try {
      txt = fs.readFileSync(base, "utf8");
      JSON.parse(txt);
    } catch {
      badJson.push(p);
      continue;
    }
    const truoc = new Set(refs);
    quet(txt, p);
    for (const q of refs) if (!truoc.has(q)) queue.push(q);
  }
  if (sPay !== "ok" || !PAYLOAD) continue;
  const hBase = crypto.createHash("sha256").update(fs.readFileSync(base)).digest("hex");
  const hPay = crypto.createHash("sha256").update(fs.readFileSync(path.join(PAYLOAD, p))).digest("hex");
  if (hBase === hPay) continue;
  const kind = MEDIA.test(p) ? "media" : "json";
  if (allow.conflict.has(p)) continue;
  (kind === "media" ? conflicts : jsonDiffs).push(p);
}

const out = {
  dir: DIR,
  overlay: OVERLAY,
  payload: PAYLOAD,
  packaged: PACKAGED,
  refs: refs.size,
  allow: new Set([...allow.missing, ...allow.conflict]).size,
  missing,
  invalid: [...new Set(invalid)],
  badJson: [...new Set(badJson)],
  mapErrors,
  broken,
  external: [...new Set(external)],
  conflicts,
  jsonDiffs,
};
if (args.json) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`refs ${refs.size} | allow ${out.allow} | missing ${missing.length} | invalid ${out.invalid.length} | bad json ${out.badJson.length} | map ${mapErrors.length} | broken ${broken.length} | external ${out.external.length} | media conflicts ${conflicts.length} | json diffs ${jsonDiffs.length}`);
  for (const p of out.invalid.slice(0, 10)) console.log("  INVALID " + p);
  for (const p of out.badJson.slice(0, 10)) console.log("  BAD-JSON " + p);
  for (const p of mapErrors.slice(0, 10)) console.log("  MAP " + p);
  for (const p of broken.slice(0, 10)) console.log("  BROKEN " + p);
  for (const p of missing.slice(0, 20)) console.log("  MISSING " + p);
  for (const p of conflicts.slice(0, 20)) console.log("  CONFLICT " + p);
  for (const p of jsonDiffs.slice(0, 20)) console.log("  JSON-DIFF " + p);
  if (missing.length > 20) console.log(`  ... ${missing.length - 20} more missing`);
}
process.exit(missing.length || out.invalid.length || out.badJson.length || mapErrors.length || broken.length || conflicts.length || (STRICT && jsonDiffs.length) ? 1 : 0);
