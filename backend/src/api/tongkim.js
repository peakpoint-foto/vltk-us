// Endpoint /api/tong-kim  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import TK_SHOP from "../tong-kim-shop.json";
import {serverTransfer} from '../server-transfer.js';
import TK_DATA from '../tong-kim.json';
import { dat } from "../luoi.js";
import { chayNT, ghiChan, XungDot, SO_LAN_THU } from "../nguyentu.js";
import { tkSchema } from "../tk-schema.js";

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
      // Thưởng còn chờ (túi đầy hoặc nhân vật vừa bận) được trao ngay khi mở Mộ binh quan.
      const vuaNhan = await nhanThuongCho(env.DB.raw, nd.id, slot).catch(() => []);
      const t0 = await tranSong();
      const opts = [["Chọn phe Tống", "phe", 0], ["Chọn phe Kim", "phe", 1], ["Quân nhu", "qn", null],
                    ["Vào chiến trường", "vao", null], ["Xem trận", "xemTran", null]];
      if (vuaNhan.length) opts.unshift(["Nhận thưởng Tống Kim còn chờ", "nhanThuong", null]);
      if (nd.admin) opts.push(["Mở trận (quản trị)", "moTran", null], ["Kết thúc trận (quản trị)", "ketTran", null]);
      opts.push(["Đóng", null, null]);
      const nvMoi = vuaNhan.length ? (await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first()) : null;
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
          "INSERT INTO tk_tran (bai, bd, han, diem_tong, diem_kim, soai1, soai2, trang_thai, mo_boi, tao_luc) " +
          "VALUES (380, datetime('now'), 1800, 0, 0, ?, ?, 1, ?, datetime('now'))")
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
      const t = await tranSong();
      if (!t) return loi(409, "Không có trận nào đang mở");
      const diemTong = Math.max(0, t.diem_tong | 0);
      const diemKim = Math.max(0, t.diem_kim | 0);
      const huy = viec === "huyTran";
      const thang = huy ? -1 : (diemTong === diemKim ? -1 : (diemTong > diemKim ? 0 : 1));
      const raw = env.DB.raw;
      // Đóng trận có điều kiện: chỉ một lệnh (API hoặc DO) đổi được 1 → 2, nên không trả thưởng hai lần.
      const dong = await raw.prepare(
        "UPDATE tk_tran SET trang_thai = 2, diem_tong = ?, diem_kim = ?, thang = ?, ket_luc = datetime('now') WHERE id = ? AND trang_thai = 1")
        .bind(diemTong, diemKim, thang, t.id).run();
      if (!dong || !dong.meta || Number(dong.meta.changes) !== 1) return loi(409, "Trận đã kết thúc");
      // cộng điểm cho người đã chọn phe (thắng +100, thua +20, hoà +50)
      const thuong = (phe) => (thang < 0 ? 50 : phe === thang ? 100 : 20);
      const moi = await raw.prepare("SELECT user_id, slot, phe FROM tong_kim WHERE phe >= 0").all();
      for (const r of (moi.results || [])) {
        await raw.prepare("UPDATE tong_kim SET diem = diem + ?, luc = datetime('now') WHERE user_id = ? AND slot = ?")
          .bind(thuong(r.phe), r.user_id, r.slot).run();
      }
      const cuaToi = await raw.prepare("SELECT phe, diem FROM tong_kim WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      await raw.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
        .bind(nd.ten, "tk-ketTran", "#" + t.id + " Tống " + diemTong + " - Kim " + diemKim + " → " + (thang < 0 ? "hoà/huỷ" : thang === 0 ? "Tống thắng" : "Kim thắng")).run();
      const pheToi = cuaToi && Number(cuaToi.phe) >= 0 ? Number(cuaToi.phe) : null;
      // ----- biên nhận thưởng cuối trận theo hạng (hạ người nhiều nhất) -----
      // Danh tính lấy từ tk_nguoi (user_id/slot do máy chủ ghi khi PvP), không tra theo tên.
      const dsNguoi = await raw.prepare("SELECT ten, phe, ha, chet, user_id, slot FROM tk_nguoi WHERE tran_id = ? ORDER BY ha DESC, chet ASC").bind(t.id).all();
      const bang = dsNguoi.results || [];
      const ketQua = [];
      for (let i = 0; i < bang.length; i++) {
        const r0 = bang[i], hang = i + 1;
        const uid = Number(r0.user_id) | 0, o = Number(r0.slot);
        if (!(uid > 0) || !Number.isInteger(o) || o < 0 || o > 2) continue; // bản ghi cũ không có danh tính máy chủ
        const rowNv = await raw.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(uid, o).first();
        if (!rowNv) continue;
        const hv = JSON.parse(rowNv.data);
        const lvl = Math.max(1, Number(hv.lvl) || 1);
        const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
        const thangPhe = thang < 0 ? -1 : thang;
        const nen = thangPhe < 0 ? 1.5 : (r0.phe | 0) === thangPhe ? 2 : 1;
        const heSo = nen * (hang === 1 ? 1.5 : hang === 2 ? 1.25 : hang === 3 ? 1.1 : 1);
        const exp = Math.max(1, Math.round(need * 0.01 * heSo));
        const gold = Math.round((thangPhe >= 0 && (r0.phe | 0) === thangPhe ? 50000 : 20000) * heSo);
        const diemTk = Math.round((thangPhe >= 0 && (r0.phe | 0) === thangPhe ? 100 : 20) * (hang === 1 ? 1.5 : 1));
        const mon = [];
        const soMon = (thangPhe >= 0 && (r0.phe | 0) === thangPhe) ? (hang === 1 ? 2 : 1) : (hang === 1 ? 1 : 0);
        for (let k = 0; k < soMon; k++) {
          const [iid0] = TK_SHOP[(hang + k) % TK_SHOP.length];
          mon.push({ u: iid0, n: 1, k: "srv:" + iid0 });
        }
        // Biên nhận là nguồn sự thật; ghi một dòng/người/trận để không sinh trùng.
        const coRoi = await raw.prepare("SELECT id FROM tk_thuong WHERE tran_id = ? AND user_id = ? AND slot = ?").bind(t.id, uid, o).first();
        let id = coRoi ? Number(coRoi.id) : null;
        if (!id) {
          const ins = await raw.prepare(
            "INSERT INTO tk_thuong (user_id, slot, tran_id, ten, phe, ha, chet, hang, exp, gold, diem, mon, da_nhan, cho_nhan, luc) " +
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,'[]',datetime('now'))")
            .bind(uid, o, t.id, r0.ten, r0.phe | 0, r0.ha | 0, r0.chet | 0, hang, exp, gold, diemTk, JSON.stringify(mon)).run();
          id = (ins.meta && ins.meta.last_row_id) || null;
        }
        ketQua.push({ id, uid, slot: o, ten: r0.ten, phe: r0.phe | 0, ha: r0.ha | 0, chet: r0.chet | 0, hang, exp, gold, diem: diemTk, mon });
      }
      // Trao ngay; nhân vật đang bận (CAS) thì biên nhận ở lại hàng chờ, nhận sau không mất.
      for (const kq of ketQua) {
        if (!kq.id) continue;
        const da = await nhanBienNhan(raw, { id: kq.id, user_id: kq.uid, slot: kq.slot, exp: kq.exp, gold: kq.gold, diem: kq.diem })
          .catch((e) => { if (e instanceof XungDot) return null; throw e; });
        kq.daNhan = !!da;
        kq.choNhan = da ? da.cho.length : kq.mon.length;
      }
      const cuaToiThuong = ketQua.find((x) => x.uid === (nd.id | 0) && x.slot === slot) || null;
      const rowSau = await raw.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      return json({ ok: true, tran: { id: t.id, diem: { tong: diemTong, kim: diemKim }, thang },
                    dsThuong: ketQua,
                    ket: { thang, diem: { tong: diemTong, kim: diemKim },
                           thuong: pheToi === null ? null : thuong(pheToi),
                           chiTiet: cuaToiThuong },
                    mo: { phe: cuaToi ? cuaToi.phe : -1, diem: (cuaToi && cuaToi.diem) || 0 },
                    msg: thang < 0 ? "Trận kết thúc — hoà" : ("Trận kết thúc — " + (thang === 0 ? "Tống" : "Kim") + " thắng"),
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
