import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { UT, ghiMau, danhDau, chot, tocBai, capQuaCao } from "../src/uy-thac.js";
import { ymdVN } from "../src/gio.js";
import { THAN_HANH } from "../src/than-hanh.js";

const T0 = Date.UTC(2026, 10, 17, 5, 0, 0);
const hero = (o = {}) => ({ lvl: 30, exp: 0, gold: 0, bag: [], srv: {}, auto: { nhat: { kieu: "tu", on: 1, tien: 1, thuoc: 1, trang: 1, dong: 1 } }, ...o });
const doBai = (h, zone, kills) => { for (let i = 0; i < 10; i++) ghiMau(h, { zone, giay: 10, kills, auto: true }); return h; };

{
  const h = doBai(hero(), 19, 8);
  assert.equal(tocBai(h, 3), null, "bãi 3 chưa đo thì không có mẫu");
  danhDau(h, { bay: T0, zone: 3, auto: true });
  const r = chot(h, { now: T0 + 3600e3 });
  assert.equal(r.khongDo, 1);
  assert.equal(r.giay, 0);
  assert.equal(h.srv.ut.fr, 0);
  console.log("PASS chưa đo bãi đích → không ủy thác, không lấy mẫu bãi khác");
}

{
  const h = doBai(hero({ lvl: 60 }), 341, 4);
  assert.equal(capQuaCao(h, 341), true);
  assert.equal(capQuaCao(h, 19), false);
  danhDau(h, { bay: T0, zone: 341, auto: true });
  const r = chot(h, { now: T0 + 3600e3 });
  assert.equal(r.quaCap, 1);
  assert.equal(r.giay, 0);
  assert.equal(h.exp, 0);
  assert.equal(h.srv.ut.fr, 0);
  console.log("PASS bãi quá cấp (lvl 60 / quái 95) → chặn, không thưởng, không trừ giờ");
}

{
  const h = doBai(hero(), 19, 20);
  danhDau(h, { bay: T0, zone: 19, auto: true });
  const r = chot(h, { now: T0 + 3 * 3600e3 });
  assert.ok(r.quai <= UT.killMoiLuot && r.quai >= UT.killMoiLuot - 2, String(r.quai));
  assert.equal(r.conTiep, 1);
  assert.equal(h.srv.ut.dang, 1);
  const r2 = chot(h, { now: T0 + 3 * 3600e3 + 60e3 });
  assert.ok(r2 && r2.quai > 0 && r2.quai <= UT.killMoiLuot, JSON.stringify(r2 && r2.quai));
  console.log(`PASS chia lô ${UT.killMoiLuot} kill/lượt, phần dư chốt ở nhịp sau (${r.quai} + ${r2.quai})`);
}

{
  const h = doBai(hero(), 19, 20);
  danhDau(h, { bay: T0, zone: 19, auto: true });
  const r = chot(h, { now: T0 + 3370e3 });
  assert.equal(r.giay, 3333);
  assert.equal(h.srv.ut.du, 37, "phần dư dưới 90 giây vẫn giữ để chốt tiếp");
  const r2 = chot(h, { now: T0 + 3370e3 + 1000 });
  assert.ok(r2 && r2.giay >= 37, JSON.stringify(r2 && r2.giay));
  assert.equal(h.srv.ut.du, 0);
  console.log("PASS phần dư < 90 giây không bị bỏ");
}

{
  const h = doBai(hero(), 19, 8);
  h.srv.ut.knNgay = ymdVN(T0);
  h.srv.ut.knDa = UT.killNgay;
  danhDau(h, { bay: T0, zone: 19, auto: true });
  const r = chot(h, { now: T0 + 3600e3 });
  assert.equal(r.hetKill, 1);
  assert.equal(r.giay, 0);
  assert.equal(h.srv.ut.fr, 0);
  console.log(`PASS trần ${UT.killNgay} kill/ngày → hết lượt, không trừ giờ`);
}

{
  assert.equal(THAN_HANH.duocDung(341, 60, {}), true);
  assert.equal(THAN_HANH.duocDung(342, 60, {}), true);
  assert.equal(THAN_HANH.duocDung(44, 60, {}), false);
  console.log("PASS Thần Hành Phù dùng được ở bãi luyện công 341/342, vẫn cấm 44");
}

{
  const C = JSON.parse(readFileSync(new URL("../src/travel-catalog.json", import.meta.url), "utf8"));
  assert.equal(C.zones["341"].minLevel, 75);
  assert.equal(C.zones["342"].minLevel, 75);
  console.log("PASS bãi 341/342 yêu cầu cấp 75 (khớp quái cấp 95)");
}

console.log("uy-thac-an-toan ok");
