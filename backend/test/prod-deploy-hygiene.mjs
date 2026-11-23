import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chonVersion } from "../../tools/deploy/lay-version.mjs";
import { timBash } from "../../tools/tim-bash.mjs";

const bash = timBash();

const doc = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const deploy = doc("../../tools/deploy/prod-candidate-5.sh");
const contain = doc("../../tools/deploy/prod-contain.sh");
const runbook = doc("../../claude/PROD-DEPLOY-RUNBOOK.md");

const newest = chonVersion([
  { id: "cu", created_on: "2026-11-14T00:00:00Z", versions: [{ version_id: "00000000-0000-0000-0000-000000000001", percentage: 100 }] },
  { id: "moi", created_on: "2026-11-17T00:00:00Z", versions: [{ version_id: "00000000-0000-0000-0000-000000000002", percentage: 100 }] },
]);
assert.equal(newest.id, "00000000-0000-0000-0000-000000000002", "phải chọn version mới nhất + 100% traffic");
assert.throws(() => chonVersion([]), /không có deployment/);
assert.throws(() => chonVersion([{ id: "split", created_on: "2026-11-17T00:00:00Z", versions: [{ version_id: "00000000-0000-0000-0000-000000000003", percentage: 60 }, { version_id: "00000000-0000-0000-0000-000000000004", percentage: 40 }] }]), /100% traffic/);
assert.throws(() => chonVersion([{ id: "bad", created_on: "not-a-date", versions: [{ version_id: "00000000-0000-0000-0000-000000000005", percentage: 100 }] }]), /không có deployment/);

for (const [ten, text] of [["prod-candidate-5", deploy], ["prod-contain", contain]]) {
  const file = fileURLToPath(new URL(`../../tools/deploy/${ten}.sh`, import.meta.url));
  assert.ok(text.length > 0);
  const r = spawnSync(bash, ["-n", file], { encoding: "utf8" });
  assert.equal(r.status, 0, `${ten}.sh lỗi cú pháp: ${r.stderr}`);
}

const httpCheck = fileURLToPath(new URL("../../tools/deploy/http-check.sh", import.meta.url));
function chayCheck(mock, lenh) {
  const r = spawnSync(bash, ["-c", `curl(){ ${mock}; }; source "$1"; FAIL=0; ${lenh}; echo "FAIL=$FAIL"`, "bash", httpCheck], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}
assert.match(chayCheck("return 28", "check_not x 200"), /FAIL=1/, "timeout phải fail-closed");
assert.match(chayCheck("printf 000", "check_not x 200"), /FAIL=1/, "000 phải fail-closed");
assert.match(chayCheck("printf 404", "check_not x 200"), /FAIL=0/);
assert.match(chayCheck("printf 200", "check x 200"), /FAIL=0/);
assert.match(chayCheck("printf 503", "check x 200"), /FAIL=1/);

const releaseGate = fileURLToPath(new URL("../../tools/deploy/release-gate.sh", import.meta.url));
const gateSyntax = spawnSync(bash, ["-n", releaseGate], { encoding: "utf8" });
assert.equal(gateSyntax.status, 0, `release-gate.sh lỗi cú pháp: ${gateSyntax.stderr}`);

for (const guard of ["origin/main", "kiem-config-prod.mjs", "lay-version.mjs", "SESSION_KEY", "22993", "rollback-target", "--dry-run", "P0_SHA", "snapshot-out", "verify-only", "FAIL=1", "umask 077", "chmod 600", "--data-binary", "-print -quit", "http-check.sh", "release-gate.sh", "bang-chung-release-lib.mjs", "ghi-bang-chung-release.mjs", "kiem-bang-chung-release.mjs", "vltk-release-gate.json"]) {
  assert.ok(deploy.includes(guard), `prod-candidate-5.sh thiếu guard ${guard}`);
}
const gateScript = doc("../../tools/deploy/release-gate.sh");
for (const guard of ["RELEASE_GATE_SHA", "kiem-bang-chung-release.mjs", "vltk-release-gate.json", "BASH_SOURCE", "${#RELEASE_GATE_SHA}"]) {
  assert.ok(gateScript.includes(guard), `release-gate.sh thiếu ${guard}`);
}
assert.ok(!gateScript.includes("252/0/2"), "release-gate.sh không được nhận marker 252");
assert.ok(!/curl[^\n]*\/api\/dang-ky/.test(deploy), "script prod không được gọi dang-ky");
assert.ok(deploy.includes("/claude/ma-hoa-main-20261117.txt"), "phải kiểm claude/ không public");

assert.ok(contain.includes("--contain"));
assert.ok(contain.includes("uy-thac"));
assert.ok(!contain.includes("wrangler deploy"), "contain không được deploy");

for (const tu of ["rollback", "30 phút", "prod-contain.sh", "SESSION_KEY", "ghi-bang-chung-release.mjs"]) {
  assert.ok(runbook.includes(tu), `runbook thiếu ${tu}`);
}

console.log("prod-deploy-hygiene: PASS");
