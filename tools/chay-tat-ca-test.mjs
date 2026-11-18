// Chạy toàn bộ bộ test backend + 2 so khớp baseline (bản Node của tools/chay-tat-ca-test.sh,
// vì WSL `bash` trên máy này hỏng: /bin/bash: No such file or directory).
// Dùng: node tools/chay-tat-ca-test.mjs        (SMOKE_BASE=out_v18.txt để đổi baseline)
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync, writeFileSync, unlinkSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PC_TESTS } from "./bo-pc.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NODE = process.execPath;
const IMP = ["--import", "./backend/test/register.mjs"];
const BO = [
  "private-mana-api",
  "private-mana-profile",
  "private-mana-ui",
  "private-mana-entry",
  "private-mana-potion",
  "private-farm-view",
  "private-farm-client",
  "private-farm-basic",
  "server-progress-ui",
  "private-position-save",
  "private-position-order",
  "private-farm-epoch",
  "private-farm-lifecycle",
  "private-farm-density",
  "private-farm-boss-client",
  "private-cast-resources",
  "private-farm-skills",
  "private-position-client",
  "private-cast-envelope",
  "private-farm-casts",
  "private-cast-payment",
  "private-skill-policy",
  "private-farm-admission",
  "private-farm-boss",
  "private-farm-legacy",
  "farm-combat-budget",
  "private-farm-alarm",
  "private-farm-receipts",
  "private-farm-death",
  "private-farm-api",
  "private-spawn-source",
  "private-farm-store",
  "qc-native-elites",
  "qc-elite-durability",
  "qc-authority",
  "qc-permission",
  "training-guide",
  "qc-reward-labels",
  "qc-native-loot",
  "qc-loot-receipts",
  "qc-combat",
  "city-revival-api",
  "city-revival-ui",
  "npc-functions",
  "da-tau-ui",
  "da-tau-api",
  "native-boss-spawns",
  "town-combat",
  "native-spawn-series",
  "map-native-record-levels",
  "city-storage",
  "city-storage-ui",
  "horse-vendors",
  "shop-horse-stats",
  "legacy-city-services",
  "native-town-prep",
  "native-town-prep-ui",
  "city-service-sprites",
  "city-walkability",
  "three-city-services",
  "lam-an-services",
  "chu-tien-services",
  "tieu-ky-nhi-receipt",
  "tieu-ky-nhi",
  "van-nhi",
  "van-nhi-api",
  "cua-hang-thanh",
  "thuoc-giai-doc",
  "duoc-diem-nhiem-vu",
  "duoc-diem-ui",
  "cua-hang-mua",
  "cua-hang-nguon",
  "cua-hang-gia",
  "so-nhap-skill",
  "so-nhap-trang-bi",
  "so-nhap-ao",
  "so-nhap-sua-ao",
  "npc-luck",
  "so-nhap-thu",
  "long-khi",
  "long-khi-dai-ly",
  "dai-ly",
  "duong-chau",
  "so-nhap-ui",
  "long-khi-ui",
  "long-khi-quai",
  "quai-sinh-nguon",
  "quai-chung-he",
  "quai-chung-cap",
  "quai-chung-migrate",
  "map-cap-nguon",
  "nhapphai",
  "so-nhap-thanh",
  "npc-join-ui",
  "drop-weighted",
  "drop-cap-do",
  "trang-bi-native",
  "drop-catalog",
  
  "chuanhoa", 
  
  "quaicanh", "quaicung", "sannhim", 
  "viemde", 
  "uy-thac", "uy-thac-nhip", "uy-thac-dev", "uy-thac-an-toan", "ntc-onl", "nhom-a", "nho-phan2", "k1-vat-dung", "k1-phan2",
  "activity-atomic", "activity-client", "activity-fixture-intents", "activity-orphan", "activity-schema-declared", "activity-stale-pulse", "activity-travel", "actor-queue-entry", "actor-snapshot", "async-admission", "auth-snapshot", "ba-lang", "c4-pages", "character-view", "character-write-batch", "character-write-cancel-entry", "character-write-deadline", "character-write-entry", "cho-gia-nguyen", "d1shim", "death-relog", "drink-canonical-snapshot", "drink-conservation", "drink-replay", "durable-ground", "e09-khong-bang-chung", "economy-runtime", "economy-test-db", "gear-power", "ground-cleanup", "ground-read-cohort", "ground-read-deadline", "ground-read-entry", "ground-read-helper", "inventory-conservation", "lich-hd-client", "lich-hd", "loader", "mcv-storage", "migration-0025-missing-tables", "missing-terrain-pulse", "movement-bootstrap", "movement-budget", "movement-entry", "movement-geometry", "movement-intent", "movement-startup-retry", "movement-terrain", "native-cpu-profile", "npc-asset-conservation", "npc-receipt-replay", "npc-remaining-conservation", "online-write-deadline", "online-write-entry", "p8-auto-contract", "p8-auto-status", "p9-interop", "p9-spoils", "phonghoa-load-entry", "phonghoa-load", "phucduyen-identity", "pld-client-contract", "pld-replay", "pld-transfer", "presence-commit", "presence-profile-entry", "profile-db-check", "profile-db", "pulse-trace-build", "pulse-trace", "pve-action", "pve-admit", "pve-claim", "pve-source", "pve-wiring", "qc-alarm", "qc-enabled-entry", "qc-enabled-zones", "qc-removal", "qc-spawn-cells", "qc-storage", "realm-gateway", "realm-mint-core", "realm-mint-routes", "realm-policy", "realm-quests", "realm-rewards", "realm-room-gates", "realm-routes", "retention-crash-entry", "revive-api", "revive-authority", "revive-client", "revive-state", "room-reward-atomic", "room-reward-budget", "room-reward-checkpoint", "room-reward-retention-job", "room-reward-retention", "room-reward-sequence", "server-geometry", "server-transfer", "shared-combat-budget", "sn-admission", "sn-banner-mobile-css", "sn-quota-query", "sn-quota", "sn-status-contract", "sn-storage", "socket-combat-snapshot", "sonhap-hud", "staging-legacy-guard", "strict-db", "supporter-runtime", "tan-thu-chain", "tan-thu", "taytuy-atomic", "travel-authority", "travel-carriage-client", "travel-client", "travel-main-contract", "travel-queue", "va-combat-catalog", "va-combat-resolver", "va-combat-stats", "va-hit-geometry", "vd-fixture-clock", "vd-fixture-packets", "vuotai", "wallet-journal", "weekly-progress-runtime", "weekly-proof", "weekly-pve", "zone-authority", "ma-hoa",
  "prod-config", "prod-cong-tac", "registration-gate", "prod-deploy-hygiene", "pc-suite-manifest",
  "tongkim-kettran"
];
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
    console.log(out.slice(-5).map((l) => "     " + l).join("\n"));
  }
}

// R8: bộ test portal chạy như MỘT đơn vị trong gate (trước đây không nằm trong CI/gate nên test đỏ không bị phát hiện).
{
  const thuMuc = join(ROOT, "portal/test");
  const dstest = existsSync(thuMuc) ? readdirSync(thuMuc).filter((f) => f.endsWith(".test.mjs")) : [];
  if (!dstest.length) { skipped.push("portal-suite"); console.log("BỎ QUA portal-suite (không có test)"); }
  else {
    const rp = run([...IMP, "--test", ...dstest.map((f) => `portal/test/${f}`)]);
    if (rp.status === 0) { ok++; console.log(`OK   portal-suite (${dstest.length} file)`); }
    else {
      bad++; failed.push("portal-suite"); console.log("FAIL portal-suite");
      const out = ((rp.stdout || "") + (rp.stderr || "")).trim().split("\n");
      console.log(out.slice(-8).map((l) => "     " + l).join("\n"));
    }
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
// +1: bộ test portal chạy như một đơn vị trong gate (R8) — nâng ngưỡng tối thiểu theo.
const MIN_PASS = Math.max(
  Number.isFinite(envMin) ? envMin : 0,
  BO.length - SO_PC + 1,
  246 - SO_PC + 1,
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
