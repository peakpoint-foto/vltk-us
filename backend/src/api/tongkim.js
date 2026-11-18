// Endpoint /api/tong-kim  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import TK_SHOP from "../tong-kim-shop.json";
import {serverTransfer} from '../server-transfer.js';
import TK_DATA from '../tong-kim.json';
import { dat } from "../luoi.js";
import { chayNT, ghiChan, XungDot, SO_LAN_THU } from "../nguyentu.js";
import { tkSchema } from "../tk-schema.js";
import { chotTran, tranChoChot, bienNhanTran, quetTranTreo } from "../tong-kim-chot.js";

const SO_THUONG_NHAN = 6;
const docJson = (v, mac) => { try { const x = JSON.parse(v); return Array.isArray(x) ? x : mac; } catch { return mac; } };

// Đặt món vào túi theo lưới ô; trả về danh sách món chưa có chỗ (hàng chờ nhận).
function traoMon(hero, ds) {
  const bag = Array.isArray(hero.bag) ? hero.bag : (hero.bag = []);
  const conLai = [];
  for (const it of ds) {
    const u = Number(it && it.u) | 0, n = Math.max(1, Number(it && it.n) || 1);
    if (!u) continue;
    const co = bag.find((b) => b && Number(b.u) === u);
    if (co) { co.n = (Number(co.n) || 0) + n; continue; }
    const mon = { u, n, k: (it && it.k) || ("srv:" + u) };
    if (!dat(bag, mon)) conLai.push({ u, n, k: mon.k });
  }
  return conLai;
}

// Áp một biên nhận thưởng vào nhân vật rồi đánh dấu đã nhận trong CÙNG một lô D1.
// Gọi lại được: biên nhận đã nhận thì bỏ qua, nên không bao giờ trả thưởng hai lần.
async function nhanBienNhan(raw, bien) {
  for (let lan = 0; lan < SO_LAN_THU; lan++) {
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(bien.user_id, bien.slot).first();
    if (!row) return null;
    const con = await raw.prepare("SELECT da_nhan, mon, cho_nhan FROM tk_thuong WHERE id = ? AND user_id = ? AND slot = ?").bind(bien.id, bien.user_id, bien.slot).first();
    if (!con) return null;
    const daNhan = Number(con.da_nhan) === 1;
    const choCu = docJson(con.cho_nhan, []);
    if (daNhan && !choCu.length) return null;
    const hv = JSON.parse(row.data);
    const dsMon = (daNhan ? choCu : [...docJson(con.mon, []), ...choCu]).map((it) => ({ ...it }));
    const conLai = traoMon(hv, dsMon);
    // Biên nhận đã trao EXP/vàng rồi thì chỉ chờ chỗ trống cho món — không cộng lại.
    if (!daNhan) {
      hv.exp = (Number(hv.exp) || 0) + (Number(bien.exp) || 0);
      hv.gold = (Number(hv.gold) || 0) + (Number(bien.gold) || 0);
      hv.diemTk = (Number(hv.diemTk) || 0) + (Number(bien.diem) || 0);
      const can = (x) => EXP_TABLE[Math.min(Math.max(x - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      let lv = Math.max(1, Number(hv.lvl) || 1);
      while (lv < EXP_TABLE.length && hv.exp >= can(lv)) { hv.exp -= can(lv); lv += 1; }
      hv.lvl = lv;
    } else if (conLai.length === choCu.length) return null;
    try {
      await chayNT(raw, [
        ...ghiChan(raw, bien.user_id, bien.slot, hv, Number(row.ver) || 0),
        raw.prepare("UPDATE tk_thuong SET da_nhan = 1, cho_nhan = ? WHERE id = ? AND user_id = ? AND slot = ? AND " + (daNhan ? "coalesce(cho_nhan,'[]') = ?" : "da_nhan = 0"))
          .bind(...(daNhan ? [JSON.stringify(conLai), bien.id, bien.user_id, bien.slot, JSON.stringify(choCu)]
                           : [JSON.stringify(conLai), bien.id, bien.user_id, bien.slot])),
        raw.prepare("INSERT INTO chan_nt (x) SELECT NULL WHERE changes() = 0"),
      ]);
      return { hero: hv, mon: dsMon.length - conLai.length, cho: conLai };
    } catch (e) { if (!(e instanceof XungDot)) throw e; }
  }
  return null;
}

// Nhận mọi biên nhận Tống Kim còn chờ của MỘT nhân vật.
async function nhanThuongCho(raw, uid, slot) {
  const ds = await raw.prepare(
    "SELECT id, user_id, slot, exp, gold, diem FROM tk_thuong WHERE user_id = ? AND slot = ? " +
    "AND (da_nhan = 0 OR (cho_nhan IS NOT NULL AND cho_nhan NOT IN ('[]',''))) ORDER BY id").bind(uid, slot).all();
  const nhan = [];
  for (const bien of ds.results || []) {
    const kq = await nhanBienNhan(raw, bien).catch((e) => { if (e instanceof XungDot) return null; throw e; });
    if (kq) nhan.push({ id: bien.id, mon: kq.mon, cho: kq.cho.length, exp: bien.exp, gold: bien.gold, diem: bien.diem });
  }
  return nhan;
}

export async function tongKim(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Tống Kim (net.js tongKim(o,b)): bản tự chủ giữ trạng thái phe/điểm trong D1 và trả đúng hình dạng
    // {mo | vao | luat | shop | tin | nv}; các việc của trận thật (moTran/ketTran) chưa có hệ chiến trường.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    await tkSchema(env.DB);
    const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    // viec quản trị trận (Mộ binh quan phát lệnh) không cần nhân vật của người gọi
    const chiTran = ["moTran", "ketTran", "huyTran", "xemTran"].includes(viec);
    if (!row && !chiTran) return loi(409, "Chưa có nhân vật ở ô này");
    const hero = row ? JSON.parse(row.data) : null;
    const tk = await env.DB.prepare("SELECT phe, diem FROM tong_kim WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    const trangThai = { phe: tk ? tk.phe : -1, diem: tk ? tk.diem : 0 };
    const luat = {
      ten: "Tống Kim",
      mo: "Bấm Mộ binh quan (Biện Kinh) để chọn phe Tống hoặc Kim.",
      gio: 60, diemThang: 100, diemThua: 20,
    };
    const tranSong = async () => env.DB.prepare(
      "SELECT id, bai, bd, han, diem_tong, diem_kim, soai1, soai2, trang_thai FROM tk_tran WHERE trang_thai = 1 ORDER BY id DESC LIMIT 1").first();
    const docTran = (t) => t ? { id: t.id, bai: t.bai, bd: Date.parse(String(t.bd).replace(" ", "T") + "Z") || 0,
                                 han: t.han, diem: { tong: t.diem_tong | 0, kim: t.diem_kim | 0 },
                                 soai: { tong: t.soai1, kim: t.soai2 }, con: Math.max(0, t.han - Math.floor((Date.now() - (Date.parse(String(t.bd).replace(" ", "T") + "Z") || Date.now())) / 1000)) } : null;
    if (viec === "mo" || viec === "xem") {
      const raw = env.DB.raw;
      // Trận treo do DO/HTTP lỗi giữa chừng được quyết toán khi mở Mộ binh quan (không cần quản trị).
      await quetTranTreo(env.DB, 1).catch((e) => console.error("tong-kim quet treo", e && e.message));
      const cho = await raw.prepare(
        "SELECT COUNT(*) AS n FROM tk_thuong WHERE user_id = ? AND slot = ? " +
        "AND (da_nhan = 0 OR (cho_nhan IS NOT NULL AND cho_nhan NOT IN ('[]','')))").bind(nd.id, slot).first();
      // Thưởng còn chờ (túi đầy hoặc nhân vật vừa bận) được trao ngay khi mở Mộ binh quan.
      const vuaNhan = await nhanThuongCho(raw, nd.id, slot)
        .catch((e) => { console.error("tong-kim thuong cho", e && e.message); return []; });
      const t0 = await tranSong();
      const opts = [["Chọn phe Tống", "phe", 0], ["Chọn phe Kim", "phe", 1], ["Quân nhu", "qn", null],
                    ["Vào chiến trường", "vao", null], ["Xem trận", "xemTran", null]];
      if ((Number(cho && cho.n) || 0) > 0) opts.unshift(["Nhận thưởng Tống Kim còn chờ", "nhanThuong", null]);
      if (nd.admin) opts.push(["Mở trận (quản trị)", "moTran", null], ["Kết thúc trận (quản trị)", "ketTran", null]);
      opts.push(["Đóng", null, null]);
      const nvMoi = vuaNhan.length || (Number(cho && cho.n) || 0) > 0
        ? (await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first()) : null;
      return json({ say: { text: t0
                  ? "Chiến trường Tống Kim đang mở — Tống " + (t0.diem_tong | 0) + " điểm, Kim " + (t0.diem_kim | 0) + " điểm."
                  : "Chiến trường Tống Kim chưa mở trận. Chọn phe rồi chờ Mộ binh quan phát lệnh.",
                opts }, mo: trangThai, tran: docTran(t0), luat, nv: nvMoi ? JSON.parse(nvMoi.data) : hero, ...(vuaNhan.length ? { thuongCho: vuaNhan } : {}) });
    }
    if (viec === "phe") {
      const x = Number(body.x);
      if (x !== 0 && x !== 1) return loi(400, "phe phải là 0 (Tống) hoặc 1 (Kim)");
      await env.DB.prepare("INSERT INTO tong_kim (user_id, slot, phe, diem, luc) VALUES (?,?,?,?,datetime('now')) " +
        "ON CONFLICT(user_id, slot) DO UPDATE SET phe = excluded.phe, luc = datetime('now')")
        .bind(nd.id, slot, x, trangThai.diem).run();
      return json({ ok: true, msg: "Đã chọn phe " + (x === 0 ? "Tống" : "Kim"), mo: { ...trangThai, phe: x }, nv: hero });
    }
    if (viec === "luat") return json({ luat, mo: trangThai, nv: hero });
    if (viec === "vao") {
      if (trangThai.phe < 0) return loi(409, "Chưa chọn phe");
      const t = await tranSong();
      const bai = t ? t.bai : 380;
      const at=TK_DATA.phe[trangThai.phe]?.hau?.diem?.[0];
      if(bai!==TK_DATA.bai||!at)return loi(409,'Chưa có điểm vào chiến trường cho phe này');
      const di=serverTransfer(hero,bai,at[0],at[1]);
      await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?").bind(JSON.stringify(hero), nd.id, slot).run();
      return json({ ok: true, vao: { zone: di.z, at: di.at }, tran: docTran(t), mo: trangThai, nv: hero });
    }
    if (viec === "moTran" || viec === "xemTran") {
      // hook kiểm thử: tài khoản thử + cờ test được mở/kết thúc trận (chỉ ?test=1 dùng)
      const duocTran = nd.admin || (body.test === 1 && env.TEST_MODE === "1");
      let t = await tranSong();
      if (!t && viec === "moTran" && !duocTran) return loi(403, "Chỉ quản trị được mở trận");
      if (!t && viec === "moTran") {
        const soai1 = Number(body.soai1) || 0, soai2 = Number(body.soai2) || 0;
        const r = await env.DB.prepare(
          "INSERT INTO tk_tran (bai, bd, han, diem_tong, diem_kim, soai1, soai2, trang_thai, mo_boi, tra_thuong, huy, tao_luc) " +
          "VALUES (380, datetime('now'), 1800, 0, 0, ?, ?, 1, ?, 0, 0, datetime('now'))")
          .bind(soai1, soai2, nd.ten).run();
        const id = (r.meta && r.meta.last_row_id) || null;
        t = await env.DB.prepare("SELECT id, bai, bd, han, diem_tong, diem_kim, soai1, soai2, trang_thai FROM tk_tran WHERE id = ?").bind(id).first();
        await env.DB.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
          .bind(nd.ten, "tk-moTran", "#" + id + " bãi 380, 30 phút").run();
      }
      if (!t) return json({ ok: true, tran: null, msg: "Chưa có trận nào đang mở", mo: trangThai, nv: hero });
      return json({ ok: true, tran: docTran(t), mo: trangThai, nv: hero });
    }
    if (viec === "ketTran" || viec === "huyTran" || viec === "ket") {
      // R1: kết thúc trận là việc quản trị. Điểm lấy từ tk_tran (DO ghi trong trận), không lấy từ body.
      const duocTran = nd.admin || (body.test === 1 && env.TEST_MODE === "1");
      if (!duocTran) return loi(403, "Chỉ quản trị được kết thúc trận");
      const raw = env.DB.raw, huy = viec === "huyTran";
      let t = await tranSong(), dong = null;
      if (t) {
        // Đóng trên điểm hiện có trong DB (RETURNING): không ghi đè điểm PvP vừa cộng.
        dong = await raw.prepare(
          "UPDATE tk_tran SET trang_thai = 2, ket_luc = datetime('now'), huy = ?, " +
          "thang = CASE WHEN ? = 1 THEN -1 WHEN diem_tong = diem_kim THEN -1 WHEN diem_tong > diem_kim THEN 0 ELSE 1 END " +
          "WHERE id = ? AND trang_thai = 1 RETURNING diem_tong, diem_kim, thang").bind(huy ? 1 : 0, huy ? 1 : 0, t.id).first();
        if (dong) t = { ...t, ...dong };
      }
      if (!t || !dong) {
        // DO đã đóng trận (Nguyên Soái bị hạ) hoặc lần chốt trước lỗi giữa chừng:
        // chốt tiếp trận vừa đóng còn tra_thuong = 0 (giới hạn 1 giờ).
        const cho = await tranChoChot(raw);
        if (!cho) return loi(409, "Không có trận nào đang mở");
        t = { ...cho };
        // Huỷ trận do DO đóng trước đó vẫn phải là huỷ: không phát thưởng.
        if (huy && Number(t.huy) !== 1) {
          await raw.prepare("UPDATE tk_tran SET huy = 1 WHERE id = ? AND tra_thuong = 0").bind(t.id).run();
          t.huy = 1;
        }
      }
      const diemTong = Math.max(0, t.diem_tong | 0), diemKim = Math.max(0, t.diem_kim | 0);
      const thang = t.thang == null ? -1 : Number(t.thang);
      const chot = await chotTran(env.DB, t.id);
      if (chot.boQua && chot.boQua.length) {
        await raw.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
          .bind(nd.ten, "tk-thuong-bo-qua", "#" + t.id + " thiếu danh tính máy chủ: " + chot.boQua.join(", ")).run();
      }
      if (dong) {
        await raw.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
          .bind(nd.ten, huy ? "tk-huyTran" : "tk-ketTran", "#" + t.id + " Tống " + diemTong + " - Kim " + diemKim + " → " +
            (huy ? "huỷ, không thưởng" : thang < 0 ? "hoà" : thang === 0 ? "Tống thắng" : "Kim thắng")).run();
      }
      // Trao ngay; nhân vật đang bận (CAS) hoặc túi đầy thì biên nhận ở lại hàng chờ.
      for (const bien of chot.dsThuong || []) {
        if (Number(bien.da_nhan) === 1) continue;
        await nhanBienNhan(raw, { id: bien.id, user_id: bien.user_id, slot: bien.slot, exp: bien.exp, gold: bien.gold, diem: bien.diem })
          .catch((e) => { if (e instanceof XungDot) return null; throw e; });
      }
      const dsSau = await bienNhanTran(raw, t.id);
      const cuaToi = await raw.prepare("SELECT phe, diem FROM tong_kim WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      const pheToi = cuaToi && Number(cuaToi.phe) >= 0 ? Number(cuaToi.phe) : null;
      const thuongPhe = (p) => (thang < 0 ? 50 : p === thang ? 100 : 20);
      const cuaToiThuong = dsSau.find((x) => Number(x.user_id) === (nd.id | 0) && Number(x.slot) === slot) || null;
      const rowSau = await raw.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      return json({ ok: true, tran: { id: t.id, diem: { tong: diemTong, kim: diemKim }, thang },
                    dsThuong: dsSau,
                    ket: { thang, diem: { tong: diemTong, kim: diemKim },
                           thuong: huy || pheToi === null ? null : thuongPhe(pheToi),
                           chiTiet: cuaToiThuong },
                    mo: { phe: cuaToi ? cuaToi.phe : -1, diem: (cuaToi && cuaToi.diem) || 0 },
                    msg: huy ? "Trận đã huỷ — không phát thưởng"
                             : thang < 0 ? "Trận kết thúc — hoà"
                             : ("Trận kết thúc — " + (thang === 0 ? "Tống" : "Kim") + " thắng"),
                    nv: rowSau ? JSON.parse(rowSau.data) : hero });
    }
    if (viec === "nhanThuong") {
      const raw = env.DB.raw;
      const daNhan = await nhanThuongCho(raw, nd.id, slot);
      const rowSau = await raw.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      return json({ ok: true, daNhan,
                    msg: daNhan.length ? ("Đã nhận thưởng Tống Kim còn chờ" + (daNhan.some((x) => x.cho) ? " (một phần còn chờ chỗ trống)" : ""))
                                       : "Không có thưởng Tống Kim nào đang chờ",
                    nv: rowSau ? JSON.parse(rowSau.data) : hero });
    }
    if (viec === "qn" || viec === "shop" || viec === "duc" || viec === "ducOk") {
      // Quân Nhu quan: hàng đổi bằng điểm Tống Kim (backend/src/tong-kim-shop.json).
      // Client mở shop 98 với tiền "tk" rồi mua qua act muaTk (POST /api/do).
      const diem = Number(hero.diemTk) || 0;
      const hang = TK_SHOP.map(([id, gia]) => ["srv:" + id, gia]);
      return json({ ok: true, shop: { diem, hang }, diem, hang, nv: hero });
    }
    return loi(400, "viec chưa hỗ trợ: " + viec);
}
