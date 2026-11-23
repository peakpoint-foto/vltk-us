import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kiemConfig } from "../../tools/deploy/kiem-config-prod.mjs";

const doc = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const prod = doc("../../backend/wrangler.toml");
const assets = doc("../../.assetsignore");

assert.ok(!prod.startsWith("\uFEFF"), "backend/wrangler.toml còn BOM");
assert.ok(!assets.startsWith("\uFEFF"), ".assetsignore còn BOM");

assert.match(prod, /name = "vltk-web"/);
assert.match(prod, /run_worker_first = \[[^\]]*"\/ws"/);
assert.match(prod, /run_worker_first = \[[^\]]*"\/wiki"/);
assert.match(prod, /REALM_COMPAT = "1"/);
assert.match(prod, /PUBLIC_REGISTRATION = "0"/);
assert.match(prod, /database_id = "ca20f8e0-e28e-4c02-aaf9-d4f0be0703da"/);
assert.match(prod, /bucket_name = "vltk-media"/);
assert.match(prod, /PVE_WORLDS/);
assert.match(prod, /tag = "v2-pve-world"/);
assert.match(prod, /PORTAL_CMS_V2_ENABLED = "1"/);
assert.match(prod, /PORTAL_WIKI_SHARED_CLIENT_ENABLED = "1"/);

const prodCode = prod.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");

assert.deepEqual(kiemConfig(prod), [], "guard thật phải chấp nhận config production");
const hong = prod.replace('PUBLIC_REGISTRATION = "0"', 'PUBLIC_REGISTRATION = "1"');
assert.ok(kiemConfig(hong).length > 0, "guard phải bắt đăng ký mở");
assert.ok(kiemConfig(prod.replace('class_name = "PveWorld"', 'class_name = "Khac"')).length > 0, "guard phải bắt sai class PvE");
assert.ok(kiemConfig(prod.replace('new_sqlite_classes = ["PveWorld"]', 'new_sqlite_classes = ["Khac"]')).length > 0, "guard phải bắt sai migration PvE");
assert.ok(kiemConfig(prod + "\n[vars]\nQUAN_TRI_DEVTOOL = \"1\"\n").some((l) => l.includes("QUAN_TRI_DEVTOOL")), "guard phải bắt QUAN_TRI_DEVTOOL");

for (const cam of ["PVE_ACTOR_PREVIEW", "STAGING_", "TEST_MODE", "REALM_ID", "ROOM_REWARD_RETENTION_ENABLED", "QUAN_TRI_DEVTOOL", "[triggers]"]) {
  assert.ok(!prodCode.includes(cam), `prod config không được chứa ${cam}`);
}

for (const dong of ["backend/", "docs/", "claude/", ".github/", "tools/"]) {
  assert.ok(assets.split("\n").includes(dong), `.assetsignore thiếu ${dong}`);
}

console.log("prod-config: PASS");
