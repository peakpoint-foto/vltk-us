import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { BO } from "../../tools/bo-core.mjs";
import { PC_TESTS } from "../../tools/bo-pc.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const doc = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const registry = JSON.parse(doc("../../tools/test-registry.json"));

assert.equal(registry.version, 1, "registry version");
assert.ok(registry.labels && typeof registry.labels === "object", "registry labels");
assert.ok(registry.backend && typeof registry.backend === "object", "registry backend");
assert.ok(registry.portal && typeof registry.portal === "object", "registry portal");

const files = readdirSync(new URL("./", import.meta.url))
  .filter((f) => f.endsWith(".mjs") && f !== "register.mjs")
  .map((f) => f.slice(0, -4));
const fileSet = new Set(files);
const bo = new Set(BO);
const pc = new Set(PC_TESTS);
const labels = new Set(["core", "pc", "workerd", "staging", "manual-server", "manual"]);
const counts = {};
for (const [ten, e] of Object.entries(registry.backend)) {
  assert.ok(fileSet.has(ten), `registry có mục không còn file: ${ten}`);
  assert.ok(labels.has(e.label), `label lạ ${ten}: ${e.label}`);
  counts[e.label] = (counts[e.label] || 0) + 1;
  if (e.label === "manual" || e.label === "staging" || e.label === "manual-server") {
    assert.ok(typeof e.reason === "string" && e.reason.length > 0, `${ten} thiếu reason`);
  }
  if (e.label === "pc") assert.deepEqual(e.requires, ["server clone/server1"], `${ten} thiếu requires`);
}
for (const ten of files) assert.ok(registry.backend[ten], `file chưa được phân loại: ${ten}`);

for (const ten of bo) {
  const e = registry.backend[ten];
  assert.ok(e, `BO thiếu registry: ${ten}`);
  assert.equal(e.label, pc.has(ten) ? "pc" : "core", `${ten} label không khớp BO/PC`);
}
for (const ten of pc) {
  assert.equal(registry.backend[ten]?.label, "pc", `PC thiếu label pc: ${ten}`);
}
assert.equal(counts.core, BO.length - PC_TESTS.length, "core phải bằng BO - PC");

const audit = doc("../../claude/test-ngoai-cam-20261117.txt")
  .split("\n")
  .map((l) => l.split(" | ")[0].trim())
  .filter((t) => t && !t.startsWith("#") && t.includes("-"));
const runtime = audit.filter((t) => {
  try {
    return readFileSync(new URL(`./${t}.mjs`, import.meta.url), "utf8").includes("AUDIT_TOOL_MODULES");
  } catch {
    return false;
  }
});
assert.equal(runtime.length, 42, "runtime list phải giữ 42");
for (const ten of runtime) {
  assert.ok(["workerd", "staging", "manual-server"].includes(registry.backend[ten]?.label), `runtime chưa phân loại: ${ten}`);
  assert.ok(!bo.has(ten), `runtime không được nằm trong BO mặc định: ${ten}`);
}
assert.equal(counts.workerd + counts.staging + counts["manual-server"], runtime.length, "runtime phải phủ đủ workerd/staging/manual-server");

const manual = Object.entries(registry.backend).filter(([, e]) => e.label === "manual").map(([k]) => k);
assert.equal(manual.length, 9, "manual phải giữ 9 mục ngoài BO/runtime");
assert.ok(manual.includes("tui-phu"), "tui-phu phải được phân loại manual");
for (const ten of manual) assert.ok(registry.backend[ten].reason, `${ten} thiếu lý do manual`);

assert.equal(counts["manual-server"], 2, "hai server loopback phải là manual-server");
assert.equal(counts.staging, 3, "ba mục staging phải là staging");
assert.equal(counts.pc, PC_TESTS.length, "pc phải khớp PC_TESTS");

const portalFiles = readdirSync(new URL("../../portal/test/", import.meta.url)).filter((f) => f.endsWith(".test.mjs"));
assert.equal(portalFiles.length, 27, "portal phải 27 file");
for (const f of portalFiles) {
  assert.equal(registry.portal[`portal/test/${f}`]?.label, "portal", `portal thiếu registry: ${f}`);
}
assert.equal(Object.keys(registry.portal).length, 27, "portal registry phải 27 mục");

assert.equal(registry.helpers?.["backend/test/register.mjs"]?.label, "helper", "register phải là helper");
for (const ten of ["phong", "smoke"]) {
  assert.equal(registry.special?.[ten]?.label, "special", `${ten} phải special`);
}

const ci = doc("../../tools/chay-test-ci.mjs");
assert.match(ci, /const KNOWN = "";/, "KNOWN_FAIL mặc định phải rỗng");

function kiemRelease({ pcData, clientData }) {
  if (!pcData) throw new Error("release: thiếu server clone/server1");
  if (!clientData) throw new Error("release: thiếu Client_VLTK");
  return true;
}
assert.equal(kiemRelease({ pcData: true, clientData: true }), true);
assert.throws(() => kiemRelease({ pcData: false, clientData: true }), /server clone/);
assert.throws(() => kiemRelease({ pcData: true, clientData: false }), /Client_VLTK/);

assert.ok(bo.has("asset-gate") && bo.has("asset-hook-order") && bo.has("go-release-proof") && bo.has("test-registry"), "BO thiếu test công cụ mới");
const list = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--list"], { cwd: root, encoding: "utf8" });
assert.equal(list.status, 0, "runner --list phải chạy");
const info = JSON.parse(list.stdout);
assert.equal(info.counts.core, BO.length - PC_TESTS.length, "runner core khớp BO-PC");
assert.equal(info.portal, portalFiles.length, "runner portal khớp");
console.log(`test-registry: PASS (BO ${BO.length}, core ${counts.core}, PC ${counts.pc}, workerd ${counts.workerd}, staging ${counts.staging}, manual-server ${counts["manual-server"]}, manual ${counts.manual}, portal ${portalFiles.length})`);
