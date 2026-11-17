import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { resolve } from "node:path";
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
const verifyOnly = has("verify-only");
const restorePath = value("restore", "");
const snapshotOut = value("snapshot-out", "");
const desiredPath = value("desired", "tools/deploy/cong-tac-prod.json");

if (apply && !yes) {
  console.error("STOP: --apply cần --yes để tránh ghi nhầm.");
  process.exit(2);
}

function wrangler(extra) {
  const r = spawnSync(WRANGLER, [...WRANGLER_ARGS, ...extra], { cwd: ROOT, encoding: "utf8", maxBuffer: 32 << 20 });
  if (r.status !== 0) {
    console.error(r.stdout || "");
    console.error(r.stderr || "");
    throw new Error(`wrangler exit ${r.status}`);
  }
  return { out: r.stdout || "", err: r.stderr || "" };
}

function docHienTai() {
  const { out } = wrangler([
    "d1", "execute", d1, "--remote", "--config", config, "--json",
    "--command", "SELECT gia FROM cau_hinh WHERE khoa='cong_tac'",
  ]);
  let parsed;
  try {
    const lines = out.split(/\r?\n/);
    const start = lines.findIndex((l) => l.trimStart().startsWith("["));
    if (start < 0) throw new Error("không thấy JSON");
    parsed = JSON.parse(lines.slice(start).join("\n"));
  } catch {
    throw new Error("không parse được JSON từ wrangler d1 execute (fail-closed)");
  }
  const row = parsed.find((x) => Array.isArray(x?.results))?.results?.[0];
  if (!row?.gia) return {};
  const value = JSON.parse(row.gia);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("cau_hinh.cong_tac không phải JSON object");
  return value;
}

function ghiJson(json) {
  const text = JSON.stringify(json);
  const sql = `INSERT INTO cau_hinh (khoa, gia) VALUES ('cong_tac', '${text.replaceAll("'", "''")}') ON CONFLICT(khoa) DO UPDATE SET gia=excluded.gia`;
  wrangler(["d1", "execute", d1, "--remote", "--config", config, "--command", sql]);
}

function ghiPatch(patch) {
  const text = JSON.stringify(patch);
  const sql = `INSERT INTO cau_hinh (khoa, gia) VALUES ('cong_tac', json_patch('{}', '${text.replaceAll("'", "''")}')) ON CONFLICT(khoa) DO UPDATE SET gia=json_patch(cau_hinh.gia, excluded.gia)`;
  wrangler(["d1", "execute", d1, "--remote", "--config", config, "--command", sql]);
}

if (restorePath) {
  const snap = JSON.parse(readFileSync(resolve(ROOT, restorePath), "utf8"));
  if (!snap || typeof snap !== "object" || Array.isArray(snap)) throw new Error("snapshot restore không hợp lệ");
  if (!apply) {
    console.log("Dry-run restore:", JSON.stringify(trangThai(snap), null, 2));
    process.exit(0);
  }
  ghiJson(snap);
  const after = docHienTai();
  if (JSON.stringify(trangThai(after)) !== JSON.stringify(trangThai(snap))) {
    console.error("STOP: restore xong nhưng trạng thái không khớp snapshot.");
    process.exit(1);
  }
  console.log("OK: đã restore nguyên trạng cau_hinh.cong_tac từ snapshot và verify.");
  process.exit(0);
}

const desired = contain
  ? Object.fromEntries(CONTAIN.map((ten) => [ten, false]))
  : JSON.parse(readFileSync(join(ROOT, desiredPath), "utf8"));

const canKiem = contain ? CONTAIN : CONG_TAC;
for (const ten of canKiem) {
  if (typeof desired[ten] !== "boolean") {
    console.error(`STOP: thiếu trạng thái cho công tắc ${ten}`);
    process.exit(2);
  }
}

const before = docHienTai();
if (verifyOnly) {
  const lech = canKiem.filter((ten) => trangThai(before)[ten] !== desired[ten]);
  if (lech.length) {
    console.error(`STOP: trạng thái thật lệch preset: ${lech.join(", ")}`);
    process.exit(1);
  }
  console.log(`OK: ${canKiem.length} công tắc đúng trạng thái thật.`);
  process.exit(0);
}
if (snapshotOut) {
  writeFileSync(resolve(ROOT, snapshotOut), JSON.stringify(before, null, 2));
  console.log(`Đã ghi snapshot: ${snapshotOut}`);
}

const merged = mergeCongTac(before, desired);
const patch = Object.fromEntries(Object.entries(desired).filter(([ten]) => CONG_TAC.includes(ten)));
const sql = `INSERT INTO cau_hinh (khoa, gia) VALUES ('cong_tac', json_patch('{}', '${JSON.stringify(patch).replaceAll("'", "''")}')) ON CONFLICT(khoa) DO UPDATE SET gia=json_patch(cau_hinh.gia, excluded.gia)`;

console.log("== Trạng thái hiện tại");
console.log(JSON.stringify(trangThai(before), null, 2));
console.log("== Trạng thái sau merge");
console.log(JSON.stringify(trangThai(merged), null, 2));

const sai = canKiem.filter((ten) => trangThai(merged)[ten] !== desired[ten]);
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

console.log("== Ghi cau_hinh.cong_tac (json_patch, giữ khoá lạ)");
ghiPatch(patch);

const after = docHienTai();
const lech = canKiem.filter((ten) => trangThai(after)[ten] !== desired[ten]);
if (lech.length) {
  console.error(`STOP: sau khi ghi vẫn lệch: ${lech.join(", ")}`);
  process.exit(1);
}
if (contain) {
  const biDoi = Object.keys(before).filter((k) => !CONTAIN.includes(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (biDoi.length) {
    console.error(`STOP: contain làm đổi khoá ngoài danh sách: ${biDoi.join(", ")}`);
    process.exit(1);
  }
}
console.log(`OK: ${canKiem.length} công tắc đúng trạng thái; khoá lạ được giữ.`);
