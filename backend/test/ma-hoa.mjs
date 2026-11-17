import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const fffd = (s) => (s.match(/\uFFFD/g) || []).length;
const duyet = (dir, ext, ds = []) => {
  for (const f of readdirSync(dir)) {
    if (f === "node_modules" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) duyet(p, ext, ds);
    else if (ext.some((e) => f.endsWith(e))) ds.push(p);
  }
  return ds;
};

const NGUONG_MAIN = 16000;
const loi = [];
let tong = 0;
for (const f of [...duyet(join(ROOT, "src"), [".js", ".html"]), ...duyet(join(ROOT, "backend/src"), [".js"])]) {
  const n = fffd(readFileSync(f, "utf8"));
  if (!n) continue;
  tong += n;
  const rel = relative(ROOT, f);
  if (rel === "src/game/main.js") assert.ok(n <= NGUONG_MAIN, `main.js có ${n} ký tự hỏng (> ${NGUONG_MAIN})`);
  else loi.push(`${rel}: ${n}`);
}
assert.deepEqual(loi, [], "file ngoài main.js không được có ký tự U+FFFD");
console.log(`ma-hoa: main.js còn ${tong} ký tự U+FFFD (nợ T022), các file khác sạch`);
