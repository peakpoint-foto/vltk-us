import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BO } from "../../tools/bo-core.mjs";
import { PC_TESTS } from "../../tools/bo-pc.mjs";
import {
  LENH,
  PORTAL_TOI_THIEU,
  SKIP_DUOC_DUYET,
  docManifest,
  ghiManifestNguyenTu,
  hashRegistry,
  kiemManifest,
  taoManifestChuan,
  taoRegistry,
  tongKetBackend,
  tongKetPortalTap,
} from "../../tools/deploy/bang-chung-release-lib.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHA = "a".repeat(40);
const SHA_KHAC = "b".repeat(40);

const backendTot = (pass, fail, skipped) => ({
  command: LENH.backend,
  exitCode: 0,
  pass,
  fail,
  skipped,
  total: pass + fail + skipped.length,
});
const portalTot = (pass, fail, skipped = []) => ({
  command: LENH.portal,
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

const mau = () =>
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
const sua = (fn) => {
  const m = structuredClone(mau());
  fn(m);
  return m;
};
const loi = (m = mau(), opt = {}) => kiemManifest(m, { sha: SHA, registry: reg265, ...opt });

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

const thuMuc = mkdtempSync(join(tmpdir(), "vltk-gate-fixture-"));
const manifestFile = join(thuMuc, "manifest.json");
ghiManifestNguyenTu(manifestFile, mau());
assert.deepEqual(JSON.parse(readFileSync(manifestFile, "utf8")), mau());
assert.deepEqual(readdirSync(thuMuc), ["manifest.json"], "ghi nguyên tử không được để file tạm");
ghiManifestNguyenTu(manifestFile, { ...mau(), branch: "khac" });
assert.equal(JSON.parse(readFileSync(manifestFile, "utf8")).branch, "khac", "ghi đè nguyên tử phải thay nội dung");

const gate = fileURLToPath(new URL("../../tools/deploy/release-gate.sh", import.meta.url));
const chayGate = (file, sha = SHA) => spawnSync("bash", [
  "-c",
  'source "$1"; SRC_SHA="$2"; RELEASE_GATE_SHA="$3"; RELEASE_GATE_FILE="$4"; kiemReleaseGate; echo "RC=$?"',
  "bash", gate, SHA, sha, file,
], { cwd: ROOT, encoding: "utf8" });

const regHienTai = taoRegistry();
const manifestHienTai = () => taoManifestChuan({
  sha: SHA,
  branch: "main",
  node: "v26.13.0",
  presence: { pcData: true, clientData: true, portal: true },
  registry: regHienTai,
  backend: backendTot(regHienTai.bo.count, 0, [...SKIP_DUOC_DUYET]),
  portal: portalTot(PORTAL_TOI_THIEU, 0),
  generatedAt: "2026-11-19T00:00:00.000Z",
});
const ghi = (ten, noiDung) => {
  const f = join(thuMuc, ten);
  writeFileSync(f, noiDung);
  return f;
};

const totFile = ghi("tot.json", JSON.stringify(manifestHienTai()));
const rTot = chayGate(totFile);
assert.match(rTot.stdout + rTot.stderr, /RC=0/, "manifest hợp lệ phải qua cổng");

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

const regCu = ghi("reg-cu.json", JSON.stringify(mau()));
const rRegCu = chayGate(regCu);
assert.match(rRegCu.stdout + rRegCu.stderr, /RC=1/, "registry cũ trên base mới phải dừng cổng");

console.log("go-release-proof: PASS");
