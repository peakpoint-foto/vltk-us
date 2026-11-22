// CÔNG DỤNG VẬT PHẨM (K1, 16/11/2026) — POST /api/do {act:"dung", u, k, chon?, so?}.
// Trước đây máy chủ chỉ xử lý thư Sơ nhập và Tử Mẫu Lệnh; Kỳ Trân Các vẫn bán ~65 món dùng không được.
// Luật theo script server1 (server clone/server1/script); bảng tham số: backend/src/vat-dung.json (tools/chuan-hoa/vat-dung.mjs).
//   sach        item/skillbook.lua LearnSkillByBook: đúng phái, cấp ≥ 80, chưa có chiêu → AddMagic(chiêu, 1 | 0)
//   daiThanh    item/dachengmiji_90.lua / _120.lua: chọn chiêu 90/120 đã học (cấp ≠ 20) → cấp 20
//   sach120     task/lv120skill/item/lv120skillbook.lua: có phái, cấp ≥ 120, chưa học chiêu 120 → chiêu 120 cấp 1
//   matTich     item/wulin-miji.lua: cấp ≥ 80, tối đa 15 lần (task 80) → +1 điểm kỹ năng
//   tayTuy      item/xisui-jing.lua: cấp ≥ 80, tối đa 15 lần (task 81) → +1..5 điểm tiềm năng theo cấp 80–89
//   laHan       item/tie-luohan.lua: cấp ≤ 130, kinh nghiệm theo bậc cấp, tối đa 150.000.000/ngày
//   trangThai   item/xiancaolu*.lua …: trạng thái có hạn; Tiên Thảo Lộ không dùng chồng, bản Đặc Biệt thay bản thường
//   ngua, leBaoMon  item/market_pack.lua: nhận ngựa / món, hạn 43200 phút (30 ngày)
//   leBao, leBaoNhieu, phucDuyen, hieuUng, huanCong (item/jungongpai.lua)
// Loại chưa cài (kimTe, choHoangKim, phuQuy, leBaoVa, biBaoVd, ruongDaTau, tkDoi, tkHoi, phiPhong, nop…)
// trả lỗi như cũ và KHÔNG được bán (coTheBan) — xem docs/K1-KTC/README.md.
import VD from "./vat-dung.json";
import LIMIT from "./skill-gioi-han.json";
import { nhanMon, themMonRieng } from "./tui.js";
import { doXanhTheoCap } from "./trangbi.js";
import { THAN_HANH, diemHoiSinhGanNhat } from "./than-hanh.js";
import { savedMovementPosition } from "./movement-anchor.js";
import TK from "./tong-kim.json";
import PH from "./phong-hoa.json";
import { activityZone } from "./activity-exit.js";
import { W as LUOI_W, H as LUOI_H, kichO } from "./luoi.js";
import { congExp } from "./thuong.js";

const NGAY = 86400e3;
const HAN_MARKET_PACK = 43200 * 60e3; // market_pack.lua nExpiredTime = 43200 phút
const LUYEN = new Set(LIMIT.luyen);
const ten = (id) => VD.tenChieu[String(id)] || `chiêu ${id}`;
const lvlOf = (hero) => Math.max(1, Number(hero.lvl) || 1);
const facOf = (hero) => (hero.fac === null || hero.fac === undefined || hero.fac === "" ? -1 : Number(hero.fac));
const coChieu = (hero, id) => !!hero.skills && Object.hasOwn(hero.skills, String(id));
const ngayVN = (now) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
const srvOf = (hero) => (hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {}));
const ok = (msg, o = {}) => ({ bot: 1, msg, ...o });
const tuChoi = (loi) => ({ loi });

export function hocChieu(hero, id, cap) {
  hero.skills = hero.skills && typeof hero.skills === "object" ? hero.skills : {};
  hero.skMin = hero.skMin && typeof hero.skMin === "object" ? hero.skMin : {};
  hero.skills[String(id)] = cap;
  // chiêu học từ sách không tốn điểm kỹ năng (diemKyNang trừ skMin)
  if (!LUYEN.has(id)) hero.skMin[String(id)] = Math.max(Number(hero.skMin[String(id)]) || 0, cap);
  hero.books = [...new Set([...(Array.isArray(hero.books) ? hero.books : []), id])];
}

// ---------- trạng thái vật phẩm: lưu hạn tuyệt đối ở hero.srv.buffHet, client đọc hero.buff = giây còn lại
export function buffConLai(hero, now = Date.now()) {
  const het = hero && hero.srv && hero.srv.buffHet && typeof hero.srv.buffHet === "object" ? hero.srv.buffHet : {};
  const out = {};
  for (const [k, t] of Object.entries(het)) { const s = Math.floor((Number(t) - now) / 1000); if (s > 0) out[k] = s; }
  return out;
}
export function chieuBuff(hero, now = Date.now()) {
  const srv = srvOf(hero), het = srv.buffHet && typeof srv.buffHet === "object" ? srv.buffHet : {};
  for (const [k, t] of Object.entries(het)) if (!(Number(t) > now)) { delete het[k]; if (srv.buffNguon) delete srv.buffNguon[k]; }
  srv.buffHet = het;
  hero.buff = buffConLai(hero, now);
  return hero.buff;
}
// Tiên Thảo Lộ thường mất tác dụng khi chết (bản Đặc Biệt 8 giờ và các hoàn khác giữ). Trả true nếu đã xóa.
export function matKhiChet(hero) {
  const srv = hero && hero.srv;
  if (!srv || !srv.buffHet || !(Number(srv.buffHet.x2) > 0)) return false;
  if (srv.buffNguon && srv.buffNguon.x2 === "dacBiet") return false;
  delete srv.buffHet.x2; if (srv.buffNguon) delete srv.buffNguon.x2;
  hero.buff = buffConLai(hero);
  return true;
}
export const coBuff = (hero, k, now = Date.now()) => Number(((hero.srv || {}).buffHet || {})[k]) > now;
// hệ số kinh nghiệm đánh quái từ trạng thái vật phẩm (Tiên Thảo Lộ: buff.kinhNghiem)
export function heSoKinhNghiem(hero, now = Date.now()) {
  let k = 1;
  for (const id of Object.keys(buffConLai(hero, now))) { const T = VD.buff[id]; if (T && Number(T.kinhNghiem) > 1) k = Math.max(k, Number(T.kinhNghiem)); }
  return k;
}

const H = {
  sach(hero, d) {
    const id = Number(d.chieu), tenSach = `quyển sách`;
    if (facOf(hero) !== Number(d.phai)) return tuChoi(`Bạn cầm lấy ${tenSach} nghiên cứu cả nửa ngày, kết quả cũng không lĩnh ngộ được gì.`);
    if (lvlOf(hero) < Number(d.cap || 80)) return tuChoi(`Bạn cầm lấy ${tenSach} nghiên cứu cả nửa ngày, kết quả lĩnh ngộ được rất ít.`);
    if (coChieu(hero, id)) return tuChoi(`Bạn đã nghiền ngẫm ${tenSach} nhưng cũng không học được gì thêm.`);
    hocChieu(hero, id, VD.sachCap0.includes(id) ? 0 : 1);
    return ok(`Đã học được kỹ năng ${ten(id)}.`);
  },
  daiThanh(hero, d, b, body) {
    const fac = facOf(hero);
    if (fac < 0) return tuChoi("Hình như quyển sách này miêu tả võ công cao cấp của các đại môn phái, ngươi không thể hiểu sự huyền cơ của nó.");
    const ds = (Number(d.moc) === 120 ? VD.phai[fac]?.[120] : VD.daiThanh90[fac]) || [];
    const chon = ds.filter((id) => coChieu(hero, id) && Number(hero.skills[String(id)]) < 20);
    if (!chon.length) return tuChoi("Kỹ năng đạt đến cấp cao nhất hoặc vẫn chưa học.");
    const muon = Number(body.chon) | 0;
    if (!muon) return { bot: 0, msg: "", them: { chon: chon.map((id) => [id, ten(id), Number(hero.skills[String(id)]) || 0]) } };
    if (!chon.includes(muon)) return tuChoi("Kỹ năng này không nâng được bằng bí kíp này.");
    hero.skills[String(muon)] = 20;
    // Item-granted level: record it in skMin (like class entry / hocChieu). skMin costs no skill points for LUYEN
    // skills, but it lifts the lvl-req+1 per-level cap that the PUT /api/nv validator applies; without it every
    // autosave of a low-level character raised a false 'nv-so-ao' anti-cheat alert.
    hero.skMin = hero.skMin && typeof hero.skMin === "object" ? hero.skMin : {};
    hero.skMin[String(muon)] = Math.max(Number(hero.skMin[String(muon)]) || 0, 20);
    return ok(`${ten(muon)} đạt cấp 20.`);
  },
  sach120(hero, d) {
    const fac = facOf(hero);
    if (fac < 0) return tuChoi("Chưa gia nhập môn phái, không thể học kỹ năng này!");
    if (lvlOf(hero) < Number(d.cap || 120)) return tuChoi("Đẳng cấp chưa đủ 120, không thể học kỹ năng này!");
    const id = (VD.phai[fac]?.[120] || [])[0];
    if (!id || (srvOf(hero).lv120 | 0) > 0 || coChieu(hero, id)) return tuChoi("Đã lĩnh hội được kỹ năng 120 rồi, còn muốn học thêm nữa sao?");
    hocChieu(hero, id, 1);
    srvOf(hero).lv120 = id;
    return ok(`Đã học được kỹ năng ${ten(id)}.`);
  },
  matTich(hero, d) {
    const lan = Math.max(0, Number(hero.mt) || 0);
    if (lvlOf(hero) < Number(d.cap || 80)) return tuChoi("Bạn cầm quyển Võ Lâm Mật Tịch nghiên cứu cả nửa ngày, kết quả lĩnh ngộ chút ít.");
    if (lan >= Number(d.toiDa || 15)) return tuChoi("Bạn đã đọc Võ Lâm Mật Tịch rất kỹ, không ngộ thêm được điều gì.");
    hero.mt = lan + 1; // diemKyNang cộng hero.mt vào tổng điểm kỹ năng
    return ok(`Đọc Võ Lâm Mật Tịch: +1 điểm kỹ năng (đã dùng ${hero.mt}/${d.toiDa || 15}).`);
  },
  tayTuy(hero, d) {
    const srv = srvOf(hero), lan = Math.max(0, Number(srv.ttLan) || 0), lvl = lvlOf(hero);
    if (lvl < Number(d.cap || 80) || lan >= Number(d.toiDa || 15)) return tuChoi("Bạn đã xem kỹ quyển Tẩy Tủy Kinh nhưng không thể hiểu.");
    const diem = Math.floor((Math.min(lvl, 89) - 80) / 2) + 1;
    hero.tiemNangThem = Math.max(0, Number(hero.tiemNangThem) || 0) + diem;
    hero.pts = Math.max(0, Number(hero.pts) || 0) + diem;
    srv.ttLan = lan + 1;
    return ok(`Bạn đã đọc Tẩy Tủy Kinh, nhận được ${diem} điểm tiềm năng (đã dùng ${srv.ttLan}/${d.toiDa || 15}).`);
  },
  laHan(hero, d, b, body, now, rnd) {
    const lvl = lvlOf(hero);
    if (lvl > 130) return tuChoi("Bạn cùng với Thiết La Hán đối luyện hơn nửa ngày, kết quả không thu được hiệu quả gì.");
    const srv = srvOf(hero), hom = ngayVN(now);
    if (!srv.laHan || srv.laHan.ngay !== hom) srv.laHan = { ngay: hom, kn: 0 };
    const bac = d.kn[Math.floor((Math.min(lvl, 100) - 1) / 10)];
    const r = 1 + Math.floor(rnd() * 100);
    const kn = r > bac[1] ? Math.floor((bac[0] * r) / 200) : bac[0];
    if (kn + srv.laHan.kn > 150000000) return tuChoi("Đại hiệp đã thu được kinh nghiệm cao nhất từ hoạt động này.");
    srv.laHan.kn += kn;
    const len = congExp(hero, kn);
    return ok(`Đối luyện với Thiết La Hán: +${kn.toLocaleString("vi-VN")} kinh nghiệm${len ? `, lên ${len} cấp` : ""}.`);
  },
  trangThai(hero, d, b, body, now) {
    const T = VD.buff[d.buff];
    if (!T) return tuChoi("Vật phẩm này chưa có cách sử dụng trên máy chủ — vật phẩm được giữ lại");
    chieuBuff(hero, now);
    const srv = srvOf(hero), het = srv.buffHet, nguon = (srv.buffNguon = srv.buffNguon && typeof srv.buffNguon === "object" ? srv.buffNguon : {});
    const giay = Math.max(1, Number(d.giay) || 1), dangCo = Number(het[d.buff]) > now;
    if (d.buff === "x2") { // xiancaolu.lua / xiancaolu_special.lua
      const dacBiet = giay > 3600;
      if (dangCo && (nguon.x2 === "dacBiet" || !dacBiet)) return tuChoi(nguon.x2 === "dacBiet" ? "Bạn đang sử dụng Tiên Thảo Lộ Đặc Biệt, không cần dùng thêm nữa." : "Bạn đang sử dụng Tiên Thảo Lộ, không cần dùng thêm nữa.");
      nguon.x2 = dacBiet ? "dacBiet" : "thuong";
    } else if (dangCo && !d.lamMoi) return tuChoi(`Đang có hiệu lực ${T.n || ""} — dùng thêm không có tác dụng.`.replace("  ", " "));
    if (d.nhom) for (const [k, v] of Object.entries(VD.items)) if (v.dung.nhom === d.nhom && v.dung.buff !== d.buff) delete het[v.dung.buff];
    het[d.buff] = now + giay * 1000;
    chieuBuff(hero, now);
    return ok(`Đã dùng ${T.n || "vật phẩm"}: ${T.d || ""}, hiệu lực ${giay >= 3600 ? Math.round(giay / 3600) + " giờ" : Math.round(giay / 60) + " phút"}.`);
  },
  ngua(hero, d, b, body, now) {
    if (Number(b.het) > 0 && Number(b.het) - now <= 60e3) return tuChoi("Vật phẩm đã quá hạn sử dụng");
    if (!nhanMon(hero, { k: d.ngua, n: 1, het: now + (Number(d.ngay) ? Number(d.ngay) * NGAY : HAN_MARKET_PACK) })) return tuChoi("Xin hãy sắp xếp lại hành trang!");
    return ok("Nhận được vật phẩm!");
  },
  leBaoMon(hero, d, b, body, now) {
    if (!nhanMon(hero, { k: d.mon, n: 1, het: now + HAN_MARKET_PACK })) return tuChoi("Xin hãy sắp xếp lại hành trang!");
    return ok("Mở ra vật phẩm mua ở Kỳ Trân Các");
  },
  leBaoNhieu(hero, d) {
    if (!nhanMon(hero, { k: d.mon, n: Math.max(1, Number(d.so) || 1) })) return tuChoi("Xin hãy sắp xếp lại hành trang!");
    return ok(`Nhận được ${d.so} ${VD.items[d.mon]?.n || "vật phẩm"}.`);
  },
  leBao(hero, d, b, body) {
    const con = Math.max(0, Number(b.con ?? d.so) || 0);
    if (!con) return ok("Trong bao không còn viên nào.");
    const so = Number(body.so) | 0;
    if (!so) return { bot: 0, msg: "", them: { hoiSo: con, con } };
    const n = Math.max(1, Math.min(con, so));
    if (!nhanMon(hero, { k: d.thuoc, n })) return tuChoi("Hành trang không đủ chỗ nhận thuốc");
    // bao đã mở thành một món riêng còn (con - n) viên; hết thì mất
    return { bot: 1, msg: `Rút ${n} viên — trong bao còn ${con - n} viên.`, conLai: con - n };
  },
  phucDuyen(hero, d) {
    hero.pd = hero.pd && typeof hero.pd === "object" ? hero.pd : {};
    hero.pd.diem = Math.max(0, Number(hero.pd.diem) || 0) + Math.max(0, Number(d.diem) || 0);
    return ok(`Tăng ${d.diem} điểm Phúc duyên (đang có ${hero.pd.diem}).`);
  },
  ruongXanh(hero, d, b, body, now, rnd) { // luật game-moi: 6 ô trống, 1 món xanh theo cấp, 3/4/5/6 dòng = 70/22/7/1 %
    const bag = Array.isArray(hero.bag) ? hero.bag : [];
    const dung = bag.reduce((a, x) => { const [w, h] = kichO(x.k); return a + w * h; }, 0);
    if (LUOI_W * LUOI_H - dung < 6) return tuChoi("Cần ít nhất 6 ô trống trong hành trang mới mở được rương.");
    const mon = doXanhTheoCap(lvlOf(hero), rnd);
    if (!mon) return tuChoi("Cấp của bạn chưa mở được rương này.");
    themMonRieng(hero, mon.k, mon.d, mon.m);
    return ok(`Mở rương nhận được 1 món trang bị xanh (${mon.d.length} dòng thuộc tính).`);
  },
  tuiHoi() { return { bot: 0, msg: "Túi hồi tân thủ tự có tác dụng khi nằm trong hành trang (dưới cấp 60), không cần sử dụng." }; },
  thanHanh(hero, d, b, body) { // shenxingfu.lua — menu; không bao giờ trừ phù (bot 0). Dịch chuyển đi qua /api/travel kind "thanhanh"
    const pos = savedMovementPosition(hero), z = pos ? pos.z : null;
    if ((Number(hero.lvl) || 1) < THAN_HANH.capToiThieu) return tuChoi(`Người chơi phải đạt cấp ${THAN_HANH.capToiThieu} trở lên mới có thể sử dụng Thần Hành Phù.`);
    if (!THAN_HANH.duocDung(z, hero.lvl, { tk: TK.bai, ph: PH.bai, hoatDong: activityZone })) return tuChoi("Hiện tại ngươi không thể sử dụng Thần Hành Phù!");
    const chon = body && body.chon;
    if (chon === "thanh") return { bot: 0, msg: "", them: { di: { loai: "thanh", ds: THAN_HANH.dsThanh() } } };
    if (chon === "luyen") return { bot: 0, msg: "", them: { di: { loai: "luyen", ds: THAN_HANH.dsLuyen() } } };
    if (chon === "hoisinh") {
      const dd = diemHoiSinhGanNhat(pos);
      if (!dd) return tuChoi("Hãy về thành thị / thôn trấn (đứng gần rương chứa đồ) để thiết đặt điểm hồi sinh.");
      hero.revival = dd;
      return { bot: 0, msg: "Đã thiết đặt điểm hồi sinh tại đây — lần sau hồi sinh sẽ về nơi này." };
    }
    return { bot: 0, msg: "", them: { menu: { tieuDe: "Thần Hành Phù có thể đặt điểm hồi sinh, và cũng có thể đi đến nơi thành thị thôn trấn nào đó.", muc: [
      ["thanh", "Sử dụng thuật thần hành đưa đại hiệp đến thành thị / thôn trấn chỉ định"],
      ["luyen", "Đi đến bản đồ luyện công"],
      ["hoisinh", "Thiết đặt điểm hồi sinh (lần sau hồi sinh về nơi này)"]] } } };
  },
  bch(hero, d) { // Bạch Câu Hoàn Đặc Biệt: CHỈ cộng giờ ủy thác (+4 giờ/viên); dùng ủy thác ở uy-thac.js (2 giờ miễn phí/ngày, tối đa 6 giờ/ngày)
    const giay = Math.max(0, Number(d.gio) || 0) * 3600;
    hero.bch = Math.max(0, Number(hero.bch) || 0) + giay;
    const g = Math.floor(hero.bch / 3600), p = Math.floor((hero.bch % 3600) / 60);
    return ok(`Sử dụng Bạch Câu Hoàn Đặc Biệt: +${Number(d.gio) || 0} giờ ủy thác (còn ${g} giờ ${p} phút).`);
  },
  hieuUng(hero, d) { return ok("", { them: { hieuUng: Number(d.chieu) } }); },
  huanCong(hero, d, b, body, now, rnd) { // jungongpai.lua: 30 % / 40 % / 30 %
    let r = rnd() * 100, kn = d.kn[d.kn.length - 1][0];
    for (const [v, p] of d.kn) { if (r < p) { kn = v; break; } r -= p; }
    const len = congExp(hero, kn);
    return ok(`Sử dụng Huân công bài Tống Kim nhận được ${kn.toLocaleString("vi-VN")} điểm kinh nghiệm${len ? `, lên ${len} cấp` : ""}.`);
  },
};

export const LOAI_DA_CAI = new Set(Object.keys(H));
export const congDungCua = (k) => (VD.items[String(k)] || {}).dung || null;
// Kỳ Trân Các / Phúc Duyên chỉ được bán món dùng được: món có công dụng chuột phải mà máy chủ chưa cài thì không bán.
// Món "nop" (nộp cho NPC) và món không có công dụng chuột phải vẫn bán như cũ.
const KHONG_BAN = new Set(["ruongXanh"]); // mở được nhưng không bán (chủ dự án chốt 17/11/2026)
export function coTheBan(k) {
  const d = congDungCua(k);
  if (d && KHONG_BAN.has(d.loai)) return false;
  return !d || d.loai === "nop" || d.loai === "tuMau" || d.loai === "soNhapThu" || LOAI_DA_CAI.has(d.loai);
}

// Trả {loi} | {bot, msg, them, conLai?}. Không ghi gì nếu lỗi (caller không lưu).
export function dungVatPham(hero, b, body = {}, now = Date.now(), rnd = Math.random) {
  const d = congDungCua(b.k);
  if (!d || !H[d.loai]) return null;
  return H[d.loai](hero, d, b, body, now, rnd);
}
