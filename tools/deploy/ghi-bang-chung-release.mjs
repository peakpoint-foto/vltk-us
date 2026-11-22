import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LENH,
  dsPortal,
  docKhoaManifest,
  ghiManifestNguyenTu,
  kiemManifest,
  kyManifest,
  taoManifestChuan,
  taoRegistry,
  tongKetBackend,
  tongKetPortalTap,
} from "./bang-chung-release-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const MAC_DINH = process.env.RELEASE_GATE_FILE || join(homedir(), "vltk-release-gate.json");
const KHOA_MAC_DINH = process.env.RELEASE_GATE_KEY || join(homedir(), ".vltk-release-gate.key");

let khu = null;

const stop = (msg) => {
  throw new Error(msg);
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

function chay(ten, args, env, cwd) {
  const r = spawnSync(process.execPath, args, {
    cwd,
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

async function main() {
  const ts = thamSo(process.argv.slice(2));
  if (ts.help) {
    console.log("Dùng: node tools/deploy/ghi-bang-chung-release.mjs [--out <manifest.json>]");
    return;
  }

  const ban = git(["status", "--porcelain", "--untracked-files=no"]);
  if (ban) stop("tracked files đang thay đổi; commit trước khi sinh bằng chứng");

  const sha = git(["rev-parse", "HEAD"]);
  if (!/^[0-9a-f]{40}$/.test(sha)) stop(`SHA không hợp lệ: ${sha}`);
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);

  const pcGoc = join(ROOT, "..", "server clone");
  const clientGoc = join(ROOT, "..", "Client_VLTK");
  if (!existsSync(join(pcGoc, "server1"))) stop("thiếu ../server clone/server1 — không chạy được release profile");
  if (!existsSync(clientGoc)) stop("thiếu ../Client_VLTK — không chạy được release profile");

  khu = mkdtempSync(join(tmpdir(), "vltk-release-gate-"));
  const snap = join(khu, "repo");
  mkdirSync(snap);
  const archive = spawnSync("bash", [
    "-c",
    'set -o pipefail; git archive "$1" | tar -x -C "$2"',
    "_",
    sha,
    snap,
  ], { cwd: ROOT, encoding: "utf8" });
  if (archive.status !== 0) stop(`git archive ${sha} lỗi: ${(archive.stderr || "").trim()}`);
  symlinkSync(pcGoc, join(khu, "server clone"));
  symlinkSync(clientGoc, join(khu, "Client_VLTK"));

  const { BO } = await import(pathToFileURL(join(snap, "tools/bo-core.mjs")).href);
  const { PC_TESTS } = await import(pathToFileURL(join(snap, "tools/bo-pc.mjs")).href);
  const registry = taoRegistry(BO, PC_TESTS);
  const portalFiles = dsPortal(snap);
  if (!portalFiles.length) stop("không có portal/test/*.test.mjs trong snapshot; không ghi manifest");
  const presence = {
    pcData: existsSync(join(pcGoc, "server1")),
    clientData: existsSync(clientGoc),
    portal: portalFiles.length > 0,
  };

  const env = { ...process.env };
  delete env.KNOWN_FAIL;
  delete env.MIN_PASS;
  delete env.RELEASE_GATE_KEY;

  console.log(`\n== backend: ${LENH.backend} (snapshot ${sha})`);
  const backendRun = chay("backend", ["tools/chay-tat-ca-test.mjs"], env, snap);
  const backend = tongKetBackend(backendRun.stdout || "");
  if (backendRun.status !== 0) stop(`backend exit ${backendRun.status}; không ghi manifest`);
  if (!backend) stop("không đọc được dòng Tổng của backend; không ghi manifest");
  if (backend.fail !== 0) stop(`backend có ${backend.fail} test trượt; không ghi manifest`);
  if (backend.boQua === 0 || backend.skipped.length !== backend.boQua) {
    stop("backend thiếu tên skip hoặc skip không khớp; không ghi manifest");
  }

  const portalCommand = LENH.portal(portalFiles);
  console.log(`\n== portal: ${portalCommand}`);
  const portalRun = chay("portal", ["--import", "./backend/test/register.mjs", "--test", "--test-reporter=tap", ...portalFiles], env, snap);
  const portal = tongKetPortalTap(portalRun.stdout || "");
  if (portalRun.status !== 0) stop(`portal exit ${portalRun.status}; không ghi manifest`);
  if (!portal) stop("không đọc được tổng TAP của portal; không ghi manifest");
  if (portal.fail !== 0) stop(`portal có ${portal.fail} test trượt; không ghi manifest`);
  if (portal.boQua !== 0) stop(`portal có ${portal.boQua} test bỏ qua; không ghi manifest`);

  const shaSau = git(["rev-parse", "HEAD"]);
  const banSau = git(["status", "--porcelain", "--untracked-files=no"]);
  if (shaSau !== sha || banSau) stop("HEAD hoặc tracked tree thay đổi trong lúc chạy; không ghi manifest");

  const key = docKhoaManifest(KHOA_MAC_DINH, { tao: true });
  const manifest = kyManifest(taoManifestChuan({
    sha,
    branch,
    trackedClean: true,
    node: process.version,
    presence,
    registry,
    backend: {
      command: LENH.backend,
      exitCode: backendRun.status,
      pass: backend.pass,
      fail: backend.fail,
      skipped: backend.skipped,
      total: backend.total,
    },
    portal: {
      command: portalCommand,
      exitCode: portalRun.status,
      pass: portal.pass,
      fail: portal.fail,
      skipped: [],
      total: portal.total,
    },
  }), key);

  const loi = kiemManifest(manifest, { sha, registry, portalFiles, key });
  if (loi.length) {
    for (const l of loi) console.error(`  - ${l}`);
    stop("manifest tự kiểm không đạt; không ghi file");
  }

  ghiManifestNguyenTu(ts.file, manifest);
  console.log(`\nmanifest: ${ts.file}`);
  console.log(`khóa manifest: ${KHOA_MAC_DINH}`);
  console.log(`backend: ${backend.pass}/${backend.fail}/${backend.skipped.length} (${backend.skipped.join(", ")})`);
  console.log(`portal: ${portal.pass}/${portal.fail}`);
}

main()
  .catch((e) => {
    console.error(`STOP: ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    if (khu) rmSync(khu, { recursive: true, force: true });
  });
