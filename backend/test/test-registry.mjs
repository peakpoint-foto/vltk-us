import assert from "node:assert/strict";
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BO } from "../../tools/bo-core.mjs";
import { timBash } from "../../tools/tim-bash.mjs";
import { PC_TESTS } from "../../tools/bo-pc.mjs";
import { docThayDoi, kiemRelease, kiemTestMoi } from "../../tools/test-registry-lib.mjs";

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
]);
for (const f of auditFiles) assert.ok(knownAudit.has(f), `file AUDIT mới chưa phân loại: ${f}`);

const manual = Object.entries(registry.backend).filter(([, e]) => e.label === "manual").map(([k]) => k);
assert.equal(manual.length, 3, "manual phải giữ 3 mục cần PC/media/docs");
for (const ten of manual) assert.ok(registry.backend[ten].reason, `${ten} thiếu lý do manual`);
assert.equal(registry.backend["tui-phu"]?.label, "core", "tui-phu đã pass nên phải core");
assert.ok(registry.backend.quaicung?.note?.includes("12/12"), "quaicung phải ghi chú 12/12");

const blocked = Object.entries(registry.backend).filter(([, e]) => e.label === "blocked").map(([k]) => k);
assert.equal(blocked.length, 0, "không còn test blocked");
for (const ten of blocked) assert.ok(registry.backend[ten].reason, `${ten} thiếu lý do blocked`);

assert.equal(counts["manual-server"], 2, "hai server loopback phải là manual-server");
assert.equal(counts.staging, 2, "hai mục staging phải là staging");
assert.equal(counts.workerd, 38, "workerd phải 38");
assert.equal(counts.pc, PC_TESTS.length, "pc phải khớp PC_TESTS");

const portalFiles = readdirSync(new URL("../../portal/test/", import.meta.url)).filter((f) => f.endsWith(".test.mjs"));
assert.equal(portalFiles.length, 28, "portal phải 28 file");
for (const f of portalFiles) {
  assert.equal(registry.portal[`portal/test/${f}`]?.label, "portal", `portal thiếu registry: ${f}`);
}
assert.equal(Object.keys(registry.portal).length, 28, "portal registry phải 28 mục");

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
assert.notEqual(blockedRelease.status, 0, "release không được qua với label blocked (1 khi có mục, 2 khi không còn mục)");

const wf = doc("../../.github/workflows/test.yml");
const runnerDoc = doc("../../tools/chay-test-theo-nhan.mjs");
assert.match(wf, /miniflare@4\.20260730\.0/, "workflow pin miniflare");
assert.match(wf, /esbuild@0\.24\.0/, "workflow pin esbuild");
assert.match(runnerDoc, /MINIFLARE_PIN = "4\.20260730\.0"/, "runner pin miniflare");
assert.match(runnerDoc, /ESBUILD_PIN = "0\.24\.0"/, "runner pin esbuild");

const manualRun = spawnSync(process.execPath, ["tools/chay-test-theo-nhan.mjs", "--label", "manual"], { cwd: root, encoding: "utf8" });
assert.equal(manualRun.status, 0, "manual phải SKIP");
assert.equal((manualRun.stdout.match(/^SKIP /gm) || []).length, 3, "manual phải 3 SKIP");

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

{
  const f = (ten) => ({ status: "M", file: `backend/test/${ten}.mjs` });
  const kiem = (cs, over = {}) => kiemTestMoi({ changes: cs.map(f), registry, bo: BO, pc: PC_TESTS, exists: () => true, ...over });
  const nhan = (label) => Object.entries(registry.backend).find(([, e]) => e.label === label)?.[0];
  const moiCore = nhan("core");
  const moiPc = nhan("pc");
  const reg = (backend, extra = {}) => ({ ...registry, backend, ...extra });

  assert.deepEqual(kiem([moiCore]), [], "core trong BO phải qua");
  assert.deepEqual(kiem([moiPc]), [], "pc trong BO+PC_TESTS phải qua");
  assert.deepEqual(kiem(["ui-v5-qa"]), [], "ui-v5-qa là core trong BO");
  for (const label of ["workerd", "staging", "manual-server", "manual", "blocked"]) {
    const ten = nhan(label);
    if (label === "blocked" && !ten) continue; // không còn test blocked
    assert.ok(ten && !bo.has(ten), `mẫu ${label}`);
    assert.deepEqual(kiem([ten]), [], `${label} chỉ cần đã đăng ký`);
  }
  assert.deepEqual(kiem(["register"]), [], "register là helper");
  assert.deepEqual(kiem(["phong", "smoke"]), [], "phong/smoke là special");

  let loi = kiem(["test-chua-dang-ky"]);
  assert.equal(loi.length, 1);
  assert.match(loi[0], /test-chua-dang-ky.*chưa được phân loại/);
  assert.equal(kiem(["ui-v5-chua-dang-ky"]).length, 1, "không miễn theo tên ui-v5-*");
  loi = kiem(["moi-core"], { registry: reg({ "moi-core": { label: "core" } }) });
  assert.match(loi[0] ?? "", /chưa được đăng ký trong BO/);
  loi = kiem(["moi-pc"], { registry: reg({ "moi-pc": { label: "pc" } }), bo: [...BO, "moi-pc"] });
  assert.match(loi[0] ?? "", /không khớp PC_TESTS/);
  loi = kiem([moiCore], { registry: reg({ [moiCore]: { label: "pc" } }) });
  assert.match(loi[0] ?? "", /không khớp PC_TESTS/);
  loi = kiem(["moi-wk"], { registry: reg({ "moi-wk": { label: "workerd" } }), bo: [...BO, "moi-wk"] });
  assert.match(loi[0] ?? "", /không được nằm trong BO/);
  assert.match(kiem(["moi-la"], { registry: reg({ "moi-la": { label: "khong-co" } }) })[0] ?? "", /label lạ/);
  assert.match(kiem(["moi-la"], { registry: reg({ "moi-la": {} }) })[0] ?? "", /label lạ/);
  assert.match(kiem(["moi-sp"], { registry: reg({}, { special: { "moi-sp": { label: "core" } } }) })[0] ?? "", /special không hợp lệ/);
  assert.match(kiem(["con/long"])[0] ?? "", /trực tiếp/, "test lồng thư mục phải fail");
  assert.equal(kiemTestMoi({ changes: [f(moiCore)], registry: null, bo: BO, pc: PC_TESTS, exists: () => true }).length, 1, "registry hỏng");
  assert.equal(kiemTestMoi({ changes: [f(moiCore)], registry: {}, bo: BO, pc: PC_TESTS, exists: () => true }).length, 1, "registry thiếu backend");
  assert.deepEqual(kiemTestMoi({ changes: [{ status: "D", file: "backend/test/da xoa.mjs" }], registry, bo: BO, pc: PC_TESTS, exists: () => false }), [], "D bị bỏ qua tường minh");
  loi = kiemTestMoi({ changes: [f(moiCore)], registry, bo: BO, pc: PC_TESTS, exists: () => false });
  assert.equal(loi.length, 1, "không phải D mà file thiếu phải fail-closed");
  assert.match(loi[0], /không tồn tại/);
  assert.deepEqual(docThayDoi(""), []);
  assert.deepEqual(docThayDoi("M\0backend/test/a b.mjs\0D\0backend/test/\"x\".mjs\0"), [
    { status: "M", file: "backend/test/a b.mjs" },
    { status: "D", file: "backend/test/\"x\".mjs" },
  ]);
  for (const xau of ["M\0a.mjs", "M\0", "M\0a.mjs\0D", "\0a.mjs\0", "Mx\0a.mjs\0"]) assert.throws(() => docThayDoi(xau), /git diff -z/, JSON.stringify(xau));

  const buoc = wf.match(/- name: Test mới phải được đăng ký theo test-registry\n(?: {8}.*\n)*? {8}run: \|\n((?: {10}.*\n)+)/);
  assert.ok(buoc, "không tìm thấy bước kiểm test mới trong workflow");
  const kichBan = buoc[1].replace(/^ {10}/gm, "");
  assert.match(kichBan, /test-registry-lib\.mjs --diff "origin\/\$\{BASE_REF\}\.\.\.HEAD"/);
  assert.ok(!kichBan.includes("${{"), "run không được nội suy ${{ }} trực tiếp (shell injection)");
  assert.match(buoc[0], /\n {8}env:\n {10}BASE_REF: \$\{\{ github\.base_ref \}\}\n/, "BASE_REF phải truyền qua env của bước");

  const git = (cwd, ...a) => {
    const r = spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...a], { cwd, encoding: "utf8" });
    assert.equal(r.status, 0, `git ${a.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const ghi = (repo, rel, nd = "export {};\n") => {
    mkdirSync(dirname(join(repo, rel)), { recursive: true });
    writeFileSync(join(repo, rel), nd);
  };
  const kich = (nenTep, hanhDong) => {
    const repo = mkdtempSync(join(tmpdir(), "kiem-moi-"));
    git(repo, "init", "-q", "-b", "main");
    for (const t of ["bo-core.mjs", "bo-pc.mjs", "test-registry-lib.mjs", "test-registry.json"]) {
      mkdirSync(join(repo, "tools"), { recursive: true });
      copyFileSync(new URL(`../../tools/${t}`, import.meta.url), join(repo, "tools", t));
    }
    for (const t of nenTep) ghi(repo, t);
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "nen");
    git(repo, "update-ref", "refs/remotes/origin/main", "HEAD");
    hanhDong(repo);
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "--allow-empty", "-m", "dau");
    return repo;
  };
  const bash = timBash("bash");
  const chayBuoc = (repo, base = "main") =>
    spawnSync(bash, ["-c", kichBan], { cwd: repo, encoding: "utf8", env: { ...process.env, BASE_REF: base } });
  const tenTest = (ten) => `backend/test/${ten}.mjs`;
  const donDep = (repo) => {
    try {
      for (const p of readdirSync(repo, { recursive: true })) {
        try {
          const f = join(repo, p);
          if (lstatSync(f).isFile()) chmodSync(f, 0o666);
        } catch {}
      }
    } catch {}
    rmSync(repo, { recursive: true, force: true });
  };
  {
    const repo = mkdtempSync(join(tmpdir(), "don-dep-"));
    const ngoai = mkdtempSync(join(tmpdir(), "don-dep-ngoai-"));
    try {
      mkdirSync(join(repo, "a/b"), { recursive: true });
      writeFileSync(join(repo, "a/b/ro.txt"), "x");
      chmodSync(join(repo, "a/b/ro.txt"), 0o444);
      writeFileSync(join(ngoai, "giu.txt"), "y");
      chmodSync(join(ngoai, "giu.txt"), 0o444);
      let coLink = true;
      try { symlinkSync(join(ngoai, "giu.txt"), join(repo, "a/link.txt")); } catch { coLink = false; }
      donDep(repo);
      assert.equal(existsSync(repo), false, "cleanup phải xóa được cả file read-only lồng nhau");
      if (coLink) assert.equal(statSync(join(ngoai, "giu.txt")).mode & 0o777 & 0o222, 0, "cleanup không được chmod xuyên symlink");
    } finally {
      rmSync(ngoai, { recursive: true, force: true });
      rmSync(repo, { recursive: true, force: true });
    }
  }
  const thu = (nenTep, hanhDong, kiemTra, base) => {
    const repo = kich(nenTep, hanhDong);
    try {
      kiemTra(chayBuoc(repo, base), repo);
    } finally {
      donDep(repo);
    }
  };
  const them = (...tep) => (repo) => tep.forEach((t) => ghi(repo, t));
  const xoa = (...tep) => (repo) => tep.forEach((t) => rmSync(join(repo, t)));
  const caseNguoc = [
    ["tên có khoảng trắng", tenTest("co khoang trang"), /co khoang trang/],
    ["tên bị C-quote", tenTest("tên-é-\u00fa"), /tên-é-ú/],
    ["nested có khoảng trắng", "backend/test/thu muc con/x.mjs", /trực tiếp/],
    ["nested tên thường", "backend/test/sub/x.mjs", /trực tiếp/],
    ["chưa đăng ký", tenTest("test-chua-dang-ky"), /chưa được phân loại/],
  ];
  for (const [mota, rel, mau] of caseNguoc) {
    thu([], them(rel), (r) => {
      assert.equal(r.status, 1, `${mota}: phải fail-closed\n${r.stdout}${r.stderr}`);
      assert.match(r.stderr, mau, mota);
    });
  }
  thu([], them(tenTest(moiCore)), (r) => assert.equal(r.status, 0, `core đã đăng ký phải qua\n${r.stdout}${r.stderr}`));
  const daXoa = [tenTest(moiCore), tenTest("xoa khoang trang"), tenTest("tên-é"), "backend/test/sub/y.mjs"];
  thu(daXoa, xoa(...daXoa), (r) => assert.equal(r.status, 0, `file bị xóa phải bị bỏ qua tường minh\n${r.stdout}${r.stderr}`));
  thu(daXoa, (repo) => { xoa(...daXoa)(repo); them(tenTest("co khoang trang"))(repo); }, (r) => {
    assert.equal(r.status, 1, "xóa + thêm tên lạ: file thêm vẫn phải bị bắt");
    assert.match(r.stderr, /co khoang trang/);
  });
  thu([], them(tenTest(moiCore)), (r) => {
    assert.equal(r.status, 1, `diff lỗi phải fail-closed\n${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /git diff .*lỗi/);
  }, "nhanh-khong-co");
  for (const base of ["x$(touch pwned)", "x`touch pwned`", "x;touch pwned;"]) {
    thu([], them(tenTest(moiCore)), (r, repo) => {
      assert.equal(existsSync(join(repo, "pwned")), false, `base ref không được thực thi shell: ${base}`);
      assert.equal(r.status, 1, `base ref lạ phải fail-closed: ${base}\n${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /git diff .*lỗi/);
    }, base);
  }
  thu([], () => {}, (r, repo) => {
    assert.equal(r.status, 0, "không đổi gì thì qua");
    const cli = (...a) => spawnSync(process.execPath, [join(repo, "tools/test-registry-lib.mjs"), ...a], { cwd: repo, encoding: "utf8" });
    assert.equal(cli("--diff", "--output=x").status, 1, "range bắt đầu bằng - bị từ chối");
    assert.equal(cli(tenTest(moiCore)).status, 2, "cách gọi cũ (danh sách file) bị từ chối");
    assert.equal(cli().status, 2);
  });
}

console.log(`test-registry: PASS (BO ${BO.length}, core ${counts.core}, PC ${counts.pc}, workerd ${counts.workerd}, staging ${counts.staging}, manual-server ${counts["manual-server"]}, manual ${counts.manual}, blocked ${counts.blocked}, portal ${portalFiles.length})`);
