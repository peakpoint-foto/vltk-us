#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const registry = JSON.parse(readFileSync(join(ROOT, "tools/test-registry.json"), "utf8"));
const args = process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith("--")) a[v.slice(2)] = arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true;
  return a;
}, {});
const label = String(args.label || "core");
const profile = String(args.profile || "default");

const counts = {};
for (const e of Object.values(registry.backend)) counts[e.label] = (counts[e.label] || 0) + 1;
if (args.list) {
  console.log(JSON.stringify({ labels: registry.labels, counts, backend: Object.keys(registry.backend).length, portal: Object.keys(registry.portal).length }, null, 2));
  process.exit(0);
}

const names = label === "portal"
  ? Object.keys(registry.portal)
  : Object.entries(registry.backend).filter(([, e]) => e.label === label).map(([k]) => k);
if (!names.length) {
  console.error(`FAIL: label không có mục: ${label}`);
  process.exit(2);
}

const release = profile === "release";
if (release) {
  if (!existsSync(join(ROOT, "..", "server clone", "server1"))) {
    console.error("FAIL: release thiếu ../server clone/server1");
    process.exit(1);
  }
  if (!existsSync(join(ROOT, "..", "Client_VLTK"))) {
    console.error("FAIL: release thiếu ../Client_VLTK");
    process.exit(1);
  }
}

if (["manual", "staging", "manual-server"].includes(label)) {
  for (const ten of names) console.log(`SKIP ${ten} | ${registry.backend[ten].reason}`);
  process.exit(0);
}

const env = { ...process.env };
if (label === "workerd") {
  if (!env.AUDIT_TOOL_MODULES) {
    const msg = "FAIL: workerd cần AUDIT_TOOL_MODULES";
    if (release) {
      console.error(msg);
      process.exit(1);
    }
    for (const ten of names) console.log(`SKIP ${ten} | thiếu AUDIT_TOOL_MODULES`);
    process.exit(0);
  }
}

let ok = 0;
let bad = 0;
for (const ten of names) {
  if (label === "portal") {
    const r = spawnSync(process.execPath, ["--import", "./backend/test/register.mjs", "--test", ten], {
      cwd: ROOT, encoding: "utf8", timeout: 300000, maxBuffer: 64 << 20, env,
    });
    if (r.status === 0) {
      ok++;
      console.log(`PASS ${ten}`);
    } else {
      bad++;
      console.log(`FAIL ${ten}`);
      console.log(((r.stdout || "") + (r.stderr || "")).trim().split("\n").slice(-4).join("\n"));
    }
    continue;
  }
  const file = join(ROOT, "backend/test", `${ten}.mjs`);
  if (!existsSync(file)) {
    bad++;
    console.log(`FAIL ${ten} | thiếu file`);
    continue;
  }
  const r = spawnSync(process.execPath, ["--import", "./backend/test/register.mjs", file], {
    cwd: ROOT, encoding: "utf8", timeout: 180000, maxBuffer: 64 << 20, env,
  });
  if (r.status === 0) {
    ok++;
    console.log(`PASS ${ten}`);
  } else {
    bad++;
    console.log(`FAIL ${ten}`);
    console.log(((r.stdout || "") + (r.stderr || "")).trim().split("\n").slice(-4).join("\n"));
  }
}
console.log(`${label}: ${ok} đạt, ${bad} trượt${label === "workerd" ? ` (runtime ${env.AUDIT_TOOL_MODULES})` : ""}`);
process.exit(bad ? 1 : 0);
