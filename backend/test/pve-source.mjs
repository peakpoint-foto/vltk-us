// PvE native source integrity: every catalog zone must ship the exact bytes it pins.
//   node --import ./register.mjs pve-source.mjs
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import CATALOG from "../src/pve-catalog.json";

const root = new URL("../../", import.meta.url);
let checked = 0, bytes = 0;
for (const [zone, entry] of Object.entries(CATALOG.zones)) {
  const ref = entry.nativeSpawns;
  assert.ok(ref, `zone ${zone} must pin a native source`);
  assert.equal(ref.file, `assets/data/pve-native/${zone}.json`, `zone ${zone} file name`);
  let buf;
  try { buf = readFileSync(fileURLToPath(new URL(ref.file, root))); }
  catch { assert.fail(`thiếu ${ref.file} cho zone ${zone}`); }
  assert.equal(buf.length, ref.bytes, `zone ${zone} bytes`);
  const sha = createHash("sha256").update(buf).digest("hex");
  assert.equal(sha, ref.sha256, `zone ${zone} sha256`);
  const data = JSON.parse(buf.toString("utf8"));
  assert.equal(data.v, 1, `zone ${zone} source version`);
  assert.equal(data.zone, Number(zone), `zone ${zone} payload zone`);
  assert.equal(data.spawns.length, ref.count, `zone ${zone} spawn count`);
  checked++; bytes += buf.length;
}
assert.ok(checked === Object.keys(CATALOG.zones).length, "every catalog zone checked");
console.log(`PASS ${checked} PvE native sources match their catalog bytes/sha256/count (${bytes} bytes)`);
