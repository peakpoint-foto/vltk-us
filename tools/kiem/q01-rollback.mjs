import { readFileSync, existsSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const SHA = { 266: "c8315bf4-81f7-4b55-ac21-55af9b6ab86d", 267: "7f56696a-c8be-48cf-8407-2fd6cc023ead" };
const RECEIPT = new Set(["pending", "claimed", "void"]);
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const isUuid = (v) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const int = (v, min = 0) => Number.isSafeInteger(v) && v >= min;

export function validate(doc) {
  const bad = [];
  if (!isObj(doc)) return ["artifact không phải object"];
  const v = doc.versions;
  if (!isObj(v)) bad.push("thiếu versions");
  else {
    for (const n of ["266", "267"]) if (v[n] !== SHA[n]) bad.push(`versions.${n} sai ID`);
    if (v.candidate !== undefined && typeof v.candidate !== "string") bad.push("versions.candidate sai");
  }
  const p = doc.provenance;
  if (!isObj(p)) bad.push("thiếu provenance");
  else {
    if (!/^[0-9a-f]{40}$/.test(String(p.commit || ""))) bad.push("provenance.commit sai");
    if (!/^\d{4}-\d{2}-\d{2}T/.test(String(p.created || ""))) bad.push("provenance.created sai");
    if (typeof p.source !== "string" || !p.source) bad.push("provenance.source thiếu");
  }
  const v1 = doc.v1, v2 = doc.v2;
  const ids1 = new Set(), ids2 = new Set(), rows = new Map();
  if (!isObj(v1) || !Array.isArray(v1.rows) || !v1.rows.length) bad.push("v1.rows rỗng");
  else for (const [i, r] of v1.rows.entries()) {
    if (!isObj(r)) { bad.push(`v1.rows[${i}] không phải object`); continue; }
    if (!isUuid(r.id)) bad.push(`v1.rows[${i}].id sai`);
    if (typeof r.type !== "string" || !r.type) bad.push(`v1.rows[${i}].type thiếu`);
    if (!isObj(r.payload)) bad.push(`v1.rows[${i}].payload thiếu`);
    if (ids1.has(r.id)) bad.push(`v1.rows[${i}].id trùng`);
    ids1.add(r.id);
  }
  if (!isObj(v2) || !Array.isArray(v2.rows) || !v2.rows.length) bad.push("v2.rows rỗng");
  else for (const [i, r] of v2.rows.entries()) {
    if (!isObj(r)) { bad.push(`v2.rows[${i}] không phải object`); continue; }
    if (!isUuid(r.id)) bad.push(`v2.rows[${i}].id sai`);
    if (ids2.has(r.id)) bad.push(`v2.rows[${i}].id trùng`);
    ids2.add(r.id);
    rows.set(r.id, r);
    const a = r.actorView;
    if (!isObj(a)) bad.push(`v2.rows[${i}].actorView thiếu`);
    else for (const k of ["hp", "mp"]) if (!int(a[k])) bad.push(`v2.rows[${i}].actorView.${k} sai`);
    if (isObj(a)) {
      if (!int(a.zone, 1)) bad.push(`v2.rows[${i}].actorView.zone sai`);
      if (!int(a.cid, 1)) bad.push(`v2.rows[${i}].actorView.cid sai`);
    }
    if (!RECEIPT.has(r.receiptState)) bad.push(`v2.rows[${i}].receiptState sai`);
  }
  for (const id of ids1) if (!ids2.has(id)) bad.push(`v2 thiếu row v1 ${id}`);
  for (const id of ids2) if (!ids1.has(id)) bad.push(`v2 thừa row ${id}`);

  const cps = v2?.checkpoints;
  if (!Array.isArray(cps) || cps.length < 2) bad.push("v2.checkpoints cần trước/sau");
  else {
    for (const [i, c] of cps.entries()) {
      if (!isObj(c)) { bad.push(`checkpoint[${i}] không phải object`); continue; }
      if (!int(c.seq)) bad.push(`checkpoint[${i}].seq sai`);
      if (!int(c.value)) bad.push(`checkpoint[${i}].value sai`);
      if (i && Number(c.seq) <= Number(cps[i - 1]?.seq)) bad.push(`checkpoint ${i} không tăng`);
    }
    if (cps[0]?.value !== cps.at(-1)?.value) bad.push("checkpoint trước/sau lệch");
  }

  const pending = v2?.pending;
  if (!Array.isArray(pending) || !pending.length) bad.push("v2.pending rỗng");
  else {
    const ps = new Set();
    for (const [i, x] of pending.entries()) {
      if (!isObj(x)) { bad.push(`pending[${i}] không phải object`); continue; }
      if (!isUuid(x.id)) bad.push(`pending[${i}].id sai`);
      if (ps.has(x.id)) bad.push(`pending[${i}].id trùng`);
      ps.add(x.id);
      if (x.claimed === true) bad.push(`pending[${i}] đã claim sẵn`);
      const row = rows.get(x.id);
      if (!row) bad.push(`pending[${i}] không có row`);
      else if (row.receiptState !== "pending") bad.push(`pending[${i}] row không pending`);
    }
    for (const row of rows.values()) if (row.receiptState === "pending" && !ps.has(row.id)) bad.push(`row pending ${row.id} thiếu pending`);
  }

  const log = v2?.claimLog;
  if (!Array.isArray(log)) bad.push("v2.claimLog thiếu");
  else {
    const seen = new Set();
    for (const [i, x] of log.entries()) {
      if (!isObj(x)) { bad.push(`claimLog[${i}] không phải object`); continue; }
      if (!isUuid(x.id)) bad.push(`claimLog[${i}].id sai`);
      if (seen.has(x.id)) bad.push(`claimLog[${i}] claim trùng`);
      seen.add(x.id);
      const row = rows.get(x.id);
      if (!row) bad.push(`claimLog[${i}] không có row`);
      else if (row.receiptState !== "claimed") bad.push(`claimLog[${i}] row không claimed`);
      if (pending?.some((p) => p && p.id === x.id)) bad.push(`claimLog[${i}] còn pending`);
    }
  }
  return bad;
}

export function claimOnce(doc, id) {
  const x = (doc.v2?.pending || []).find((p) => p && p.id === id);
  if (!x || x.claimed) return false;
  const row = doc.v2.rows.find((r) => r.id === id);
  if (!row || row.receiptState !== "pending") return false;
  x.claimed = true;
  row.receiptState = "claimed";
  doc.v2.pending = doc.v2.pending.filter((p) => p.id !== id);
  doc.v2.claimLog.push({ id, claim: x.claim, at: "2026-11-19T00:00:00Z" });
  return true;
}

export function selfTest() {
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const good = {
    versions: { 266: SHA[266], 267: SHA[267], candidate: "f59bb3af191bafffacfae83b6dfc7b6bd51f78ea" },
    provenance: { commit: "f59bb3af191bafffacfae83b6dfc7b6bd51f78ea", created: "2026-11-19T00:00:00Z", source: "rollback-v1-v2" },
    v1: { rows: [{ id: id(1), type: "drop", payload: { u: 1000000, n: 1 } }, { id: id(2), type: "char", payload: { slot: 0 } }, { id: id(3), type: "drop", payload: { u: 1000001, n: 1 } }] },
    v2: {
      rows: [
        { id: id(1), type: "drop", actorView: { hp: 1, mp: 0, zone: 19, cid: 1 }, receiptState: "pending" },
        { id: id(2), type: "char", actorView: { hp: 20, mp: 5, zone: 19, cid: 1 }, receiptState: "claimed" },
        { id: id(3), type: "drop", actorView: { hp: 1, mp: 0, zone: 19, cid: 1 }, receiptState: "pending" },
      ],
      checkpoints: [{ seq: 1, value: 10 }, { seq: 2, value: 10 }],
      pending: [{ id: id(1), claim: "drop" }, { id: id(3), claim: "drop" }],
      claimLog: [{ id: id(2), claim: "char", at: "2026-11-19T00:00:00Z" }],
    },
  };
  assert.deepEqual(validate(good), []);
  const mutants = [
    ["thiếu 267", (x) => { delete x.versions[267]; }],
    ["v1 row sai", (x) => { x.v1.rows[0] = {}; }],
    ["v2 id trùng", (x) => { x.v2.rows[1].id = x.v2.rows[0].id; }],
    ["actorView thiếu", (x) => { x.v2.rows[0].actorView = {}; }],
    ["checkpoint lệch", (x) => { x.v2.checkpoints[1].value = 11; }],
    ["pending mồ côi", (x) => { x.v2.pending[0].id = id(9); }],
    ["pending claimed", (x) => { x.v2.pending.push({ id: id(2), claim: "char" }); }],
    ["claimLog trùng", (x) => { x.v2.claimLog.push({ ...x.v2.claimLog[0] }); }],
    ["provenance thiếu", (x) => { delete x.provenance; }],
    ["checkpoint seq chuỗi", (x) => { x.v2.checkpoints[1].seq = "2"; }],
  ];
  for (const [ten, mutate] of mutants) {
    const copy = structuredClone(good);
    mutate(copy);
    assert.ok(validate(copy).length, "mutant phải đỏ: " + ten);
  }
  assert.equal(claimOnce(good, id(1)), true);
  assert.equal(claimOnce(good, id(1)), false, "claim lần hai phải false");
  assert.deepEqual(validate(good), [], "sau claim một lần artifact vẫn hợp lệ");
  return mutants.length;
}

const isMain = process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    const n = selfTest();
    console.log(`q01-rollback: self-test PASS (${n} mutant đỏ, claim once)`);
  } else {
    const at = args.indexOf("--dir");
    if (at >= 0 && !args[at + 1]) { console.error("FAIL: --dir cần đường dẫn"); process.exit(2); }
    const dir = at >= 0 ? resolve(args[at + 1]) : process.env.Q01_ARTIFACT_DIR;
    if (!dir) {
      console.log("q01-rollback: WAIT — Q01 NOT PROVEN (chưa có Q01_ARTIFACT_DIR/--dir; xem docs/qa/Q01-ARTIFACT-MAP.md)");
      if (args.includes("--require")) process.exit(2);
    } else {
      const file = join(dir, "q01-artifact.json");
      if (!existsSync(file)) {
        console.log(`q01-rollback: WAIT — Q01 NOT PROVEN (thiếu ${file}; xem docs/qa/Q01-ARTIFACT-MAP.md)`);
        if (args.includes("--require")) process.exit(2);
      } else {
        const bad = validate(JSON.parse(readFileSync(file, "utf8")));
        if (bad.length) { console.error("FAIL: " + bad.join("; ")); process.exit(1); }
        console.log("q01-rollback: artifact OK");
      }
    }
  }
}
