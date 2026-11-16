// P6 client contract: the calendar renders sourced quotas and says "chưa rõ"
// when the server has no proven source.
import assert from "node:assert/strict";
import {HuongDan, quotaInfo, quotaText} from "../../src/game/huongdan.js";

const realm = {
  ds: [], ngay: "2026-11-16", t: 1, tcv: "v1",
  homNay: {
    va: {known: true, used: 2, toiDa: 4, nguon: "realm-account", accountWide: true},
    sn: {known: false, used: null, toiDa: null, nguon: "chua-ro"},
  },
};
assert.deepEqual(quotaInfo("vuotAi", realm), {known: true, used: 2, toiDa: 4, accountWide: true, nguon: "realm-account"});
assert.equal(quotaText("vuotAi", realm), "2/4 (tài khoản)");
assert.equal(quotaInfo("sanNhim", realm).known, false);
assert.equal(quotaText("sanNhim", realm), "chưa rõ", "an unproven quota is never 0/limit");
assert.equal(quotaInfo("viemDe", realm).known, false, "activities without a server source stay unknown");

const legacy = {ds: [], toi: {vuotAi: [3, 4], sanNhim: true, minhChu: null}};
assert.equal(quotaText("vuotAi", legacy), "3/4");
assert.equal(quotaText("sanNhim", legacy), "Đã nhận");
assert.equal(quotaText("minhChu", legacy), "Cấp 120");
assert.equal(quotaInfo("vuotAi", legacy).done, false);
assert.equal(quotaInfo("vuotAi", {toi: {vuotAi: [4, 4]}}).done, true);
assert.equal(quotaText("vuotAi", {}), "chưa rõ");
// The actual row/detail renderers use the same source.
const row = {L: realm};
assert.deepEqual(HuongDan.prototype.chuNgay.call(row, "vuotAi"), ["2/4 (tài khoản)", ""]);
assert.deepEqual(HuongDan.prototype.chuNgay.call(row, "sanNhim"), ["chưa rõ", "qua"]);
assert.deepEqual(HuongDan.prototype.chuNgay.call(row, "viemDe"), ["chưa rõ", "qua"]);
const progress = HuongDan.prototype.tienDo.call({L: realm});
assert.ok(progress.every(Number.isFinite), JSON.stringify(progress));
assert.equal(progress[1], 4, "only known quotas contribute to the progress bar");
assert.deepEqual(HuongDan.prototype.chuNgay.call({L: null}, "vuotAi"), ["…", ""]);
console.log("PASS calendar client: sourced quotas render, unknown stays unknown, legacy array/boolean formats kept");
