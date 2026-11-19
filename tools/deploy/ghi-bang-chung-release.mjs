import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LENH,
  ghiManifestNguyenTu,
  kiemManifest,
  taoManifestChuan,
  taoRegistry,
  tongKetBackend,
  tongKetPortalTap,
} from "./bang-chung-release-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const MAC_DINH = process.env.RELEASE_GATE_FILE || join(homedir(), "vltk-release-gate.json");

const stop = (msg) => {
  console.error(`STOP: ${msg}`);
  process.exit(1);
};

function thamSo(argv) {
  const out = { file: MAC_DINH };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out") out.file = argv[++i];
    else if (a === "--help" || a === "-h") out.help = true;
    else stop(`tham số không hợp lệ: ${a}`);
  }
  if (!out.file) stop("--out cần đường dẫn");
  return out;
}

function git(args) {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) stop(`git ${args.join(" ")} lỗi: ${(r.stderr || "").trim()}`);
  return r.stdout.trim();
}

function chay(ten, args, env) {
  const r = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: "utf8",
    env,
    maxBuffer: 128 << 20,
    timeout: 0,
  });
  process.stdout.write(r.stdout || "");
  process.stderr.write(r.stderr || "");
  if (r.error) stop(`${ten} không chạy được: ${r.error.message}`);
  return r;
}

const ts = thamSo(process.argv.slice(2));
if (ts.help) {
  console.log("Dùng: node tools/deploy/ghi-bang-chung-release.mjs [--out <manifest.json>]");
  process.exit(0);
}

const ban = git(["status", "--porcelain", "--untracked-files=no"]);
if (ban) stop("tracked files đang thay đổi; commit trước khi sinh bằng chứng");

const sha = git(["rev-parse", "HEAD"]);
if (!/^[0-9a-f]{40}$/.test(sha)) stop(`SHA không hợp lệ: ${sha}`);
const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
const registry = taoRegistry();

const presence = {
  pcData: existsSync(join(ROOT, "..", "server clone", "server1")),
  clientData: existsSync(join(ROOT, "..", "Client_VLTK")),
  portal: true,
};
if (!presence.pcData) stop("thiếu ../server clone/server1 — không chạy được release profile");
if (!presence.clientData) stop("thiếu ../Client_VLTK — không chạy được release profile");

const env = { ...process.env };
delete env.KNOWN_FAIL;
delete env.MIN_PASS;

console.log(`\n== backend: ${LENH.backend}`);
const backendRun = chay("backend", ["tools/chay-tat-ca-test.mjs"], env);
const backend = tongKetBackend(backendRun.stdout || "");
if (backendRun.status !== 0) stop(`backend exit ${backendRun.status}; không ghi manifest`);
if (!backend) stop("không đọc được dòng Tổng của backend; không ghi manifest");
if (backend.fail !== 0) stop(`backend có ${backend.fail} test trượt; không ghi manifest`);
if (backend.boQua === 0 || backend.skipped.length !== backend.boQua) {
  stop("backend thiếu tên skip hoặc skip không khớp; không ghi manifest");
}

const portalFiles = readdirSync(join(ROOT, "portal/test"))
  .filter((f) => f.endsWith(".test.mjs"))
  .sort()
  .map((f) => `portal/test/${f}`);
if (!portalFiles.length) stop("không có portal/test/*.test.mjs; không ghi manifest");

console.log(`\n== portal: ${LENH.portal}`);
const portalRun = chay("portal", ["--import", "./backend/test/register.mjs", "--test", "--test-reporter=tap", ...portalFiles], env);
const portal = tongKetPortalTap(portalRun.stdout || "");
if (portalRun.status !== 0) stop(`portal exit ${portalRun.status}; không ghi manifest`);
if (!portal) stop("không đọc được tổng TAP của portal; không ghi manifest");
if (portal.fail !== 0) stop(`portal có ${portal.fail} test trượt; không ghi manifest`);
if (portal.boQua !== 0) stop(`portal có ${portal.boQua} test bỏ qua; không ghi manifest`);

const node = process.version;
const manifest = taoManifestChuan({
  sha,
  branch,
  trackedClean: true,
  node,
  presence,
  registry,
  backend: {
    command: LENH.backend,
    exitCode: 0,
    pass: backend.pass,
    fail: backend.fail,
    skipped: backend.skipped,
    total: backend.total,
  },
  portal: {
    command: LENH.portal,
    exitCode: 0,
    pass: portal.pass,
    fail: portal.fail,
    skipped: [],
    total: portal.total,
  },
});

const loi = kiemManifest(manifest, { sha, registry });
if (loi.length) {
  console.error("STOP: manifest tự kiểm không đạt; không ghi file");
  for (const l of loi) console.error(`  - ${l}`);
  process.exit(1);
}

ghiManifestNguyenTu(ts.file, manifest);
console.log(`\nmanifest: ${ts.file}`);
console.log(`backend: ${backend.pass}/${backend.fail}/${backend.skipped.length} (${backend.skipped.join(", ")})`);
console.log(`portal: ${portal.pass}/${portal.fail}`);
