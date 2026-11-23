import assert from "node:assert/strict";
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { timBash, thuMucCongCuBash } from "../../tools/tim-bash.mjs";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BO } from "../../tools/bo-core.mjs";
import { PC_TESTS } from "../../tools/bo-pc.mjs";
import {
  LENH,
  PORTAL_TOI_THIEU,
  SKIP_DUOC_DUYET,
  docKhoaManifest,
  docManifest,
  dsPortal,
  ghiManifestNguyenTu,
  hashRegistry,
  kiemManifest,
  kyManifest,
  taoManifestChuan,
  taoRegistry,
  tongKetBackend,
  tongKetPortalTap,
} from "../../tools/deploy/bang-chung-release-lib.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHA = "a".repeat(40);
const SHA_KHAC = "b".repeat(40);
const KHOA = randomBytes(32).toString("hex");
const portalFiles = dsPortal(ROOT);
const portalCommand = LENH.portal(portalFiles);

const backendTot = (pass, fail, skipped) => ({
  command: LENH.backend,
  exitCode: 0,
  pass,
  fail,
  skipped,
  total: pass + fail + skipped.length,
});
const portalTot = (pass, fail, skipped = []) => ({
  command: portalCommand,
  exitCode: fail === 0 ? 0 : 1,
  pass,
  fail,
  skipped,
  total: pass + fail + skipped.length,
});

const reg265 = {
  bo: { count: 265, hash: hashRegistry(BO.filter((n) => n !== "go-release-proof")) },
  pc: { count: PC_TESTS.length, hash: hashRegistry(PC_TESTS) },
  core: 230,
  extras: 2,
};

const raw = () =>
  taoManifestChuan({
    sha: SHA,
    branch: "main",
    node: "v26.13.0",
    presence: { pcData: true, clientData: true, portal: true },
    registry: reg265,
    backend: backendTot(265, 0, [...SKIP_DUOC_DUYET]),
    portal: portalTot(PORTAL_TOI_THIEU, 0),
    generatedAt: "2026-11-19T00:00:00.000Z",
  });
const ky = (m) => kyManifest(m, KHOA);
const mau = () => ky(raw());
const sua = (fn) => {
  const m = raw();
  fn(m);
  return ky(m);
};
const loi = (m = mau(), opt = {}) =>
  kiemManifest(m, { sha: SHA, registry: reg265, portalFiles, key: KHOA, ...opt });

assert.deepEqual(loi(), [], "manifest 265/0/2 + portal 125 phải đạt");
assert.deepEqual(loi(mau(), { sha: SHA }), [], "SHA đúng phải đạt");

assert.ok(loi(sua((m) => { m.suites.backend = backendTot(252, 0, [...SKIP_DUOC_DUYET]); })).length > 0,
  "manifest 252 cũ phải bị từ chối");
assert.ok(loi(sua((m) => { m.suites.backend = backendTot(230, 0, [...PC_TESTS, ...SKIP_DUOC_DUYET]); })).length > 0,
  "core 230/0/37 phải bị từ chối");
assert.ok(loi(sua((m) => { m.suites.backend = backendTot(264, 1, [...SKIP_DUOC_DUYET]); })).length > 0,
  "thiếu một fixture (264/1/2) phải bị từ chối");
assert.ok(loi(sua((m) => { delete m.suites.portal; })).length > 0,
  "thiếu portal phải bị từ chối");
assert.ok(loi(mau(), { sha: SHA_KHAC }).length > 0, "sai SHA phải bị từ chối");
assert.ok(loi(mau(), { registry: taoRegistry() }).length > 0,
  "base mới với registry cũ phải bị từ chối");
assert.ok(loi(sua((m) => { m.suites.backend = backendTot(265, 0, ["phong", "smoke", "khac"]); })).length > 0,
  "skip khác tên phải bị từ chối");
assert.ok(loi(sua((m) => { m.suites.portal = portalTot(124, 1); })).length > 0,
  "portal trượt phải bị từ chối");
assert.ok(loi(sua((m) => { m.suites.backend.exitCode = 1; })).length > 0,
  "suite exit khác 0 phải bị từ chối");
assert.ok(loi(sua((m) => { m.presence.pcData = false; })).length > 0,
  "thiếu dữ liệu PC phải bị từ chối");
assert.ok(loi(sua((m) => { m.suites.backend.them = true; })).length > 0,
  "trường lạ phải bị từ chối");
const proofSua = mau();
proofSua.proof.value = "0".repeat(64);
assert.ok(loi(proofSua).length > 0, "proof sửa tay phải bị từ chối");
assert.ok(loi(raw()).length > 0, "manifest không có proof phải bị từ chối");
const noiDungSua = mau();
noiDungSua.suites.backend.pass = 250;
assert.ok(loi(noiDungSua).length > 0, "sửa nội dung giữ proof cũ phải bị từ chối");
assert.ok(loi(mau(), { key: "c".repeat(64) }).length > 0,
  "khóa khác phải bị từ chối");

const hopLe = JSON.stringify(mau());
assert.throws(() => docManifest(hopLe.slice(0, -8)), /không phải JSON|252/,
  "file bị cắt phải bị từ chối");
assert.throws(() => docManifest("{"), /không phải JSON|252/, "JSON không hợp lệ phải bị từ chối");
assert.throws(() => docManifest("SHA=abc\n252/0/2\nTổng: 252 đạt, 0 trượt, 2 bỏ qua\n"), /252/,
  "marker cũ phải bị từ chối và chỉ đường chuyển");

const logBackend = [
  "OK   prod-config",
  "BỎ QUA phong (không có test hoặc baseline)",
  "BỎ QUA smoke (không có test)",
  "Tổng: 265 đạt, 0 trượt, 2 bỏ qua (bỏ qua: phong, smoke)",
].join("\n");
assert.deepEqual(tongKetBackend(logBackend), { pass: 265, fail: 0, boQua: 2, skipped: ["phong", "smoke"], total: 267 });
assert.equal(tongKetBackend("không có tổng"), null);
const tapPortal = "# tests 125\n# pass 125\n# fail 0\n# skipped 0\n";
assert.deepEqual(tongKetPortalTap(tapPortal), { pass: 125, fail: 0, boQua: 0, total: 125 });
assert.equal(tongKetPortalTap("# tests 1\n"), null);

const WIN = process.platform === "win32";
const thuMuc = mkdtempSync(join(tmpdir(), "vltk-gate-fixture-"));
const keyFile = join(thuMuc, "key");
writeFileSync(keyFile, `${KHOA}\n`, { mode: 0o600 });
chmodSync(keyFile, 0o600);
if (!WIN) assert.equal(docKhoaManifest(keyFile), KHOA, "đọc lại đúng khóa");
assert.throws(() => docKhoaManifest(join(thuMuc, "khong-co")), /thiếu khóa/);

if (WIN) console.log("BO QUA khóa 644/symlink/sinh mới trên win32: NTFS không có mode 600, symlink cần quyền");
else {
const key644 = join(thuMuc, "key-644");
writeFileSync(key644, `${KHOA}\n`);
chmodSync(key644, 0o644);
assert.throws(() => docKhoaManifest(key644), /quyền 600/, "khóa 0644 phải bị từ chối");

const keyLink = join(thuMuc, "key-link");
symlinkSync(keyFile, keyLink);
assert.throws(() => docKhoaManifest(keyLink), /không đọc được|regular file|quyền 600|khóa manifest/,
  "khóa qua symlink phải bị từ chối");

const keyMoi = join(thuMuc, "key-moi");
const khoaMoi = docKhoaManifest(keyMoi, { tao: true });
assert.match(khoaMoi, /^[0-9a-f]{64}$/, "khóa sinh mới phải 64 hex");
assert.equal(docKhoaManifest(keyMoi), khoaMoi, "khóa sinh mới đọc lại ổn định");
assert.equal(statSync(keyMoi).mode & 0o777, 0o600, "khóa sinh mới phải mode 600");
}

const manifestFile = join(thuMuc, "manifest.json");
ghiManifestNguyenTu(manifestFile, mau());
assert.deepEqual(JSON.parse(readFileSync(manifestFile, "utf8")), mau());
assert.deepEqual(readdirSync(thuMuc).filter((f) => f.includes(".tmp")), [], "ghi nguyên tử không được để file tạm");
ghiManifestNguyenTu(manifestFile, ky({ ...raw(), branch: "khac" }));
assert.equal(JSON.parse(readFileSync(manifestFile, "utf8")).branch, "khac", "ghi đè nguyên tử phải thay nội dung");

const gate = fileURLToPath(new URL("../../tools/deploy/release-gate.sh", import.meta.url));
const bash = timBash(existsSync("/bin/bash") ? "/bin/bash" : "bash");
const chayGate = (file, sha = SHA, { gateFile = gate, env = {} } = {}) => {
  const nen = { ...process.env, RELEASE_GATE_KEY: keyFile, ...env };
  if (WIN && env.PATH !== undefined) {
    for (const k of Object.keys(nen)) if (k.toLowerCase() === "path") delete nen[k];
    nen.PATH = [env.PATH, ...thuMucCongCuBash()].join(";"); // bash + coreutils của Git, vẫn không có node
  }
  return spawnSync(bash, [
    "-c",
    'source "$1"; SRC_SHA="$2"; RELEASE_GATE_SHA="$3"; RELEASE_GATE_FILE="$4"; kiemReleaseGate; echo "RC=$?"',
    "bash", gateFile, SHA, sha, file,
  ], { cwd: ROOT, encoding: "utf8", env: nen });
};

const regHienTai = taoRegistry();
const manifestHienTai = () => ky(taoManifestChuan({
  sha: SHA,
  branch: "main",
  node: "v26.13.0",
  presence: { pcData: true, clientData: true, portal: true },
  registry: regHienTai,
  backend: backendTot(regHienTai.bo.count, 0, [...SKIP_DUOC_DUYET]),
  portal: portalTot(PORTAL_TOI_THIEU, 0),
  generatedAt: "2026-11-19T00:00:00.000Z",
}));
const ghi = (ten, noiDung) => {
  const f = join(thuMuc, ten);
  writeFileSync(f, noiDung);
  return f;
};

const totFile = ghi("tot.json", JSON.stringify(manifestHienTai()));
if (WIN) console.log("BO QUA manifest hợp lệ qua cổng trên win32: cần đọc khóa mode 600");
else {
const rTot = chayGate(totFile);
assert.match(rTot.stdout + rTot.stderr, /RC=0/, "manifest hợp lệ phải qua cổng");
}

const cuFile = ghi("cu.txt", "SHA=" + SHA + "\n252/0/2\nTổng: 252 đạt, 0 trượt, 2 bỏ qua\n");
const rCu = chayGate(cuFile);
assert.match(rCu.stdout + rCu.stderr, /RC=1/, "marker cũ 252 phải dừng cổng");
assert.match(rCu.stdout + rCu.stderr, /ghi-bang-chung-release\.mjs/, "marker cũ phải chỉ lệnh chuyển");

const thieuFile = join(thuMuc, "khong-co.json");
const rThieu = chayGate(thieuFile);
assert.match(rThieu.stdout + rThieu.stderr, /RC=1/, "thiếu manifest phải dừng cổng");

const saiSha = chayGate(totFile, SHA_KHAC);
assert.match(saiSha.stdout + saiSha.stderr, /RC=1/, "SHA khác HEAD phải dừng cổng");
assert.match(saiSha.stdout + saiSha.stderr, /RELEASE_GATE_SHA=/, "SHA khác phải báo rõ");

const shaNgan = chayGate(totFile, "abc123");
assert.match(shaNgan.stdout + shaNgan.stderr, /RC=1/, "SHA ngắn phải dừng cổng");

const catFile = ghi("cat.json", JSON.stringify(manifestHienTai()).slice(0, -6));
const rCat = chayGate(catFile);
assert.match(rCat.stdout + rCat.stderr, /RC=1/, "file bị cắt phải dừng cổng");
assert.match(rCat.stdout + rCat.stderr, /không phải JSON hợp lệ/, "file bị cắt phải dừng ở bước parse, trước khi đọc khóa");

if (WIN) console.log("BO QUA registry cũ/không proof/proof sai trên win32: các ca này tới bước đọc khóa, cần mode 600");
else {
const regCu = ghi("reg-cu.json", JSON.stringify(mau()));
const rRegCu = chayGate(regCu);
assert.match(rRegCu.stdout + rRegCu.stderr, /RC=1/, "registry cũ trên base mới phải dừng cổng");

const khongKy = ghi("khong-ky.json", JSON.stringify(raw()));
const rKhongKy = chayGate(khongKy);
assert.match(rKhongKy.stdout + rKhongKy.stderr, /RC=1/, "manifest không proof phải dừng cổng");

const proofSai = structuredClone(manifestHienTai());
proofSai.proof.value = "0".repeat(64);
const rProofSai = chayGate(ghi("proof-sai.json", JSON.stringify(proofSai)));
assert.match(rProofSai.stdout + rProofSai.stderr, /RC=1/, "proof sai phải dừng cổng");
}

const rThieuKhoa = chayGate(totFile, SHA, { env: { RELEASE_GATE_KEY: join(thuMuc, "khong-co-key") } });
assert.match(rThieuKhoa.stdout + rThieuKhoa.stderr, /RC=1/, "thiếu khóa phải dừng cổng");
assert.match(rThieuKhoa.stdout + rThieuKhoa.stderr, /thiếu khóa manifest/, "thiếu khóa phải báo ENOENT, không phải lỗi mode");

const copyDir = mkdtempSync(join(tmpdir(), "vltk-gate-copy-"));
const gateCopy = join(copyDir, "release-gate.sh");
copyFileSync(gate, gateCopy);
const rThieuVerifier = chayGate(totFile, SHA, { gateFile: gateCopy });
assert.match(rThieuVerifier.stdout + rThieuVerifier.stderr, /RC=1/, "thiếu verifier phải dừng cổng");

const rThieuNode = chayGate(totFile, SHA, { env: { PATH: copyDir } });
assert.match(rThieuNode.stdout + rThieuNode.stderr, /RC=1/, "thiếu node phải dừng cổng");
assert.match(rThieuNode.stdout + rThieuNode.stderr, /thiếu node/, "thiếu node phải báo rõ");

console.log("go-release-proof: PASS");
