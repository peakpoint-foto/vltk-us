// L8 — tham chiếu chéo dữ liệu JSON: bảng rơi elite/thường, rate tinh anh, khoảng cấp bãi.
import assert from "node:assert/strict";
import { kiemThamChieu } from "../../tools/kiem/kiem-json-tham-chieu.mjs";

const loi = kiemThamChieu();
assert.deepEqual(loi, [], "tham chiếu JSON phải sạch:\n" + loi.join("\n"));
console.log("PASS json-tham-chieu: bảng rơi/elite/cấp bãi không có tham chiếu gãy");
