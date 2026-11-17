import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chonVersion } from "../../tools/deploy/lay-version.mjs";

const doc = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const deploy = doc("../../tools/deploy/prod-candidate-5.sh");
const contain = doc("../../tools/deploy/prod-contain.sh");
const runbook = doc("../../claude/PROD-DEPLOY-RUNBOOK.md");

const newest = chonVersion([
  { id: "cu", created_on: "2026-11-14T00:00:00Z", versions: [{ version_id: "old", percentage: 100 }] },
  { id: "moi", created_on: "2026-11-17T00:00:00Z", versions: [{ version_id: "b", percentage: 20 }, { version_id: "a", percentage: 100 }] },
]);
assert.equal(newest.id, "a", "phải chọn version mới nhất + 100% traffic");
assert.throws(() => chonVersion([]), /không có deployment/);

for (const [ten, text] of [["prod-candidate-5", deploy], ["prod-contain", contain]]) {
  const file = fileURLToPath(new URL(`../../tools/deploy/${ten}.sh`, import.meta.url));
  assert.ok(text.length > 0);
  const r = spawnSync("bash", ["-n", file], { encoding: "utf8" });
  assert.equal(r.status, 0, `${ten}.sh lỗi cú pháp: ${r.stderr}`);
}

for (const guard of ["origin/main", "kiem-config-prod.mjs", "lay-version.mjs", "SESSION_KEY", "22993", "rollback-target", "--dry-run", "P0_SHA", "snapshot-out", "--restore", "FAIL=1", "--max-time", "umask 077", "chmod 600", "--data-binary", "-print -quit"]) {
  assert.ok(deploy.includes(guard), `prod-candidate-5.sh thiếu guard ${guard}`);
}
assert.ok(!/curl[^\n]*\/api\/dang-ky/.test(deploy), "script prod không được gọi dang-ky");
assert.ok(deploy.includes("/claude/ma-hoa-main-20261117.txt"), "phải kiểm claude/ không public");

assert.ok(contain.includes("--contain"));
assert.ok(contain.includes("uy-thac"));
assert.ok(!contain.includes("wrangler deploy"), "contain không được deploy");

for (const tu of ["rollback", "30 phút", "prod-contain.sh", "SESSION_KEY"]) {
  assert.ok(runbook.includes(tu), `runbook thiếu ${tu}`);
}

console.log("prod-deploy-hygiene: PASS");
