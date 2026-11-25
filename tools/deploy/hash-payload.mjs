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
// Sắp theo đường dẫn tương đối dạng POSIX ('/'), không theo đường dẫn gốc: trên Windows '\\' (92) xếp khác '/' (47)
// nên sort theo đường dẫn hệ điều hành cho ra hash khác trên cùng một payload.
const rels = files.map((f) => ({ f, rel: relative(root, f).split(sep).join("/") }));
rels.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
const top = createHash("sha256");
for (const { f, rel } of rels) {
  const h = createHash("sha256").update(readFileSync(f)).digest("hex");
  top.update(rel).update("\0").update(h).update("\n");
}
console.log(top.digest("hex"));
