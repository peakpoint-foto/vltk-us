import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ds = readFileSync(join(ROOT, "claude/test-ngoai-cam-20261117.txt"), "utf8")
  .split("\n")
  .map((l) => l.split(" | ")[0].trim())
  .filter((t) => t && !t.startsWith("#") && t.includes("-"));
const runtime = ds.filter((t) => {
  try {
    return readFileSync(join(ROOT, "backend/test", t + ".mjs"), "utf8").includes("AUDIT_TOOL_MODULES");
  } catch { return false; }
});
let ok = 0, bad = 0;
for (const t of runtime) {
  const r = spawnSync(process.execPath, ["--import", "./backend/test/register.mjs", `backend/test/${t}.mjs`], {
    cwd: ROOT, encoding: "utf8", timeout: 180000, maxBuffer: 64 << 20, env: process.env,
  });
  if (r.status === 0) { ok++; console.log("OK   " + t); }
  else { bad++; console.log("FAIL " + t); console.log(((r.stdout || "") + (r.stderr || "")).trim().split("\n").slice(-4).join("\n")); }
}
console.log(`runtime: ${ok} đạt, ${bad} trượt (cần AUDIT_TOOL_MODULES)`);
process.exit(bad ? 1 : 0);
