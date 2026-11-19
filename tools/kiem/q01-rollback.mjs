import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const SHA = { 266: "c8315bf4-81f7-4b55-ac21-55af9b6ab86d", 267: "7f56696a-c8be-48cf-8407-2fd6cc023ead" };
const RECEIPT = new Set(["pending", "claimed", "void"]);
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const isUuid = (v) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export function validate(doc) {
  const bad = [];
  if (!isObj(doc)) return ["artifact không phải object"];
  const v = doc.versions;
  if (!isObj(v)) bad.push("thiếu versions");
  else {
    for (const n of ["266", "267"]) if (!isUuid(v[n])) bad.push(`versions.${n} không phải UUID`);
    if (v["266"] !== SHA[266]) bad.push("versions.266 sai ID");
    if (v["267"] !== SHA[267]) bad.push("versions.267 sai ID");
    if (v.candidate !== undefined && typeof v.candidate !== "string") bad.push("versions.candidate sai");
  }
  const v1 = doc.v1, v2 = doc.v2;
  if (!isObj(v1) || !Array.isArray(v1.rows) || !v1.rows.length) bad.push("v1.rows rỗng");
  if (!isObj(v2) || !Array.isArray(v2.rows) || !v2.rows.length) bad.push("v2.rows rỗng");
  if (isObj(v2)) {
    const ids = new Set();
    for (const [i, r] of (v2.rows || []).entries()) {
      if (!isObj(r)) { bad.push(`v2.rows[${i}] không phải object`); continue; }
      if (!isUuid(r.id)) bad.push(`v2.rows[${i}].id không phải UUID`);
      if (ids.has(r.id)) bad.push(`v2.rows[${i}].id trùng`);
      ids.add(r.id);
      if (!isObj(r.actorView)) bad.push(`v2.rows[${i}].actorView thiếu`);
      if (!RECEIPT.has(r.receiptState)) bad.push(`v2.rows[${i}].receiptState sai`);
    }
    const cps = v2.checkpoints;
    if (!Array.isArray(cps) || cps.length < 2) bad.push("v2.checkpoints cần trước/sau");
    else for (let i = 1; i < cps.length; i++) if (!(Number(cps[i].seq) > Number(cps[i - 1].seq))) bad.push(`checkpoint ${i} không tăng`);
    const pending = v2.pending;
    if (!Array.isArray(pending)) bad.push("v2.pending thiếu");
    else {
      const p = new Set();
      for (const [i, x] of pending.entries()) {
        if (!isUuid(x.id)) bad.push(`pending[${i}].id sai`);
        if (p.has(x.id)) bad.push(`pending[${i}].id trùng`);
        p.add(x.id);
        if (x.claimed === true) bad.push(`pending[${i}] đã claim sẵn`);
      }
    }
  }
  return bad;
}

export function claimOnce(doc, id) {
  const x = (doc.v2?.pending || []).find((p) => p.id === id);
  if (!x || x.claimed) return false;
  x.claimed = true;
  return true;
}

export function selfTest() {
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const good = {
    versions: { 266: SHA[266], 267: SHA[267], candidate: "f59bb3af191bafffacfae83b6dfc7b6bd51f78ea" },
    v1: { rows: [{ id: id(1), type: "drop", payload: { u: 1000000, n: 1 } }] },
    v2: {
      rows: [{ id: id(2), type: "actor", actorView: { hp: 1 }, receiptState: "pending" }],
      checkpoints: [{ seq: 1, value: 10 }, { seq: 2, value: 10 }],
      pending: [{ id: id(3), claim: "reward" }, { id: id(4), claim: "reward" }],
    },
  };
  assert.deepEqual(validate(good), []);
  const mutants = [
    ["thiếu 267", (x) => { delete x.versions[267]; }],
    ["pending trùng", (x) => { x.v2.pending.push({ ...x.v2.pending[0] }); }],
    ["checkpoint lùi", (x) => { x.v2.checkpoints[1].seq = 0; }],
    ["receiptState sai", (x) => { x.v2.rows[0].receiptState = "lost"; }],
  ];
  for (const [ten, mutate] of mutants) {
    const copy = structuredClone(good);
    mutate(copy);
    assert.ok(validate(copy).length, "mutant phải đỏ: " + ten);
  }
  assert.equal(claimOnce(good, id(3)), true);
  assert.equal(claimOnce(good, id(3)), false, "claim lần hai phải false");
  assert.equal(claimOnce(good, id(4)), true);
  return true;
}

if (process.argv[1] && process.argv[1].endsWith("q01-rollback.mjs")) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    selfTest();
    console.log("q01-rollback: self-test PASS (4 mutant đỏ, claim once)");
  } else {
    const at = args.indexOf("--dir");
    const dir = at >= 0 ? resolve(args[at + 1] || ".") : process.env.Q01_ARTIFACT_DIR;
    if (!dir) {
      console.log("q01-rollback: WAIT — chưa có Q01_ARTIFACT_DIR/--dir (xem Q01-ARTIFACT-MAP.md)");
    } else {
      const file = join(dir, "q01-artifact.json");
      if (!existsSync(file)) {
        console.log(`q01-rollback: WAIT — thiếu ${file}`);
      } else {
        const bad = validate(JSON.parse(readFileSync(file, "utf8")));
        if (bad.length) { console.error("FAIL: " + bad.join("; ")); process.exit(1); }
        console.log("q01-rollback: artifact OK");
      }
    }
  }
}
