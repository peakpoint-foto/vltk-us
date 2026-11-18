// L8 — tham chiếu chéo dữ liệu JSON: bảng rơi elite/thường, rate tinh anh, khoảng cấp bãi.
import assert from "node:assert/strict";
import { kiemThamChieu } from "../../tools/kiem/kiem-json-tham-chieu.mjs";

const loi = kiemThamChieu();
assert.deepEqual(loi, [], "tham chiếu JSON phải sạch:\n" + loi.join("\n"));

// Test âm: checker phải BẮT được lỗi (dữ liệu giả).
const nen = { drops: { tables: { "a.ini": {} }, maps: {}, elites: {} }, baiCap: { "19": [10, 40] }, elite: { maps: {} } };
assert.deepEqual(kiemThamChieu(nen), [], "dữ liệu nền hợp lệ");

const thieuBang = structuredClone(nen);
thieuBang.drops.maps["19"] = { 11: { file: "khong-co.ini", rolls: 1 } };
assert.ok(kiemThamChieu(thieuBang).some((x) => x.includes("không tồn tại")), "phải bắt bảng rơi thiếu");

const rollsSai = structuredClone(nen);
rollsSai.drops.maps["19"] = { 11: { file: "a.ini", rolls: -1 } };
assert.ok(kiemThamChieu(rollsSai).some((x) => x.includes("rolls")), "phải bắt rolls sai");

const eliteThieu = structuredClone(nen);
eliteThieu.elite.maps["19"] = { rate: 5 };
assert.ok(kiemThamChieu(eliteThieu).some((x) => x.includes("drops.elites thiếu")), "phải bắt elite zone thiếu bảng");

const capSai = structuredClone(nen);
capSai.baiCap["20"] = [50, 10];
assert.ok(kiemThamChieu(capSai).some((x) => x.includes("khoảng cấp")), "phải bắt khoảng cấp ngược");

const mapsNull = structuredClone(nen);
mapsNull.drops.maps["21"] = null;
assert.ok(kiemThamChieu(mapsNull).some((x) => x.includes("phải là object")), "phải bắt maps null");

const linkNull = structuredClone(nen);
linkNull.drops.maps["22"] = { 11: null };
assert.ok(kiemThamChieu(linkNull).some((x) => x.includes("link không hợp lệ")), "phải bắt link null");
console.log("PASS checker bắt được 6 loại lỗi giả lập");
console.log("PASS json-tham-chieu: bảng rơi/elite/cấp bãi không có tham chiếu gãy");
