#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { kiemRelease } from "./test-registry-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MINIFLARE_PIN = "4.20260730.0";
const ESBUILD_PIN = "0.24.0";
const RUNTIME_PIN = `node26+miniflare${MINIFLARE_PIN}+esbuild${ESBUILD_PIN}`;
const registry = JSON.parse(readFileSync(join(ROOT, "tools/test-registry.json"), "utf8"));
const args = {};
const argv = process.argv.slice(2);
const BOOL = new Set(["list", "require-env"]);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) {
    console.error(`FAIL: token lạ: ${a}`);
    process.exit(2);
  }
  let k = a.slice(2);
  let v;
  if (k.includes("=")) {
    const j = k.indexOf("=");
    v = k.slice(j + 1);
    k = k.slice(0, j);
  }
  if (v === undefined) {
    if (BOOL.has(k)) v = true;
    else if (argv[i + 1] && !argv[i + 1].startsWith("--")) v = argv[++i];
    else v = true;
  }
  if (!["label", "profile", "list", "require-env"].includes(k)) {
    console.error(`FAIL: tham số lạ: --${k}`);
    process.exit(2);
  }
  if (Object.prototype.hasOwnProperty.call(args, k)) {
    console.error(`FAIL: tham số lặp: --${k}`);
    process.exit(2);
  }
  args[k] = v;
}
for (const k of BOOL) {
  if (Object.prototype.hasOwnProperty.call(args, k)
    && args[k] !== true && args[k] !== "1" && args[k] !== "true") {
    console.error(`FAIL: --${k} chỉ nhận true/1`);
    process.exit(2);
  }
}
const label = args.label === undefined ? "core" : String(args.label);
const profile = args.profile === undefined ? "default" : String(args.profile);
if (!label || label === "true") {
  console.error("FAIL: --label cần giá trị");
  process.exit(2);
}
if (!profile || profile === "true" || !["default", "release"].includes(profile)) {
  console.error(`FAIL: profile không hợp lệ: ${profile}`);
  process.exit(2);
}

const counts = {};
for (const e of Object.values(registry.backend)) counts[e.label] = (counts[e.label] || 0) + 1;
if (args.list) {
  console.log(JSON.stringify({ labels: registry.labels, counts, backend: Object.keys(registry.backend).length, portal: Object.keys(registry.portal).length }, null, 2));
  process.exit(0);
}

const names = label === "portal"
  ? Object.keys(registry.portal)
  : Object.entries(registry.backend).filter(([, e]) => e.label === label).map(([k]) => k);
// Test soak chạy thật theo đồng hồ (lease 5,5 phút; presence 3 pha × 60 giây) nên cần timeout riêng,
// khai báo bằng `timeoutMs` trong tools/test-registry.json. Mặc định giữ 180 giây.
const TIMEOUT_MAC_DINH = 180000;
const timeoutCua = (ten) => Number(registry.backend[ten]?.timeoutMs) || TIMEOUT_MAC_DINH;
if (!names.length) {
  console.error(`FAIL: label không có mục: ${label}`);
  process.exit(2);
}

const release = profile === "release";
if (release) {
  try {
    kiemRelease({
      pcData: existsSync(join(ROOT, "..", "server clone", "server1")),
      clientData: existsSync(join(ROOT, "..", "Client_VLTK")),
      label,
    });
  } catch (e) {
    console.error(`FAIL: ${e.message}`);
    process.exit(1);
  }
}

if (["manual", "staging", "manual-server", "blocked"].includes(label)) {
  for (const ten of names) console.log(`SKIP ${ten} | ${registry.backend[ten].reason}`);
  process.exit(0);
}

const env = { ...process.env };
if (label === "workerd") {
  console.log(`runtime pin ${RUNTIME_PIN} | node ${process.version} | AUDIT_TOOL_MODULES=${env.AUDIT_TOOL_MODULES || "-"}`);
  if (!env.AUDIT_TOOL_MODULES) {
    const msg = "FAIL: workerd cần AUDIT_TOOL_MODULES";
    if (release || args["require-env"]) {
      console.error(msg);
      process.exit(1);
    }
    for (const ten of names) console.log(`SKIP ${ten} | thiếu AUDIT_TOOL_MODULES`);
    process.exit(0);
  }
  const docVersion = (ten) => {
    for (const p of [join(env.AUDIT_TOOL_MODULES, "node_modules", ten, "package.json"), join(env.AUDIT_TOOL_MODULES, ten, "package.json")]) {
      try {
        return JSON.parse(readFileSync(p, "utf8")).version;
      } catch {}
    }
    return null;
  };
  const mf = docVersion("miniflare");
  const es = docVersion("esbuild");
  if (mf !== MINIFLARE_PIN || es !== ESBUILD_PIN) {
    console.error(`FAIL: runtime lệch pin: miniflare=${mf || "-"} (cần ${MINIFLARE_PIN}), esbuild=${es || "-"} (cần ${ESBUILD_PIN})`);
    process.exit(1);
  }
  console.log(`runtime pin ${RUNTIME_PIN} OK (miniflare ${mf}, esbuild ${es})`);
}

const lyDo = (r) => [
  r.error && `error=${r.error.message}`,
  r.signal && `signal=${r.signal}`,
  r.status !== 0 && `exit=${r.status}`,
].filter(Boolean).join(" ");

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
      console.log(`FAIL ${ten} | ${lyDo(r)}`);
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
    cwd: ROOT, encoding: "utf8", timeout: timeoutCua(ten), maxBuffer: 64 << 20, env,
  });
  if (r.status === 0) {
    ok++;
    console.log(`PASS ${ten}`);
  } else {
    bad++;
    console.log(`FAIL ${ten} | ${lyDo(r)} | timeout=${Math.round(timeoutCua(ten) / 1000)}s`);
    console.log(((r.stdout || "") + (r.stderr || "")).trim().split("\n").slice(-4).join("\n"));
  }
}
console.log(`${label}: ${ok} đạt, ${bad} trượt${label === "workerd" ? ` (runtime ${env.AUDIT_TOOL_MODULES})` : ""}`);
process.exit(bad ? 1 : 0);
