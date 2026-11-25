// Chạy toàn bộ bộ test backend + 2 so khớp baseline (bản Node của tools/chay-tat-ca-test.sh,
// vì WSL `bash` trên máy này hỏng: /bin/bash: No such file or directory).
// Dùng: node tools/chay-tat-ca-test.mjs        (SMOKE_BASE=out_v18.txt để đổi baseline)
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync, writeFileSync, unlinkSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PC_TESTS } from "./bo-pc.mjs";
import { BO } from "./bo-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NODE = process.execPath;
const IMP = ["--import", "./backend/test/register.mjs"];
const SMOKE_BASE = process.env.SMOKE_BASE || "out_v19.txt";
const CO_PC = existsSync(join(ROOT, "..", "server clone", "server1"));

const run = (args, timeout = 600000) => spawnSync(NODE, args, { cwd: ROOT, encoding: "utf8", timeout, maxBuffer: 64 << 20 });

let ok = 0, bad = 0;
const failed = [];
const skipped = [];
for (const t of BO) {
  if (!existsSync(join(ROOT, "backend/test", `${t}.mjs`))) {
    console.log("FAIL " + t + " (BO có tên nhưng thiếu file)");
    bad++; failed.push(t);
    continue;
  }
  if (PC_TESTS.includes(t) && !CO_PC) {
    skipped.push(t); console.log("BỎ QUA " + t + " (thiếu server clone/server1)");
    continue;
  }
  const r = run([...IMP, `backend/test/${t}.mjs`]);
  if (r.status === 0) { ok++; console.log("OK   " + t); }
  else {
    bad++; failed.push(t); console.log("FAIL " + t);
    const out = ((r.stdout || "") + (r.stderr || "")).trim().split("\n");
    console.log(out.slice(-30).map((l) => "     " + l).join("\n"));
  }
}

// phong: chạy rồi so với pout_kiem1.txt
const tmpA = join(tmpdir(), "pout_chay.txt"), tmpB = join(tmpdir(), "smoke_chay.txt");
// phong.mjs / smoke.mjs TỰ ghi file kết quả theo tham số (stdout chỉ là dòng "ghi N dòng") — không ghi đè file
const cmp = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));

let r;
if (!existsSync(join(ROOT, "backend/test/phong.mjs")) || !existsSync(join(ROOT, "backend/test/pout_kiem1.txt"))) {
  skipped.push("phong"); console.log("BỎ QUA phong (không có test hoặc baseline)");
} else {
r = run([...IMP, "backend/test/phong.mjs", "backend/src/phong/index.js", tmpA]);
if (cmp(tmpA, join(ROOT, "backend/test/pout_kiem1.txt"))) { ok++; console.log("OK   phong (khớp pout_kiem1)"); }
else { bad++; failed.push("phong"); console.log("LỆCH phong so với pout_kiem1 (xem diff; chỉ chấp nhận nếu cố ý)"); }
}

if (!existsSync(join(ROOT, "backend/test/smoke.mjs"))) {
  skipped.push("smoke"); console.log("BỎ QUA smoke (không có test)");
} else {
r = run([...IMP, "backend/test/smoke.mjs", "backend/src/index.js", tmpB]);
// chuẩn hoá như sed của bản bash: "dang":true|false -> "dang":X
const norm = (f) => {
  if (!existsSync(f)) return null;
  return readFileSync(f, "utf8").split('"dang":true').join('"dang":X').split('"dang":false').join('"dang":X');
};
const a = norm(tmpB), b = norm(join(ROOT, "backend/test", SMOKE_BASE));
if (a != null && b != null && a === b) { ok++; console.log(`OK   smoke (khớp ${SMOKE_BASE})`); }
else {
  bad++; failed.push("smoke"); console.log(`LỆCH smoke so với ${SMOKE_BASE}`);
  if (a != null && b != null) {
    const A = a.split("\n"), B = b.split("\n");
    let n = 0;
    for (let i = 0; i < Math.max(A.length, B.length) && n < 6; i++) if (A[i] !== B[i]) { console.log(`     dòng ${i + 1}\n       chạy : ${A[i]}\n       gốc  : ${B[i]}`); n++; }
  } else console.log("     (thiếu file kết quả)");
}
}

for (const f of [tmpA, tmpB]) { try { unlinkSync(f); } catch {} }
const envMin = Number(process.env.MIN_PASS || 0);
const SO_PC = CO_PC ? 0 : PC_TESTS.length;
const MIN_PASS = Math.max(
  Number.isFinite(envMin) ? envMin : 0,
  BO.length - SO_PC,
  246 - SO_PC,
);
const KNOWN_FAIL = new Set(String(process.env.KNOWN_FAIL || "").split(",").map((s) => s.trim()).filter(Boolean));
const unexpected = failed.filter((t) => !KNOWN_FAIL.has(t));
const coFile = new Set(readdirSync(join(ROOT, "backend/test"))
  .filter((f) => f.endsWith(".mjs") && !["register.mjs", "loader.mjs"].includes(f))
  .map((f) => f.slice(0, -4)));
const ngoaiBo = [...coFile].filter((t) => !BO.includes(t) && !["phong", "smoke"].includes(t));
console.log(`\nTổng: ${ok} đạt, ${bad} trượt, ${skipped.length} bỏ qua`
  + (failed.length ? ` (trượt: ${failed.join(", ")})` : "")
  + (skipped.length ? ` (bỏ qua: ${skipped.join(", ")})` : ""));
if (ngoaiBo.length) console.log(`GHI CHÚ: ${ngoaiBo.length} test có file nhưng chưa đăng ký BO (không chặn).`);
if (ok < MIN_PASS) { console.log(`DƯỚI NGƯỠNG: ${ok} < MIN_PASS ${MIN_PASS}`); process.exit(1); }
if (unexpected.length) { console.log(`TRƯỢT NGOÀI DANH SÁCH CHO PHÉP: ${unexpected.join(", ")}`); process.exit(1); }
process.exit(0);
