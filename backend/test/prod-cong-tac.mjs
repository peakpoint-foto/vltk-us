import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONG_TAC, CONTAIN, MAC_DINH_TAT, mergeCongTac, trangThai } from "../../tools/deploy/cong-tac-lib.mjs";
import { dangBat as dangBatRuntime, docCongTac } from "../src/congtac.js";
import { quanTri } from "../src/api/quantri.js";

const desired = JSON.parse(readFileSync(new URL("../../tools/deploy/cong-tac-prod.json", import.meta.url), "utf8"));

assert.equal(CONG_TAC.length, 27);
assert.equal(new Set(CONG_TAC).size, 27);
assert.deepEqual(Object.keys(desired).sort(), [...CONG_TAC].sort(), "JSON phải có đủ 27 khoá");
assert.equal(CONTAIN.length, 16);
assert.deepEqual([...MAC_DINH_TAT].sort(), [...CONTAIN].sort());
assert.equal(dangBatRuntime(null, "npc-vang"), false, "DB lỗi phải fail-closed");
assert.equal(dangBatRuntime({}, "npc-vang"), false, "thiếu khoá kinh tế phải OFF");
assert.equal(dangBatRuntime({}, "xem-do"), true, "khoá read-only vẫn mặc định ON");
const docLoi = await docCongTac({ DB: { prepare() { throw Error("d1-down"); } } });
assert.equal(docLoi, null);
assert.equal(dangBatRuntime(docLoi, "npc-vang"), false);
{
  const r = await quanTri({ request: new Request("https://fixture/api/quan-tri/uy-thac", { method: "POST", body: "{}" }), env: {}, goc: "quan-tri/uy-thac", phuong: "POST", nd: { admin: true, ten: "fixture" } });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).ma, "devtool-off");
}

const tat = Object.entries(desired).filter(([, bat]) => !bat).map(([ten]) => ten).sort();
assert.deepEqual(tat, [...CONTAIN].sort(), "16 khoá OFF phải khớp danh sách contain");

assert.deepEqual(trangThai(mergeCongTac({}, desired)), desired);

const giu = mergeCongTac({ "khoa-khac": false, "npc-vang": true }, desired);
assert.equal(giu["khoa-khac"], false, "merge không được xoá khoá lạ");
assert.equal(trangThai(giu)["npc-vang"], false, "khoá OFF phải OFF");
assert.equal(giu["uy-thac"], undefined, "uy-thac OFF = không có khoá true");

const contain = Object.fromEntries(CONTAIN.map((ten) => [ten, false]));
const truoc = { "khoa-khac": false, "ban-be": false };
const mergedContain = mergeCongTac(truoc, contain);
const sauContain = trangThai(mergedContain);
for (const ten of CONTAIN) assert.equal(sauContain[ten], false, `${ten} phải OFF khi contain`);
assert.equal(mergedContain["khoa-khac"], false, "contain không được mở lại khoá lạ");
assert.equal(mergedContain["ban-be"], false, "contain không được mở lại tính năng admin đã tắt");
assert.equal(mergedContain["uy-thac"], undefined, "uy-thac OFF = không có khoá true");

console.log("prod-cong-tac: PASS");
