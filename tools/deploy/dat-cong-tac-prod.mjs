import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONG_TAC, CONTAIN, mergeCongTac, trangThai } from "./cong-tac-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const WRANGLER = "npx";
const WRANGLER_ARGS = ["--yes", "wrangler@4.162.0"];

const args = process.argv.slice(2);
const has = (name) => args.includes(`--${name}`);
const value = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const config = value("config", "backend/wrangler.toml");
const d1 = value("d1", "vltk-web");
const apply = has("apply");
const yes = has("yes");
const contain = has("contain");
const desiredPath = value("desired", "tools/deploy/cong-tac-prod.json");

if (apply && !yes) {
  console.error("STOP: --apply cần --yes để tránh ghi nhầm.");
  process.exit(2);
}

const desired = contain
  ? Object.fromEntries(CONG_TAC.map((ten) => [ten, !CONTAIN.includes(ten)]))
  : JSON.parse(readFileSync(join(ROOT, desiredPath), "utf8"));

for (const ten of CONG_TAC) {
  if (typeof desired[ten] !== "boolean") {
    console.error(`STOP: thiếu trạng thái cho công tắc ${ten}`);
    process.exit(2);
  }
}

function wrangler(extra) {
  const r = spawnSync(WRANGLER, [...WRANGLER_ARGS, ...extra], { cwd: ROOT, encoding: "utf8", maxBuffer: 32 << 20 });
  if (r.status !== 0) {
    console.error(r.stdout || "");
    console.error(r.stderr || "");
    throw new Error(`wrangler exit ${r.status}`);
  }
  return (r.stdout || "") + (r.stderr || "");
}

function docHienTai() {
  const out = wrangler([
    "d1", "execute", d1, "--remote", "--config", config, "--json",
    "--command", "SELECT gia FROM cau_hinh WHERE khoa='cong_tac'",
  ]);
  const start = out.indexOf("[");
  if (start < 0) return null;
  const parsed = JSON.parse(out.slice(start));
  const row = parsed.find((x) => Array.isArray(x?.results))?.results?.[0];
  if (!row?.gia) return null;
  return JSON.parse(row.gia);
}

function sqlLiteral(text) {
  return `'${String(text).replaceAll("'", "''")}'`;
}

const before = docHienTai();
const merged = mergeCongTac(before, desired);
const sql = `INSERT INTO cau_hinh (khoa, gia) VALUES ('cong_tac', ${sqlLiteral(JSON.stringify(merged))}) ON CONFLICT(khoa) DO UPDATE SET gia=excluded.gia`;

console.log("== Trạng thái hiện tại");
console.log(JSON.stringify(trangThai(before), null, 2));
console.log("== Trạng thái sau merge");
console.log(JSON.stringify(trangThai(merged), null, 2));

const sai = CONG_TAC.filter((ten) => trangThai(merged)[ten] !== desired[ten]);
if (sai.length) {
  console.error(`STOP: merge sai trạng thái: ${sai.join(", ")}`);
  process.exit(2);
}

if (!apply) {
  console.log("== Dry-run. SQL sẽ chạy:");
  console.log(sql);
  console.log("Thêm --apply --yes để ghi.");
  process.exit(0);
}

console.log("== Ghi cau_hinh.cong_tac");
wrangler([
  "d1", "execute", d1, "--remote", "--config", config,
  "--command", sql,
]);

const after = docHienTai();
const lech = CONG_TAC.filter((ten) => trangThai(after)[ten] !== desired[ten]);
if (lech.length) {
  console.error(`STOP: sau khi ghi vẫn lệch: ${lech.join(", ")}`);
  process.exit(1);
}
console.log("OK: đủ 27 công tắc đúng trạng thái.");
