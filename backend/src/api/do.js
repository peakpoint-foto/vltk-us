// Endpoint /api/do  (tách từ index.js)
import { GIA_BAN_NGUON } from "../gia-ban-nguon.js";
import { duocChuyenNhuong, LOI_KHONG_CHUYEN_NHUONG } from "../chuyen-nhuong.js";
import { giaMuaNguon,coCuaHangNguon,cuaHangNguonGan,giaMuaChuanBi } from "../gia-mua-nguon.js";
import IX from "../tb-index.json";
import { SO_O, json, loi } from "../util.js";
import TK_SHOP from "../tong-kim-shop.json";
import GIA from "../gia-mon.json";
import { giaBanMon } from "../gia-ban-mon.js";
import GIA_THUOC from "../gia-thuoc.json";
import HANG_BAN from "../hang-ban.json";
import { GH, canhBao } from "../gioihan.js";
import { nhanMon } from "../tui.js";
import { moThuSoNhap, LETTER_ITEMS } from "../so-nhap-thu.js";
import LIMIT from "../skill-gioi-han.json";
import CH from "../cua-hang.json";
import { diemKyNang } from "../luyen.js";
import { dat as datLuoi, chuanO } from "../luoi.js";
import { KHO_ACTS, xuLyKho } from "../kho.js";
import { THANH_ACTS, xuLyThanh } from "../thanh.js";
import { vangDungO } from "../chiso.js";
import { groundDB } from "../dat-ben.js";
import { chayNT } from "../nguyentu.js";
import {activityOwner,activityWrite} from '../activity-schema.js';
import {consumeDrinks} from '../drink.js';
import {exchangeFromInventory} from './exchange.js';
import {privateManaEnabled,settlePrivateMana,privateManaSnapshot} from '../private-mana.js';
import {drinkSnapshot} from '../drink-stream.js';
import {dungVatPham,chieuBuff} from '../vat-dung.js';

// Giá bán native đã đối chiếu dùng giá riêng; món còn lại giữ cấu hình hiện có (gia-ban-mon.js, dùng chung với ủy thác).
export const giaBan = giaBanMon;

// NÂNG CHIÊU (11/11/2026): máy chủ kiểm trần + quỹ điểm rồi tăng 1 cấp. Client gọi `act:"nang", k` khi
// bấm nâng chiêu — từ nay cấp chiêu không đi qua `PUT /api/nv` nữa.
export const nangChieu = (hero, id) => {
  const g = LIMIT.chieu[String(id)];
  if (!g) return { ok: 0, loi: "Chiêu không có trong bảng" };
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const cap = Math.max(0, Number((hero.skills || {})[String(id)]) || 0);
  // Chiêu phổ thông phải nhận từ Võ sư, không tự học qua nút cộng điểm.
  if ((id >= 445 && id <= 449 || id >= 534 && id <= 538) && cap < 1) return { ok: 0, loi: "Hãy học quyền pháp từ Võ sư trước" };
  if (id >= 534 && id <= 538) return { ok: 0, loi: "Quyền pháp này lên cấp bằng độ luyện" };
  const toiDa = Math.min(g.max, lvl - g.req + 1);
  if (cap >= toiDa) return { ok: 0, loi: "Đã tới cấp tối đa của chiêu" };
  const d = diemKyNang(hero);
  if (d.con < 1) return { ok: 0, loi: "Không đủ điểm kỹ năng" };
  hero.skills = hero.skills || {};
  hero.skills[String(id)] = cap + 1;
  hero.skPts = diemKyNang(hero).con;
  return { ok: 1, cap: cap + 1, skPts: hero.skPts };
};

// không lấy giá client gửi (client cũ gửi giá trong khung mua). null = cửa hàng không bán món này.
export const giaMua = (k) => {
  const pc = Number((GIA.gia || {})[String(k)]) || 0;
  if (pc > 0) return pc;
  const th = Number((GIA_THUOC.gia || {})[String(k)]) || 0;
  return th > 0 ? th : null;
};

// Ô trang bị của client (itemdb.js SLOT_OF + Ring2) và nhóm món → ô được phép (KIỂM PHÁT HÀNH 11/11/2026)
const NHOM_O = { meleeweapon: ["Weapon"], rangeweapon: ["Weapon"], armor: ["Cloth"], helm: ["Cap"], ring: ["Ring1", "Ring2"], amulet: ["Necklace"],
  boot: ["Shoes"], belt: ["Sash"], cuff: ["Bangle"], pendant: ["Pendant"], horse: ["Horse"] };
const O_HOP_LE = new Set(["Weapon", "Cloth", "Ring1", "Ring2", "Necklace", "Shoes", "Sash", "Cap", "Bangle", "Pendant", "Horse", "Mask", "Mantle", "Signet", "Shipin"]);

export async function doVat(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Mặc / tháo / bán / vứt / dùng vật phẩm (client: net.js doItem -> POST /api/do {o, act, …}).
    // Trả {nv: hero} để client áp bằng applyServer (Object.assign(hero, j.nv)).
    const body = await request.json().catch(() => ({}));
    if(typeof body?.act!=='string')return loi(400,'Thao tác hành trang không hợp lệ.','inventory-action');
    const slot = Number(body.o) | 0;
    if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
    const raw=env.DB.raw;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?")
      .bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy mở lại hành trang');
    if(body.act==='doiXu'){
      if(!c.env.REALM_ID)return loi(409,'Phiên bản này không đổi ngân lượng sang Xu.','mint-forbidden');
      return exchangeFromInventory(c,body,row);
    }
    // Paid Xu shops stay closed in realm deployments; single-realm keeps its current flow.
    if(c.env.REALM_ID&&(body.act==='muaKtc'||body.act==='moRuong'))return loi(409,'Dịch vụ trả Xu này chưa mở trong phiên bản thử nghiệm.','legacy-xu-shop-disabled');
    const hero = JSON.parse(row.data);
    const before=structuredClone(hero);
    const consumed=consumeDrinks(hero,body.uong,undefined,row.id);
    if(consumed.error)return loi(409,consumed.error,consumed.code);
    let bag = Array.isArray(hero.bag) ? hero.bag : [];hero.bag=bag;
    const equip = hero.equip && typeof hero.equip === "object" ? hero.equip : {};
    const act = String(body.act || "");
    const u = Number(body.u) | 0;
    const timTrongTui = () => bag.find((b) => b && Number(b.u) === u && (Number(b.n) || 0) > 0);
    const bot1 = (b) => {
      b.n = (Number(b.n) || 0) - 1;
      if (b.n <= 0) {
        const i = bag.indexOf(b);
        if (i >= 0) bag.splice(i, 1);
      }
    };
    let msg = "";
    if (act === "ban" && (LETTER_ITEMS.has(timTrongTui()?.k) || timTrongTui()?.k === "qk:142")) return loi(409, "Vật phẩm nhiệm vụ không thể bán");
    let vut = null, them = null;
    const sql=[];
    // G1: kiểm "đứng gần cửa hàng" theo VỊ TRÍ MÁY CHỦ GIỮ (hero.srv.vt, nhip.js ghi) thay vì hero.viTri
    // do client khai. Hai hệ toạ độ trùng nhau (srv.vt lấy từ chính x/y client gửi ở nhịp, cùng không gian
    // với toạ độ đã quy đổi trong cua-hang.json). Chưa có nhịp nào thì mới dùng hero.viTri (nhân vật mới).
    const gan = () => {
      if(coCuaHangNguon(hero))return cuaHangNguonGan(hero).length>0;
      const svt = hero.srv && hero.srv.vt;
      const vt = svt && Number(svt.t) > 0 ? svt : (hero.viTri || {});
      return (CH.shops || []).some((s) => Number(s.bai) === Number(vt.z) && Math.hypot(Number(vt.x) - s.x, Number(vt.y) - s.y) <= (CH.banKinh || 400));
    };
    const het0 = chuanO(bag);   // món chưa có ô (máy chủ cấp khi túi đầy) được xếp lại; thao tác làm tăng số món không có ô bị từ chối ở cuối
    // `dat` có z = vứt xuống đất (tương thích bản cũ); không có z = kéo-thả trong túi (client windows.js _handToBag)
    const khoAct = KHO_ACTS.has(act) && !(act === "dat" && body.z != null);
    if (khoAct || THANH_ACTS.has(act)) {
      const ng = { env, nd, slot, hero, bag, equip, body, act, sql, gan, ...(coCuaHangNguon(hero)?{nativeBuy:k=>giaMuaChuanBi(hero,k)}:{}), hangBan: (k) => (HANG_BAN.tatCa || []).includes(k), gia: { ban: giaBan, mua: giaMua } };
      const r = khoAct ? await xuLyKho(ng) : await xuLyThanh(ng);
      if (r.loi) {
        if(sql.length)await chayNT(raw,[...activityWrite(raw,nd.id,slot,before,row),...sql]);
        return loi(409, r.loi);
      }
      bag=hero.bag;
      msg = r.msg || ""; them = r.them || null;
    } else if (act === "mac" && u) {
      const oSlot = String(body.slot || "khac");
      const b = timTrongTui();
      if (!b) return loi(409, "Không có vật phẩm trong túi");
      // KIỂM PHÁT HÀNH 11/11/2026: ô phải thuộc danh sách ô thật và hợp với loại món; cấp mặc ≥ cấp yêu cầu (bảng PC tb-index.json)
      const kM = String(b.k || "srv:" + u), [nhom, idStr] = kM.split(":");
      if (!O_HOP_LE.has(oSlot)) return loi(409, "Ô trang bị không hợp lệ");
      if (NHOM_O[nhom] && !NHOM_O[nhom].includes(oSlot)) return loi(409, "Món này không mặc vào ô " + oSlot);
      const vang = nhom === "hk" ? vangDungO(kM, oSlot) : null;
      if (nhom === "hk" && !vang) return loi(409, "Món này không mặc vào ô " + oSlot);
      const dong = IX.mon?.[nhom]?.find((r) => String(r[0]) === idStr);
      const cap = vang?.lv ?? Number(dong?.[1] || 0);
      if ((Number(hero.lvl) || 1) < cap) return loi(409, `Cần cấp ${cap} để mặc (bạn cấp ${Number(hero.lvl) || 1})`);
      if (Number(b.het) > 0 && Number(b.het) <= Date.now()) return loi(409, "Vật phẩm đã quá hạn sử dụng");
      if (hero.khoa) return loi(409, "Trang bị đã bị khóa mã rương, không thể thao tác!");
      // giữ nguyên dòng xanh `d`, cấp `m`… của món (trước đây chỉ giữ {u,n,k} nên mặc vào là mất dòng xanh)
      const { x: ox, y: oy, ...phan } = b, moi = { ...phan, n: 1, k: b.k || "srv:" + u };
      const cu = equip[oSlot];
      bot1(b);
      equip[oSlot] = moi;
      if (cu) { delete cu.x; delete cu.y; if (!datLuoi(bag, cu, ox, oy)) datLuoi(bag, cu) || bag.push(cu); }
      msg = "Đã mặc vật phẩm " + u;
    } else if (act === "thao") {
      const oSlot = String(body.slot || "");
      if (!equip[oSlot]) return loi(409, "Ô trang bị đang trống");
      if (hero.khoa) return loi(409, "Trang bị đã bị khóa mã rương, không thể thao tác!");
      const cu = equip[oSlot]; delete cu.x; delete cu.y;
      const trung = bag.find((b) => b && Number(b.u) === Number(cu.u));
      if (trung) trung.n = (Number(trung.n) || 0) + (Number(cu.n) || 1);
      else if (!datLuoi(bag, cu, body.x, body.y) && !(body.x != null && datLuoi(bag, cu))) bag.push(cu);
      delete equip[oSlot];
      msg = "Đã tháo trang bị";
    } else if (act === "ban" && u) {
      const b = timTrongTui();
      if (!b) return loi(409, "Không có vật phẩm trong túi");
      // KIỂM PHÁT HÀNH 11/11/2026: trả tiền cho ĐÚNG số món bị trừ (1). Trước đây tính tiền SAU bot1 nên một lần bán
      // 1 món trong chồng n được trả giá × (n−1) ⇒ mua 99 bán lại lãi ×19,6 mỗi vòng (tools/kiem-phat-hanh/gia-mao-kt.mjs ca S1).
      const tien = giaBan(b.k || "srv:" + u);
      bot1(b);
      hero.gold = (Number(hero.gold) || 0) + tien;
      msg = "Đã bán vật phẩm " + u + " được " + tien + " lượng";
    } else if (act === "vut" && u && body.z == null) {
      const b = timTrongTui();
      if (!b) return loi(409, "Không có vật phẩm trong túi");
      bot1(b);
      msg = "Đã vứt vật phẩm " + u;
    } else if (act === "mua") {
      // MUA Ở CỬA HÀNG NPC (11/11/2026): client windows.js gọi doItem({act:"mua", k, n}) nhưng trước
      // đây server không có nhánh này -> 400 "act chưa hỗ trợ" (không mua được thuốc). Nay máy chủ
      // lấy giá trong bảng PC, trừ ngân lượng, cộng món vào túi do CHÍNH MÁY CHỦ giữ.
      const k = String(body.k || "").slice(0, 40);
      const n = Number(body.n??1);
      if(!Number.isSafeInteger(n)||n<1||n>99)return loi(400,'Số lượng mua không hợp lệ (1–99)');
      // phải đứng gần NPC bán hàng (bảng cua-hang.json, toạ độ web đã quy đổi)
      if(body.shop==null&&coCuaHangNguon(hero))return loi(409,'Hãy chọn cửa hàng để mua đúng mặt hàng');
      const native = body.shop != null ? giaMuaNguon(hero, body.shop, k, body.goods) : null;
      if (native?.error) return loi(409, native.error);
      if (!native && !gan()) return loi(409, "Phải đứng gần cửa hàng để mua");
      // chỉ bán món có trong cửa hàng PC (settings/buysell.txt + goods.txt → hang-ban.json). Chưa biết người chơi
      // đứng ở NPC nào nên kiểm theo hợp của mọi cửa hàng; ngoài PC (đồ rơi/sự kiện) không mua được bằng lượng.
      if (!native && !(HANG_BAN.tatCa || []).includes(k)) return loi(409, "Cửa hàng không bán món này: " + k);
      const gia = native ? native.gia : giaMua(k);
      if (gia == null) return loi(409, "Cửa hàng không bán món này: " + k);
      const tong = gia * n;
      if ((Number(hero.gold) || 0) < tong) return loi(409, `Không đủ ngân lượng (cần ${tong})`);
      if(!nhanMon(hero,{...(native?.item || {k}),n}))return loi(409,'Hành trang không đủ chỗ nhận vật phẩm');
      bag=hero.bag;hero.gold = (Number(hero.gold) || 0) - tong;
      msg = `Mua ${n} × ${k} — ${tong} lượng`;
    } else if ((act === "dat" || act === "vut") && u) {
      // VỨT MÓN XUỐNG ĐẤT cho cả bãi thấy (client windows.js: kéo món ra ngoài → dat {u,x,y}).
      // Trước đây server không có nhánh này -> 400, không vứt được đồ. Món vào danh sách chung của phòng
      // (5 phút), ai nhặt trước thì mất.
      const b = timTrongTui();
      if (!b) return loi(409, "Không có vật phẩm trong túi");
      // R3: vứt xuống đất cũng là chuyển nhượng (người cùng bãi nhặt được) → chặn món cấm.
      if (!duocChuyenNhuong(b)) return loi(409, LOI_KHONG_CHUYEN_NHUONG);
      const z = Number(body.z ?? (hero.viTri || {}).z ?? 0) | 0;
      if (z <= 0) return loi(409, "Bãi vứt vật phẩm không hợp lệ");
      const g = "u" + crypto.randomUUID();
      vut = { ...b, g, k: b.k || "srv:" + u, n: 1, sl: 1, x: Math.round(Number(body.x) || 0), y: Math.round(Number(body.y) || 0), z, t: Date.now() };
      bot1(b);
      msg = "Đã vứt vật phẩm " + u;
    } else if (act === "nang") {
      const id = Number(body.k) | 0;
      const r = nangChieu(hero, id);
      if (!r.ok) return loi(409, r.loi);
      msg = `Nâng chiêu ${id} lên cấp ${r.cap} (còn ${r.skPts} điểm)`;
    } else if (act === "muaTk") {
      // mua bằng điểm Tống Kim (Quân Nhu quan) — giá lấy từ bảng phía máy chủ
      const k = String(body.k || "");
      const iid = Number(k.split(":").pop()) || Number(body.u) || 0;
      const n = Number(body.n??1);
      if(!Number.isSafeInteger(n)||n<1||n>99)return loi(400,'Số lượng mua không hợp lệ (1–99)');
      const row2 = TK_SHOP.find(([id]) => Number(id) === iid);
      if (!row2) return loi(409, "Quân Nhu quan không bán món này");
      const tong = Number(row2[1]) * n;
      if ((Number(hero.diemTk) || 0) < tong) return loi(409, "Không đủ điểm Tống Kim");
      if(!nhanMon(hero,{k:'srv:'+iid,n}))return loi(409,'Hành trang không đủ chỗ nhận vật phẩm');
      bag=hero.bag;hero.diemTk = (Number(hero.diemTk) || 0) - tong;
      msg = `Mua ${n} món (${iid}) — ${tong} điểm Tống Kim`;
    } else if (act === "dung" && u) {
      const b = timTrongTui();
      if (!b) return loi(409, "Không có vật phẩm trong túi");
      if (LETTER_ITEMS.has(b.k) && body.k !== b.k) return loi(409, "Thư trong ô này đã thay đổi — hãy chọn lại vật phẩm");
      // server1 script/item/ib/zimudai.lua removes exactly one command and
      // sets permanent partner-bag level10. Local UID never identifies a type.
      const letter = moThuSoNhap(hero, b);
      if (letter) {
        if (letter.error) return loi(409, letter.error);
        bag = hero.bag = letter.bag; hero.taskPc = letter.taskPc; msg = letter.msg;
        if (letter.letter) them = { soNhapLetter: letter.letter };
      } else if (String(b.k) === "ms:1427") {
        if(hero.srv?.tmVinhVien===1)return loi(409,'Túi tử mẫu đã được khai mở vĩnh viễn');
        hero.srv={...hero.srv,tmVinhVien:1};
        bot1(b);
        msg = "Đã khai mở túi tử mẫu vĩnh viễn";
      } else {
        // K1 (16/11/2026): công dụng theo script server1 — backend/src/vat-dung.js
        const kq = dungVatPham(hero, b, body);
        if (!kq) return loi(409,'Vật phẩm này chưa có cách sử dụng trên máy chủ — vật phẩm được giữ lại');
        if (kq.loi) return loi(409, kq.loi);
        bag = hero.bag;   // nhanMon thay mảng túi
        if (kq.bot) {
          const conB = bag.find((x) => x && Number(x.u) === u && x.k === b.k) || b;
          bot1(conB);
          if (kq.conLai > 0 && !nhanMon(hero, { k: b.k, n: 1, con: kq.conLai })) return loi(409, "Hành trang đã đầy — dọn túi rồi thử lại");
          bag = hero.bag;
        }
        msg = kq.msg || "";
        them = kq.them || null;
      }
    } else {
      return loi(400, "act chưa hỗ trợ: " + act);
    }
    if (chuanO(bag) > het0) return loi(409, "Hành trang đã đầy — dọn túi rồi thử lại");
    hero.bag = bag;
    hero.equip = equip;
    if(privateManaEnabled(hero))settlePrivateMana(hero,row.id);
    if (vut) {
      await groundDB(env);
      await chayNT(raw, [
        ...activityWrite(raw, nd.id, slot, hero, row),
        raw.prepare("INSERT INTO ground_items(id,zone,item,expires) VALUES(?,?,?,?)")
          .bind(vut.g, vut.z, JSON.stringify(vut), vut.t + 300000),
      ]);
    } else await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),...sql]);
    chieuBuff(hero);
    return json({ nv: hero, msg, character:{cid:row.id,ver:row.ver+1,epoch:hero.srv?.travelEpoch??0}, drinks:drinkSnapshot(hero,row.id), ...(consumed.health||privateManaEnabled(hero)?{nhipBo:{uong:consumed.count,hp:consumed.health,...(privateManaEnabled(hero)?{mana:privateManaSnapshot(hero,row.id)}:{})}}:{}), ...(vut ? { vut } : {}), ...(them || {}) });
}
