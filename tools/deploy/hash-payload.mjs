#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.argv[2];
if (!root) {
  console.error("Dùng: node tools/deploy/hash-payload.mjs <dir>");
  process.exit(2);
}

const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) {
      console.error(`STOP: symlink trong payload: ${p}`);
      process.exit(2);
    }
    if (e.isDirectory()) walk(p);
    else if (e.isFile()) files.push(p);
  }
};
walk(root);
files.sort();
const top = createHash("sha256");
for (const f of files) {
  const rel = relative(root, f).split(sep).join("/");
  const h = createHash("sha256").update(readFileSync(f)).digest("hex");
  top.update(rel).update("\0").update(h).update("\n");
}
console.log(top.digest("hex"));
