#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2] || "assets/web/map/full";
const file = path.join(dir, "index.json");
const meta = JSON.parse(fs.readFileSync(file, "utf8"));
if (!meta.jmo || !Object.keys(meta.jmo).length) {
  console.log("index.json không có jmo để tách");
  process.exit(0);
}
const out = path.join(dir, "jmo");
fs.mkdirSync(out, { recursive: true });
let bytes = 0;
for (const [k, v] of Object.entries(meta.jmo)) {
  const body = JSON.stringify(v);
  fs.writeFileSync(path.join(out, k + ".json"), body);
  bytes += body.length;
}
meta.jmoFiles = Object.keys(meta.jmo).sort();
meta.jmo = {};
const body = JSON.stringify(meta);
fs.writeFileSync(file, body);
console.log(`tách ${meta.jmoFiles.length} jmo (${(bytes / 1e6).toFixed(2)} MB) — index còn ${(body.length / 1e3).toFixed(1)} KB`);
