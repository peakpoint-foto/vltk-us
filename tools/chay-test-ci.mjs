import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KNOWN = "thuoc-giai-doc,so-nhap-skill,nhapphai,drop-catalog";
const r = spawnSync(process.execPath, ["tools/chay-tat-ca-test.mjs"], {
  cwd: ROOT,
  stdio: "inherit",
  env: { ...process.env, KNOWN_FAIL: process.env.KNOWN_FAIL || KNOWN },
});
process.exit(r.status ?? 1);
