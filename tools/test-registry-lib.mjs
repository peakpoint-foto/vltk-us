import { spawnSync } from "node:child_process";
import { readFileSync, statSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const THU_MUC_TEST = "backend/test/";

export function kiemRelease({ pcData, clientData, label = "core" }) {
  if (label === "blocked") throw new Error("release: còn test blocked");
  if (["manual", "staging", "manual-server"].includes(label)) {
    throw new Error(`release: label ${label} chưa tự động`);
  }
  if (!["core", "pc", "portal"].includes(label)) return true;
  if (!pcData) throw new Error("release: thiếu server clone/server1");
  if (!clientData) throw new Error("release: thiếu Client_VLTK");
  return true;
}

export function docThayDoi(out) {
  const phan = out.split("\0");
  if (phan.pop() !== "") throw new Error("git diff -z: đầu ra không kết thúc bằng NUL");
  if (phan.length % 2) throw new Error("git diff -z: số trường lẻ");
  const changes = [];
  for (let i = 0; i < phan.length; i += 2) {
    const status = phan[i];
    const file = phan[i + 1];
    if (!/^[A-Z]$/.test(status) || !file) throw new Error(`git diff -z: bản ghi lạ (${JSON.stringify(status)}, ${JSON.stringify(file)})`);
    changes.push({ status, file });
  }
  return changes;
}

export function layThayDoi(range, cwd = ROOT) {
  if (typeof range !== "string" || !range || range.startsWith("-")) throw new Error(`range git không hợp lệ: ${JSON.stringify(range)}`);
  const r = spawnSync("git", ["diff", "-z", "--name-status", "--no-renames", range, "--", `${THU_MUC_TEST}*.mjs`], {
    cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
  });
  if (r.error) throw new Error(`không chạy được git: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`git diff ${range} lỗi (exit ${r.status}): ${String(r.stderr).trim()}`);
  return docThayDoi(r.stdout);
}

export function kiemTestMoi({ changes, registry, bo, pc, exists }) {
  const loi = [];
  if (!registry || typeof registry !== "object" || !registry.backend || typeof registry.backend !== "object") {
    return ["test-registry.json không hợp lệ: thiếu backend"];
  }
  const labels = registry.labels && typeof registry.labels === "object" ? registry.labels : {};
  const boSet = new Set(bo);
  const pcSet = new Set(pc);
  for (const { status, file: f } of changes) {
    if (status === "D") continue;
    if (!exists(f)) {
      loi.push(`${JSON.stringify(f)}: git báo ${status} nhưng file không tồn tại`);
      continue;
    }
    const ten = basename(f, ".mjs");
    if (f !== `${THU_MUC_TEST}${ten}.mjs`) {
      loi.push(`${JSON.stringify(f)}: test phải nằm trực tiếp trong ${THU_MUC_TEST}`);
      continue;
    }
    if (registry.helpers?.[f]?.label === "helper") continue;
    const e = registry.special?.[ten] ?? registry.backend[ten];
    if (!e) {
      loi.push(`${JSON.stringify(ten)} chưa được phân loại trong tools/test-registry.json`);
      continue;
    }
    if (registry.special?.[ten]) {
      if (e.label !== "special") loi.push(`${ten}: label special không hợp lệ (${e.label})`);
      continue;
    }
    if (typeof e.label !== "string" || !Object.hasOwn(labels, e.label)) {
      loi.push(`${ten}: label lạ trong registry (${e.label})`);
      continue;
    }
    if (e.label === "core" || e.label === "pc") {
      if (!boSet.has(ten)) loi.push(`${ten} (label ${e.label}) chưa được đăng ký trong BO của tools/bo-core.mjs`);
      else if (pcSet.has(ten) !== (e.label === "pc")) loi.push(`${ten}: label ${e.label} không khớp PC_TESTS`);
      continue;
    }
    if (boSet.has(ten)) loi.push(`${ten}: label ${e.label} không được nằm trong BO mặc định`);
  }
  return loi;
}

async function chayCli(argv) {
  if (argv.length !== 2 || argv[0] !== "--diff") {
    console.error("cách dùng: node tools/test-registry-lib.mjs --diff <range-git>");
    return 2;
  }
  try {
    const registry = JSON.parse(readFileSync(join(ROOT, "tools/test-registry.json"), "utf8"));
    const { BO } = await import("./bo-core.mjs");
    const { PC_TESTS } = await import("./bo-pc.mjs");
    const changes = layThayDoi(argv[1]);
    if (!changes.length) {
      console.log("không có test mới");
      return 0;
    }
    const exists = (f) => {
      try {
        return statSync(join(ROOT, f)).isFile();
      } catch {
        return false;
      }
    };
    const loi = kiemTestMoi({ changes, registry, bo: BO, pc: PC_TESTS, exists });
    for (const l of loi) console.error(`::error::${l}`);
    return loi.length ? 1 : 0;
  } catch (err) {
    console.error(`::error::kiểm test mới thất bại: ${err.message}`);
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = await chayCli(process.argv.slice(2));
}
