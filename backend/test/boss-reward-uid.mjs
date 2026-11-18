import assert from "node:assert/strict";
import { BOSS_TG } from "../../backend/src/phong/boss.js";

const ph = { env: {}, nguoi: new Map(), socks: new Map(), btg: null };
BOSS_TG.sinh(ph);
const b = ph.btg;
assert.ok(b && b.dmg && b.tenByUid, "sinh phải tạo dmg + tenByUid");

b.mau = 0;
b.dmg.set("7:0", 5000);
b.tenByUid.set("7:0", "QA Combat N14");
BOSS_TG.chet(ph);
assert.ok(ph.btgCho && ph.btgCho.has("7:0"), "thưởng phải xếp theo uid:slot");
const out = BOSS_TG.tick(ph, "", 225, 100, 7, 0);
assert.ok(out && out.btg, "tick phải trả trạng thái boss");
assert.equal(out.btg.nhan, 5000, "nhan phải tra theo uid");
assert.ok(Array.isArray(out.btgThuong), "phải trả btgThuong cho uid đã đánh");
const row = out.btgThuong.find((r) => r.ten === "QA Combat N14");
assert.ok(row, "dòng thưởng phải có tên người đánh");
assert.equal("key" in row, false, "không được lộ khóa uid:slot ra client");
assert.equal(row.ten, "QA Combat N14", "tên hiển thị lấy từ tenByUid");
assert.ok(row.kn > 0, "phải có kinh nghiệm thưởng");
assert.equal(ph.btgCho.has("7:0"), false, "nhận xong phải xoá khỏi hàng chờ");

console.log("Boss reward: dmg/btgCho theo uid, ten hiển thị giữ nguyên");
