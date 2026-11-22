import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BO } from "../../tools/bo-core.mjs";
import { PC_TESTS } from "../../tools/bo-pc.mjs";
import { kiemRelease } from "../../tools/test-registry-lib.mjs";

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
// Helper thuần (không phải test) khai trong registry.helpers, ví dụ loader hoặc wrapper miniflare.
const helperNames = new Set(Object.keys(registry.helpers || {})
  .map((p) => p.replace(/^backend\/test\//, "").replace(/\.mjs$/, "")));
const bo = new Set(BO);
const pc = new Set(PC_TESTS);
const labels = new Set(["core", "pc", "workerd", "staging", "manual-server", "manual", "blocked"]);
const counts = {};
for (const [ten, e] of Object.entries(registry.backend)) {
  assert.ok(fileSet.has(ten), `registry có mục không còn file: ${ten}`);
  assert.ok(labels.has(e.label), `label lạ ${ten}: ${e.label}`);
  counts[e.label] = (counts[e.label] || 0) + 1;
  if (e.label === "manual" || e.label === "staging" || e.label === "manual-server" || e.label === "blocked") {
    assert.ok(typeof e.reason === "string" && e.reason.length > 0, `${ten} thiếu reason`);
  }
  if (e.label === "pc") assert.deepEqual(e.requires, ["server clone/server1"], `${ten} thiếu requires`);
}
for (const ten of files) assert.ok(registry.backend[ten] || helperNames.has(ten), `file chưa được phân loại: ${ten}`);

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
    const src = readFileSync(new URL(`./${t}.mjs`, import.meta.url), "utf8");
    // 5 test chuyển sang `miniflare-runtime.mjs` nên không còn chuỗi AUDIT_TOOL_MODULES trong file.
    return src.includes("AUDIT_TOOL_MODULES") || src.includes("miniflare-runtime.mjs");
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

for (const [label, names] of Object.entries(registry.runtime)) {
  const actual = Object.entries(registry.backend).filter(([, e]) => e.label === label).map(([k]) => k).sort();
  assert.deepEqual([...names].sort(), actual, `runtime.${label} phải khớp label`);
  for (const ten of names) assert.equal(registry.backend[ten]?.label, label, `${ten} sai label ${label}`);
}
const auditFiles = files.filter((f) => {
  if (f === "test-registry" || helperNames.has(f)) return false;
  try {
    return readFileSync(new URL(`./${f}.mjs`, import.meta.url), "utf8").includes("AUDIT_TOOL_MODULES");
  } catch {
    return false;
  }
});
const knownAudit = new Set([
  ...registry.runtime.workerd,
  ...registry.runtime.staging,
  ...registry.runtime["manual-server"],
  ...registry.runtime.manual,
]);
for (const f of auditFiles) assert.ok(knownAudit.has(f), `file AUDIT mới chưa phân loại: ${f}`);

const manual = Object.entries(registry.backend).filter(([, e]) => e.label === "manual").map(([k]) => k);
assert.equal(manual.length, 5, "manual phải giữ 3 mục cần PC/media/docs + 2 fixture Playwright toi-two-tab");
for (const ten of manual) assert.ok(registry.backend[ten].reason, `${ten} thiếu lý do manual`);
assert.equal(registry.backend["tui-phu"]?.label, "core", "tui-phu đã pass nên phải core");
assert.ok(registry.backend.quaicung?.note?.includes("12/12"), "quaicung phải ghi chú 12/12");

const blocked = Object.entries(registry.backend).filter(([, e]) => e.label === "blocked").map(([k]) => k);
assert.equal(blocked.length, 4, "blocked phải giữ 4 mục fail cụ thể");
for (const ten of blocked) assert.ok(registry.backend[ten].reason, `${ten} thiếu lý do blocked`);

assert.equal(counts["manual-server"], 2, "hai server loopback phải là manual-server");
assert.equal(counts.staging, 2, "hai mục staging phải là staging");
assert.equal(counts.workerd, 38, "workerd phải 38");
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

assert.equal(kiemRelease({ pcData: true, clientData: true, label: "core" }), true);
assert.throws(() => kiemRelease({ pcData: false, clientData: true, label: "core" }), /server clone/);
assert.throws(() => kiemRelease({ pcData: true, clientData: false, label: "pc" }), /Client_VLTK/);
assert.throws(() => kiemRelease({ pcData: true, clientData: true, label: "blocked" }), /blocked/);
assert.throws(() => kiemRelease({ pcData: true, clientData: true, label: "manual" }), /manual/);
assert.equal(kiemRelease({ pcData: false, clientData: false, label: "workerd" }), true);

assert.ok(bo.has("asset-gate") && bo.has("asset-hook-order") && bo.has("go-release-proof") && bo.has("test-registry"), "BO thiếu test công cụ mới");
const list = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--list"], { cwd: root, encoding: "utf8" });
assert.equal(list.status, 0, "runner --list phải chạy");
const info = JSON.parse(list.stdout);
assert.equal(info.counts.core, BO.length - PC_TESTS.length, "runner core khớp BO-PC");
assert.equal(info.portal, portalFiles.length, "runner portal khớp");

const badProfile = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--profile", "khong-co"], { cwd: root, encoding: "utf8" });
assert.equal(badProfile.status, 2, "profile lạ phải bị từ chối");
const emptyProfile = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label=blocked", "--profile="], { cwd: root, encoding: "utf8" });
assert.equal(emptyProfile.status, 2, "profile rỗng phải bị từ chối");
const listExtra = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--list", "extra"], { cwd: root, encoding: "utf8" });
assert.equal(listExtra.status, 2, "--list không được nuốt token");
const dup = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--profile=release", "--profile=default"], { cwd: root, encoding: "utf8" });
assert.equal(dup.status, 2, "tham số lặp phải bị từ chối");
const emptyBool = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label=workerd", "--require-env="], { cwd: root, encoding: "utf8" });
assert.equal(emptyBool.status, 2, "boolean rỗng phải bị từ chối");
const emptyList = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--list="], { cwd: root, encoding: "utf8" });
assert.equal(emptyList.status, 2, "--list= rỗng phải bị từ chối");

const noEnv = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label", "workerd", "--require-env"], {
  cwd: root, encoding: "utf8", env: { ...process.env, AUDIT_TOOL_MODULES: "" },
});
assert.equal(noEnv.status, 1, "workerd --require-env thiếu env phải fail");
const noEnvEq = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label=workerd", "--require-env=1"], {
  cwd: root, encoding: "utf8", env: { ...process.env, AUDIT_TOOL_MODULES: "" },
});
assert.equal(noEnvEq.status, 1, "--flag=value phải được parse");
const la = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--khong-co"], { cwd: root, encoding: "utf8" });
assert.equal(la.status, 2, "tham số lạ phải bị từ chối");
const blockedRelease = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label=blocked", "--profile=release"], { cwd: root, encoding: "utf8" });
assert.equal(blockedRelease.status, 1, "release không được bỏ qua blocked");

const wf = doc("../../.github/workflows/test.yml");
const runnerDoc = doc("../../tools/chay-test-theo-nhan.mjs");
assert.match(wf, /miniflare@3\.20241106\.2/, "workflow pin miniflare");
assert.match(wf, /esbuild@0\.24\.0/, "workflow pin esbuild");
assert.match(runnerDoc, /MINIFLARE_PIN = "3\.20241106\.2"/, "runner pin miniflare");
assert.match(runnerDoc, /ESBUILD_PIN = "0\.24\.0"/, "runner pin esbuild");

const manualRun = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label", "manual"], { cwd: root, encoding: "utf8" });
assert.equal(manualRun.status, 0, "manual phải SKIP");
assert.equal((manualRun.stdout.match(/^SKIP /gm) || []).length, 5, "manual phải 5 SKIP");

const khu = mkdtempSync(join(tmpdir(), "s02-release-"));
const repo = join(khu, "repo");
mkdirSync(join(repo, "tools"), { recursive: true });
copyFileSync(new URL("../../tools/chay-test-theo-nhan.mjs", import.meta.url), join(repo, "tools/chay-test-theo-nhan.mjs"));
copyFileSync(new URL("../../tools/test-registry-lib.mjs", import.meta.url), join(repo, "tools/test-registry-lib.mjs"));
copyFileSync(new URL("../../tools/test-registry.json", import.meta.url), join(repo, "tools/test-registry.json"));
const runner = join(repo, "tools/chay-test-theo-nhan.mjs");
let fake = spawnSync(process.execPath, [runner, "--label", "core", "--profile", "release"], { cwd: repo, encoding: "utf8" });
assert.equal(fake.status, 1, "release thiếu PC phải fail");
assert.match(fake.stderr, /server clone/);
mkdirSync(join(khu, "server clone", "server1"), { recursive: true });
fake = spawnSync(process.execPath, [runner, "--label", "core", "--profile", "release"], { cwd: repo, encoding: "utf8" });
assert.equal(fake.status, 1, "release thiếu Client phải fail");
assert.match(fake.stderr, /Client_VLTK/);
rmSync(khu, { recursive: true, force: true });

const khu2 = mkdtempSync(join(tmpdir(), "s02-release-ok-"));
const repo2 = join(khu2, "repo");
mkdirSync(join(repo2, "tools"), { recursive: true });
mkdirSync(join(repo2, "backend/test"), { recursive: true });
copyFileSync(new URL("../../tools/chay-test-theo-nhan.mjs", import.meta.url), join(repo2, "tools/chay-test-theo-nhan.mjs"));
copyFileSync(new URL("../../tools/test-registry-lib.mjs", import.meta.url), join(repo2, "tools/test-registry-lib.mjs"));
copyFileSync(new URL("./register.mjs", import.meta.url), join(repo2, "backend/test/register.mjs"));
copyFileSync(new URL("./loader.mjs", import.meta.url), join(repo2, "backend/test/loader.mjs"));
writeFileSync(join(repo2, "tools/test-registry.json"), JSON.stringify({
  version: 1,
  labels: { core: "core" },
  backend: { dummy: { label: "core" } },
  portal: {},
}));
writeFileSync(join(repo2, "backend/test/dummy.mjs"), 'console.log("dummy ok");\n');
mkdirSync(join(khu2, "server clone", "server1"), { recursive: true });
mkdirSync(join(khu2, "Client_VLTK"), { recursive: true });
const fakeOk = spawnSync(process.execPath, [join(repo2, "tools/chay-test-theo-nhan.mjs"), "--label=core", "--profile=release"], { cwd: repo2, encoding: "utf8" });
assert.equal(fakeOk.status, 0, "release đủ fixture + dummy core phải pass: " + fakeOk.stdout + fakeOk.stderr);
assert.match(fakeOk.stdout, /PASS dummy/);
rmSync(khu2, { recursive: true, force: true });

console.log(`test-registry: PASS (BO ${BO.length}, core ${counts.core}, PC ${counts.pc}, workerd ${counts.workerd}, staging ${counts.staging}, manual-server ${counts["manual-server"]}, manual ${counts.manual}, blocked ${counts.blocked}, portal ${portalFiles.length})`);
