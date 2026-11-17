import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONG_TAC, CONTAIN, MAC_DINH_TAT, mergeCongTac, trangThai } from "../../tools/deploy/cong-tac-lib.mjs";

const desired = JSON.parse(readFileSync(new URL("../../tools/deploy/cong-tac-prod.json", import.meta.url), "utf8"));

assert.equal(CONG_TAC.length, 27);
assert.equal(new Set(CONG_TAC).size, 27);
assert.deepEqual(Object.keys(desired).sort(), [...CONG_TAC].sort(), "JSON phải có đủ 27 khoá");
assert.equal(CONTAIN.length, 16);
assert.deepEqual([...MAC_DINH_TAT], ["uy-thac"]);

const tat = Object.entries(desired).filter(([, bat]) => !bat).map(([ten]) => ten).sort();
assert.deepEqual(tat, [...CONTAIN].sort(), "16 khoá OFF phải khớp danh sách contain");

assert.deepEqual(trangThai(mergeCongTac({}, desired)), desired);

const giu = mergeCongTac({ "khoa-khac": false, "npc-vang": true }, desired);
assert.equal(giu["khoa-khac"], false, "merge không được xoá khoá lạ");
assert.equal(giu["npc-vang"], false, "khoá OFF phải được ghi false");
assert.equal(giu["uy-thac"], undefined, "uy-thac OFF = không có khoá true");

const contain = Object.fromEntries(CONG_TAC.map((ten) => [ten, !CONTAIN.includes(ten)]));
const sauContain = trangThai(mergeCongTac({}, contain));
for (const ten of CONTAIN) assert.equal(sauContain[ten], false, `${ten} phải OFF khi contain`);
for (const ten of CONG_TAC.filter((k) => !CONTAIN.includes(k))) assert.equal(sauContain[ten], true, `${ten} phải ON khi contain`);

console.log("prod-cong-tac: PASS");
