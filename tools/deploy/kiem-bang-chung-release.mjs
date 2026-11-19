import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  dsPortal,
  docKhoaManifest,
  docManifest,
  kiemManifest,
  taoRegistry,
} from "./bang-chung-release-lib.mjs";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const KHOA_MAC_DINH = process.env.RELEASE_GATE_KEY || join(homedir(), ".vltk-release-gate.key");

const stop = (msg, ma = 1) => {
  console.error(`FAIL: ${msg}`);
  process.exit(ma);
};

const ts = { file: null, sha: null };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--file") ts.file = argv[++i];
  else if (a === "--sha") ts.sha = argv[++i];
  else if (a === "--help" || a === "-h") {
    console.log("Dùng: node tools/deploy/kiem-bang-chung-release.mjs --file <manifest.json> --sha <40-hex>");
    process.exit(0);
  } else stop(`tham số không hợp lệ: ${a}`, 2);
}
if (!ts.file || !ts.sha) stop("cần --file và --sha", 2);
if (!/^[0-9a-f]{40}$/.test(ts.sha)) stop("--sha phải là SHA đầy đủ 40 ký tự hex", 2);

let text;
try {
  text = readFileSync(resolve(process.cwd(), ts.file), "utf8");
} catch {
  stop(`thiếu hoặc không đọc được ${ts.file}; chạy: node tools/deploy/ghi-bang-chung-release.mjs --out ${ts.file}`);
}

let manifest;
try {
  manifest = docManifest(text);
} catch (e) {
  stop(e.message);
}

let key;
try {
  key = docKhoaManifest(KHOA_MAC_DINH);
} catch (e) {
  stop(e.message);
}

let registry;
let portalFiles;
try {
  registry = taoRegistry();
  portalFiles = dsPortal(ROOT);
} catch (e) {
  stop(`không đọc được registry từ checkout: ${e.message}`);
}

const loi = kiemManifest(manifest, { sha: ts.sha, registry, portalFiles, key });
if (loi.length) {
  for (const l of loi) console.error(`  - ${l}`);
  stop("manifest không hợp lệ; không cho qua cổng release");
}

console.log(`release gate OK: ${ts.sha}`);
console.log(`backend: ${manifest.suites.backend.pass}/${manifest.suites.backend.fail}/${manifest.suites.backend.skipped.length}`);
console.log(`portal: ${manifest.suites.portal.pass}/${manifest.suites.portal.fail}`);
