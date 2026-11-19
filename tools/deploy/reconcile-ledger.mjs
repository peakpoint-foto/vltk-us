import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const WRANGLER = "npx";
const WRANGLER_ARGS = ["--yes", "wrangler@4.162.0"];

export function soSanh(local, remote) {
  const co = new Set(remote);
  const thieu = local.filter((n) => !co.has(n));
  const la = remote.filter((n) => !local.includes(n));
  return { thieu, la };
}

function wrangler(extra) {
  const r = spawnSync(WRANGLER, [...WRANGLER_ARGS, ...extra], { cwd: ROOT, encoding: "utf8", maxBuffer: 32 << 20 });
  if (r.status !== 0) {
    console.error(r.stdout || "");
    console.error(r.stderr || "");
    throw new Error(`wrangler exit ${r.status}`);
  }
  return r.stdout || "";
}

function docD1(config, d1) {
  const out = wrangler(["d1", "execute", d1, "--remote", "--config", config, "--json", "--command", "SELECT name FROM d1_migrations ORDER BY id"]);
  const lines = out.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trimStart().startsWith("["));
  if (start < 0) throw new Error("không thấy JSON từ wrangler d1 execute");
  const rows = JSON.parse(lines.slice(start).join("\n"));
  return rows.find((x) => Array.isArray(x?.results))?.results?.map((r) => r.name).filter(Boolean) || [];
}

const args = process.argv.slice(2);
const value = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const config = value("config", "backend/wrangler.toml");
const d1 = value("d1", "vltk-web");
const dir = value("dir", "portal/migrations");
const apply = args.includes("--apply");
const yes = args.includes("--yes");
const stamp = value("stamp", "").split(",").map((s) => s.trim()).filter(Boolean);

const local = readdirSync(resolve(ROOT, dir)).filter((n) => n.endsWith(".sql")).sort();
const remote = docD1(config, d1);
const { thieu, la } = soSanh(local, remote);

console.log(`local=${local.length} remote=${remote.length}`);
console.log("thiếu trong d1_migrations:");
for (const n of thieu) console.log(`  - ${n}`);
console.log("có trong D1 nhưng không có file local:");
for (const n of la) console.log(`  - ${n}`);

if (!apply) {
  console.log("\nRead-only. Dùng --apply --yes --stamp <tên,tên> để stamp tay; không bao giờ chạy SQL migration.");
  process.exit(0);
}
if (!yes) {
  console.error("STOP: --apply cần --yes");
  process.exit(2);
}
if (!stamp.length) {
  console.error("STOP: --apply cần --stamp danh sách tên đã đối chiếu schema");
  process.exit(2);
}
for (const n of stamp) {
  if (!local.includes(n)) {
    console.error(`STOP: ${n} không có trong ${dir}`);
    process.exit(2);
  }
  if (remote.includes(n)) {
    console.log(`bỏ qua (đã có): ${n}`);
    continue;
  }
  wrangler(["d1", "execute", d1, "--remote", "--config", config, "--command", `INSERT OR IGNORE INTO d1_migrations(name) VALUES ('${n.replaceAll("'", "''")}')`]);
  console.log(`stamped: ${n}`);
}
