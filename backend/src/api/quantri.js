// Endpoint /api/quan-tri  (tách từ index.js)
import { LICH_MAC, b64u, unb64u, json, loi, bamMatKhau, ky, mo, lenhThuHoiPhien } from "../util.js";
import { chanNT } from "../nguyentu.js";
import ITEM_DB from "../item-catalog.json";
import { maQuaAdmin } from "./maqua.js";
import { lamMoiThongBao } from "../thongbao.js";
import { damBaoBang } from "../schema.js";
import { CAU_ONLINE } from "../solieu.js";
import { docCauHinh, datCauHinh, baoTriDangMo, cauBaoTri } from "../cauhinh.js";
import { CONG_TAC, datCongTac, dsCongTac } from "../congtac.js";
import { GH } from "../gioihan.js";
import { henLuc } from "../hengio.js";
import { chot as chotUyThac, gioConLai, laBaiUyThac, UT } from "../uy-thac.js";

export async function quanTri(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Bảng quản trị (net.js quanTri(viec, b) -> POST /api/quan-tri/<viec>).
    // Chỉ tài khoản users.admin = 1; mọi thao tác ghi vào nhat_ky.
    const viec = goc.slice("quan-tri/".length);
    const body = await request.json().catch(() => ({}));
    if (!nd.admin) return loi(403, "Chỉ tài khoản quản trị", "khong-quyen");
    if ((viec === "uy-thac" || viec === "nv") && env.QUAN_TRI_DEVTOOL !== "1") return loi(403, "Devtool đã tắt trên môi trường này", "devtool-off");
    const lenhNk = (v, chiTiet) => env.DB.prepare(
      "INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
      .bind(nd.ten, v, String(chiTiet || "").slice(0, 300));
    const ghiNk = (v, chiTiet) => lenhNk(v, chiTiet).run();
    const timTk = (ten) => env.DB.prepare("SELECT id, ten, admin, tao_luc FROM users WHERE ten = ?").bind(String(ten || "")).first();
    const docKhoa = async (uid) => {
      const k = await env.DB.prepare("SELECT den, ly_do, boi, luc FROM khoa_tk WHERE user_id = ?").bind(uid).first();
      if (!k) return null;
      return { den: k.den, lyDo: k.ly_do, boi: k.boi, luc: k.luc };
    };
    // Đá khỏi game thật: đóng mọi WebSocket của nhân vật trong khu đang chơi (presence/chat/phòng ải).
    const daKhoiPhong = async (uid, ten) => {
      try {
        const o = await env.DB.prepare("SELECT zone, slot FROM online WHERE user_id = ?").bind(uid).first();
        await env.DB.prepare("DELETE FROM online WHERE user_id = ?").bind(uid).run().catch(() => {});
        if (!o) return 0;
        // presence của DO khoá theo TÊN NHÂN VẬT: lấy đúng nhân vật đang chơi ở slot đó
        const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(uid, o.slot | 0).first().catch(() => null);
        let tenNv = ten;
        try { if (row) tenNv = String(JSON.parse(row.data).name || ten); } catch { /* giữ tên tài khoản */ }
        const phong = env.PHONG.get(env.PHONG.idFromName("zone-" + (o.zone | 0)));
        const r = await phong.fetch("https://phong/da", { method: "POST", body: JSON.stringify({ ten: tenNv }) });
        const j = await r.json().catch(() => ({}));
        return Number(j.n) || 0;
      } catch { return 0; }
    };
    const dungTk = async (u) => {
      const rows = await env.DB.prepare("SELECT slot, data, sua_luc FROM characters WHERE user_id = ? ORDER BY slot").bind(u.id).all();
      const nv = [];
      let vao = null;
      for (const r of (rows.results || [])) {
        let h = null;
        try { h = JSON.parse(r.data); } catch { h = null; }
        if (!h) continue;
        nv.push({ o: r.slot, name: h.name, lvl: Number(h.lvl) | 0, fac: h.fac, series: h.series,
                  bai: (h.viTri || {}).z, gold: Number(h.gold) | 0, exp: Number(h.exp) | 0,
                  bag: h.bag || [], equip: h.equip || {}, viTri: h.viTri || null });
        if (!vao || String(r.sua_luc) > String(vao)) vao = r.sua_luc;
      }
      return { ten: u.ten, admin: !!u.admin, tao: u.tao_luc, vao, ip: null, mo: false, dang: null,
               khoa: await docKhoa(u.id), nv };
    };

    if (viec === "ds") {
      const rows = await env.DB.prepare(
        "SELECT u.id, u.ten, u.admin, u.tao_luc, c.slot, c.data, c.sua_luc FROM users u " +
        "LEFT JOIN characters c ON c.user_id = u.id ORDER BY u.id, c.slot").all();
      const theo = new Map();
      for (const r of (rows.results || [])) {
        let t = theo.get(r.id);
        if (!t) {
          t = { ten: r.ten, admin: !!r.admin, tao: r.tao_luc, vao: null, ip: null, mo: false, dang: null, khoa: null, nv: [] };
          theo.set(r.id, t);
        }
        if (r.data) {
          let h = null;
          try { h = JSON.parse(r.data); } catch { h = null; }
          if (h) {
            t.nv.push({ o: r.slot, name: h.name, lvl: Number(h.lvl) | 0, fac: h.fac, series: h.series, bai: (h.viTri || {}).z });
            if (!t.vao || String(r.sua_luc) > String(t.vao)) t.vao = r.sua_luc;
          }
        }
      }
      for (const [id, t] of theo) t.khoa = await docKhoa(id);
      const bt = await baoTriDangMo(env);
      // người đang chơi thật: bảng online do /api/nhip cập nhật (có nhịp trong 3 phút)
      const onl = await env.DB.prepare(CAU_ONLINE).all().catch(() => ({ results: [] }));
      const onlMap = new Map((onl.results || []).map((r) => [r.user_id, r]));
      for (const [id, t] of theo) {
        const o = onlMap.get(id);
        if (!o) continue;
        const h = t.nv.find((x) => x.o === (o.slot | 0)) || t.nv[0] || null;
        t.dang = { name: h ? h.name : t.ten, lvl: h ? h.lvl : 0, bai: o.zone | 0, o: o.slot | 0, luc: o.luc };
      }
      return json({ ds: [...theo.values()], may: { online: onlMap.size, tk: theo.size, luc: Date.now(), baoTri: bt ? { den: bt.den, cau: bt.cau } : null } });
    }

    // Danh sách người đang chơi (bảng quản trị tự cập nhật)
    if (viec === "online") {
      const r = await env.DB.prepare(CAU_ONLINE + " ORDER BY luc DESC").all().catch(() => ({ results: [] }));
      return json({ ds: (r.results || []).map((x) => ({ ten: x.ten, zone: x.zone | 0, o: x.slot | 0, luc: x.luc })), gio: Date.now() });
    }

    // Cảnh báo gian lận: các lần chạm ngưỡng GH (nhip-kill, sat-thuong, luu-cấp…) + tổng theo loại 24 giờ
    if (viec === "canh-bao") {
      const [ds, dem] = await Promise.all([
        env.DB.prepare("SELECT id, ten, loai, chi_tiet, luc FROM canh_bao ORDER BY id DESC LIMIT 100").all().catch(() => ({ results: [] })),
        env.DB.prepare("SELECT loai, COUNT(*) AS n FROM canh_bao WHERE luc > datetime('now','-1 day') GROUP BY loai ORDER BY n DESC").all().catch(() => ({ results: [] })),
      ]);
      return json({ ds: ds.results || [], dem: dem.results || [], gio: Date.now() });
    }

    // Bảng săn gian lận (F6): gộp canh_bao + mẫu so_nhip bất thường thành một bảng xếp hạng nghi vấn.
  // Chỉ đọc, không sửa gì; `body.ngay` = số ngày gần đây (1..30), `body.ten` = lọc một người.
  if (viec === "gian-lan") {
    const soNgay = Math.min(30, Math.max(1, Number(body.ngay) || GH.gianLan.soNgay));
    const moc = `-${soNgay} days`;
    const tuNgay = new Date(Date.now() - soNgay * 864e5).toISOString().slice(0, 10);
    const [theoLoai, ganNhat, theoNguoi, mauXau, gop] = await Promise.all([
      env.DB.prepare("SELECT loai, COUNT(*) AS so FROM canh_bao WHERE luc > datetime('now', ?) GROUP BY loai ORDER BY so DESC").bind(moc).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT ten, loai, chi_tiet, luc FROM canh_bao WHERE luc > datetime('now', ?) ORDER BY id DESC LIMIT 100").bind(moc).all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT ten, COUNT(*) AS so FROM canh_bao WHERE luc > datetime('now', ?) GROUP BY ten ORDER BY so DESC LIMIT 100").bind(moc).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        "SELECT ten, zone, giay, kill, cat, cap, vang, luc FROM so_nhip WHERE ngay >= ? " +
        "AND (cat >= ? OR kill * 1.0 / MAX(giay, 0.5) >= ?) ORDER BY id DESC LIMIT 100"
      ).bind(tuNgay, GH.gianLan.catNhieu, GH.gianLan.killGiayCao).all().catch(() => ({ results: [] })),
      env.DB.prepare(
        "SELECT ten, COUNT(*) AS mau, COALESCE(SUM(cat),0) AS cat, COALESCE(SUM(kill),0) AS kill, " +
        "COALESCE(SUM(vang),0) AS vang, MAX(kill * 1.0 / MAX(giay, 0.5)) AS killGiayMax " +
        "FROM so_nhip WHERE ngay >= ? GROUP BY ten ORDER BY killGiayMax DESC LIMIT 100"
      ).bind(tuNgay).all().catch(() => ({ results: [] })),
    ]);
    const loc = body.ten ? String(body.ten) : "";
    const giu = (x) => !loc || x.ten === loc;
    const diem = new Map(), lyDo = new Map();
    const them = (ten, d, ly) => {
      if (!ten) return;
      diem.set(ten, (diem.get(ten) || 0) + d);
      if (ly) { const a = lyDo.get(ten) || []; if (!a.includes(ly)) a.push(ly); lyDo.set(ten, a); }
    };
    for (const r of (theoNguoi.results || [])) if (giu(r)) them(r.ten, Number(r.so) * GH.gianLan.diemCanhBao, `${r.so} cảnh báo`);
    for (const r of (mauXau.results || [])) if (giu(r)) {
      const ly = Number(r.cat) >= GH.gianLan.catNhieu
        ? `${r.cat} kill bị cắt`
        : `${(Number(r.kill) / Math.max(0.5, Number(r.giay))).toFixed(1)} kill/giây`;
      them(r.ten, GH.gianLan.diemMau, ly);
    }
    for (const r of (gop.results || [])) if (giu(r)) {
      if (Number(r.killGiayMax) >= GH.gianLan.killGiayCao) them(r.ten, GH.gianLan.diemTocDo, "tốc độ giết cao");
      if (Number(r.cat) >= GH.gianLan.catNhieu) them(r.ten, GH.gianLan.diemCat, "nhiều kill bị cắt");
    }
    const xep = [...diem.entries()]
      .map(([ten, d]) => ({ ten, diem: d, lyDo: lyDo.get(ten) || [], ...(gop.results || []).find((x) => x.ten === ten) }))
      .sort((a, b) => b.diem - a.diem);
    return json({
      tu: tuNgay, den: new Date().toISOString().slice(0, 10), soNgay,
      nguong: { killGiayCao: GH.gianLan.killGiayCao, catNhieu: GH.gianLan.catNhieu, diemCao: GH.gianLan.diemCao },
      canhBao: {
        tong: (ganNhat.results || []).filter(giu).length,
        theoLoai: (theoLoai.results || []).map((x) => ({ loai: x.loai, so: Number(x.so) })),
        ganNhat: (ganNhat.results || []).filter(giu),
      },
      nhip: {
        mauBatThuong: (mauXau.results || []).filter(giu).map((r) => ({
          ten: r.ten, zone: r.zone | 0, giay: Number(r.giay), kill: r.kill | 0, cat: r.cat | 0,
          cap: r.cap | 0, vang: Number(r.vang), luc: r.luc,
        })),
      },
      nguoi: xep,
      nghiVan: xep.filter((x) => x.diem >= GH.gianLan.diemCao).map((x) => x.ten),
      luc: Date.now(),
    });
  }

  // Tố cáo người chơi (F13): danh sách mới nhất để quản trị xem
  // A: báo lỗi trong game — 50 dòng/trang, lọc theo trạng thái (moi|da-doc), mới nhất trước
  if (viec === "bao-loi") {
    const tt = body.trangThai || body.trang_thai || "";
    const trang = Math.max(1, Number(body.trang) | 0);
    const loc = tt === "moi" || tt === "da-doc";
    const sql = "SELECT id, tai_khoan, ten_nv, slot, loai, noi_dung, map_id, x, y, thiet_bi, ban_dung, trang_thai, boi, luc FROM bao_loi" +
      (loc ? " WHERE trang_thai = ?" : "") + " ORDER BY id DESC LIMIT 50 OFFSET ?";
    const st = loc
      ? await env.DB.prepare(sql).bind(tt, (trang - 1) * 50).all().catch(() => ({ results: [] }))
      : await env.DB.prepare(sql).bind((trang - 1) * 50).all().catch(() => ({ results: [] }));
    return json({
      ds: (st.results || []).map((x) => ({
        id: x.id | 0, taiKhoan: x.tai_khoan, tenNv: x.ten_nv, slot: x.slot | 0, loai: x.loai, noiDung: x.noi_dung,
        mapId: x.map_id | 0, x: x.x | 0, y: x.y | 0, thietBi: x.thiet_bi, banDung: x.ban_dung,
        trangThai: x.trang_thai, boi: x.boi, luc: x.luc,
      })),
      trang, soDong: 50, loc: loc ? tt : null, luc: Date.now(),
    });
  }
  if (viec === "bao-loi-doc") {
    const id = Number(body.id) | 0;
    if (!id) return loi(400, "Thiếu id báo lỗi");
    await env.DB.prepare("UPDATE bao_loi SET trang_thai = 'da-doc', boi = ? WHERE id = ? AND trang_thai <> 'da-doc'").bind(nd.ten, id).run();
    return json({ ok: true, id });
  }

  if (viec === "to-cao") {    const [st, homNay] = await Promise.all([
      env.DB.prepare("SELECT id, tu_ten, bi_ten, loai, noi_dung, ngay, trang_thai, boi, luc FROM to_cao ORDER BY id DESC LIMIT 100").all().catch(() => ({ results: [] })),
      env.DB.prepare("SELECT COUNT(*) AS n FROM to_cao WHERE ngay = ?").bind(Number(new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ""))).first().catch(() => ({ n: 0 })),
    ]);
    return json({
      ds: (st.results || []).map((x) => ({ id: x.id | 0, tu: x.tu_ten, bi: x.bi_ten, loai: x.loai, noiDung: x.noi_dung, ngay: x.ngay | 0, trangThai: x.trang_thai, boi: x.boi, luc: x.luc })),
      homNay: (homNay && homNay.n) || 0, luc: Date.now(),
    });
  }

  if (viec === "tk") {
      const u = await timTk(body.ten);
      if (!u) return loi(404, "Không thấy tài khoản");
      return json({ tk: await dungTk(u) });
    }

    if (viec === "mon") {
      const q = String(body.q || "").trim().toLowerCase();
      const ds = [];
      if (q) {
        for (const [id, ten] of Object.entries(ITEM_DB)) {
          if (ds.length >= 60) break;
          if (String(ten).toLowerCase().includes(q)) ds.push({ k: "srv:" + id, u: Number(id), n: ten });
        }
      }
      return json({ ds });
    }

    if (viec === "nhat-ky") {
      const n = Math.min(200, Math.max(1, Number(body.n) || 50));
      // bảng quản trị lọc theo nhóm (loai = ["tb"] cho lịch sử thông báo) và gõ tìm
      const NHOM = { tb: ["thong-bao"] };
      const loaiViec = (Array.isArray(body.loai) ? body.loai : []).flatMap((x) => NHOM[x] || []);
      const dk = [], tham = [];
      if (loaiViec.length) { dk.push("viec IN (" + loaiViec.map(() => "?").join(",") + ")"); tham.push(...loaiViec); }
      if (body.tk) { dk.push("boi = ?"); tham.push(String(body.tk)); }
      if (body.q) { dk.push("chi_tiet LIKE ?"); tham.push("%" + String(body.q).slice(0, 60) + "%"); }
      const where = dk.length ? " WHERE " + dk.join(" AND ") : "";
      const st = await env.DB.prepare("SELECT boi, viec, chi_tiet, luc FROM nhat_ky" + where + " ORDER BY id DESC LIMIT ?").bind(...tham, n).all();
      const tong = await env.DB.prepare("SELECT COUNT(*) AS n FROM nhat_ky" + where).bind(...tham).first();
      const ms = (l) => { const t = Date.parse(String(l || "").replace(" ", "T") + "Z"); return Number.isFinite(t) ? t : 0; };
      return json({ ds: (st.results || []).map((r) => ({ ten: r.boi, viec: r.viec, chiTiet: r.chi_tiet, luc: r.luc, t: ms(r.luc), tk: r.boi, m: r.chi_tiet })),
                    tong: (tong && tong.n) || 0, luc: Date.now() });
    }

    // cộng món vào túi (cùng quy ước với "qua": k = "srv:<id>" hoặc u)
    const traoMon = (h, ds) => {
      const bag = Array.isArray(h.bag) ? h.bag : [];
      for (const m of (Array.isArray(ds) ? ds : [])) {
        const iid = Number(String(m.k || "").split(":")[1]) || Number(m.u) || 0;
        const n = Math.max(1, Number(m.n) || 1);
        if (!iid) continue;
        const co = bag.find((b) => b && Number(b.u) === iid);
        if (co) co.n = (Number(co.n) || 0) + n;
        else bag.push({ u: iid, n, k: "srv:" + iid });
      }
      h.bag = bag.slice(0, 120);
    };

    // Dấu "quản trị vừa sửa thẳng DB" (qua / qua-tat / cap / phai / luyen): tab client đang mở giữ bản cũ,
    // PUT /api/nv kế tiếp không được đè — xem api/nv.js (so srv.qluc với mốc client gửi kèm).
    const danhDauQluc = (h) => { h.srv = { ...(h.srv && typeof h.srv === "object" ? h.srv : {}), qluc: Date.now() }; return h; };

    // Realm deployments mint Xu only through verified economic receipts.
    if(env.REALM_ID&&['qua','qua-tat'].includes(viec)&&body.xu!=null&&Number(body.xu)!==0)return loi(409,'Xu chỉ được cấp qua giao dịch kinh tế có chứng từ xác minh.','mint-forbidden');
    // quà cho mọi nhân vật (ai = "tat") hoặc chỉ nhân vật vừa hoạt động trong 10 phút (ai = "dang")
    if (viec === "qua-tat") {      const tien = Math.max(0, Math.min(1e9, Number(body.tien) || 0)), xu = Math.max(0, Math.min(1e7, Number(body.xu) || 0));
      const mon = (Array.isArray(body.mon) ? body.mon : []).slice(0, 20);
      if (!tien && !xu && !mon.length) return loi(400, "Chưa chọn quà");
      const dang = body.ai === "dang";
      const rows = await env.DB.prepare(
        "SELECT id, data, ver FROM characters" + (dang ? " WHERE sua_luc >= datetime('now', '-10 minutes')" : "")).all();
      let n = 0, bo = 0;
      for (const r of (rows.results || [])) {
        // Chốt id ngay từ lần chọn người nhận; ghi có điều kiện ver (CAS). Ver đổi (bán/chuyển đồ chen vào) thì đọc lại ĐÚNG id đó
        // và áp quà lên bản mới; hàng mất / bị tạo lại (id khác) thì bỏ qua, không tặng cho nhân vật thay thế.
        let row = r, kq = "thu";   // thu = hết lượt thử vẫn xung đột; ok; mat = hàng mất / đổi id; hong = JSON hỏng (không tính)
        for (let lan = 0; lan < 5 && kq === "thu"; lan++) {
          if (lan > 0) {
            row = await env.DB.prepare("SELECT id, data, ver FROM characters WHERE id = ?").bind(r.id).first();
            if (!row) { kq = "mat"; break; }
          }
          let h; try { h = JSON.parse(row.data); } catch { h = null; }
          if (!h) { kq = "hong"; break; }
          h.gold = (Number(h.gold) || 0) + tien; h.xu = (Number(h.xu) || 0) + xu;
          traoMon(h, mon);
          danhDauQluc(h);
          const w = await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE id = ? AND ver = ?")
            .bind(JSON.stringify(h), r.id, row.ver).run();
          // D1 đếm cả dòng do trigger characters_ver sinh ra -> chỉ 0 mới là xung đột.
          if (w.meta && Number(w.meta.changes) >= 1) kq = "ok";
        }
        if (kq === "ok") n++; else if (kq !== "hong") bo++;
      }
      const ds = [...(tien ? [tien + " vàng"] : []), ...(xu ? [xu + " xu"] : []), ...mon.map((m) => `${Math.max(1, Number(m.n) || 1)} món`)];
      const ghiBo = bo ? `; bỏ qua ${bo} nhân vật do dữ liệu đổi liên tục` : "";
      await ghiNk("qua-tat", `${dang ? "đang chơi" : "tất cả"}: ${n} nhân vật${ghiBo}; ${ds.join(", ")}; lời nhắn: ${String(body.loi || "").slice(0, 100)}`);
      return json({ ok: true, msg: `Đã gửi cho ${n} nhân vật${ghiBo}`, ds });
    }

    // ghim đầu khung chat: { } = xem, { t } = ghim, { bo: 1 } = bỏ ghim (nhip gửi cho client khi mã đổi)
    if (viec === "ghim") {
      if (body.bo) {
        await datCauHinh(env, "ghim", { id: Date.now(), t: "" });
        await ghiNk("ghim", "bỏ ghim");
        return json({ ok: true, msg: "Đã bỏ ghim", ghim: null });
      }
      if (body.t != null) {
        const t = String(body.t).trim().slice(0, 200);
        if (!t) return loi(400, "Thiếu nội dung ghim");
        await datCauHinh(env, "ghim", { id: Date.now(), t });
        await ghiNk("ghim", t);
        return json({ ok: true, msg: "Đã ghim", ghim: { t } });
      }
      const g = await docCauHinh(env, "ghim");
      return json({ ghim: g && g.t ? { t: g.t } : null });
    }

    // bảo trì: { bat: true, den (ms), loi } | { bat: false }
    if (viec === "bao-tri") {
      if (!body.bat) {
        await datCauHinh(env, "bao_tri", { den: 0 });
        await ghiNk("bao-tri", "tắt");
        return json({ ok: true, baoTri: null });
      }
      const den = Number(body.den) || 0;
      if (!(den > Date.now())) return loi(400, "Giờ mở đã qua");
      const loiNhan = String(body.loi || "").slice(0, 120);
      const bt = { den, loi: loiNhan, cau: cauBaoTri(den, loiNhan) };
      await datCauHinh(env, "bao_tri", bt);
      await ghiNk("bao-tri", `bật tới ${new Date(den).toISOString()}: ${loiNhan}`);
      return json({ ok: true, baoTri: { den, cau: bt.cau } });
    }

    if (viec === "cong-tac") {
      // F1: {ten, bat} để đổi một công tắc; không có `ten` thì trả danh sách
      if (body.ten != null) {
        const ten = String(body.ten);
        if (!(ten in CONG_TAC)) return loi(400, "Không có công tắc này: " + ten);
        const bat = body.bat !== false;
        try {
          await datCongTac(env, ten, bat);
        } catch (e) {
          // R9: khoá công tắc hỏng hoặc xung đột liên tục → không ghi đè, báo quản trị đọc lại.
          if (e && e.ma === "cong-tac-hong") return loi(409, "Khoá công tắc trong D1 bị hỏng — không ghi đè. Hãy kiểm tra bảng cau_hinh (khoá cong_tac) trước.", "cong-tac-hong");
          if (e && e.ma === "cong-tac-cas") return loi(409, "Công tắc vừa bị người khác đổi — tải lại rồi thử lại", "cong-tac-cas");
          throw e;
        }
        await ghiNk("cong-tac", `${ten} = ${bat ? "bật" : "tắt"}`);
        return json({ ok: true, msg: `${CONG_TAC[ten]}: ${bat ? "bật" : "tắt"}`, ...(await dsCongTac(env)) });
      }
      return json(await dsCongTac(env));
    }

    // Lưu IP băm (G6, mặc định TẮT): {bat:true|false}; không có `bat` thì chỉ trả trạng thái
    if (viec === "luu-ip") {
      if (body.bat == null) {
        const c = await docCauHinh(env, "luu_ip");
        return json({ luuIp: !!(c && c.bat === true) });
      }
      const bat = body.bat !== false;
      await datCauHinh(env, "luu_ip", { bat });
      await ghiNk("luu-ip", bat ? "bật" : "tắt");
      return json({ ok: true, luuIp: bat, msg: bat ? "Đã bật lưu IP băm" : "Đã tắt lưu IP băm" });
    }

    // soi đồ: trả nguyên nhân vật cho khung xem trang bị
    if (viec === "soi") {
      const u = await timTk(body.ten);
      if (!u) return loi(404, "Không thấy tài khoản");
      const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(u.id, Number(body.o) | 0).first();
      if (!row) return loi(404, "Không có nhân vật ở ô này");
      let nv; try { nv = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
      return json({ nv });
    }

    if (viec === "qua") {
      const u = await timTk(body.ten);
      if (!u) return loi(404, "Không thấy tài khoản");
      const slot = Number(body.o) | 0;
      const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(u.id, slot).first();
      if (!row) return loi(409, "Tài khoản chưa có nhân vật ở ô này");
      const h = JSON.parse(row.data);
      const tien = Math.max(0, Number(body.tien) || 0), xu = Math.max(0, Number(body.xu) || 0);
      h.gold = (Number(h.gold) || 0) + tien;
      h.xu = (Number(h.xu) || 0) + xu;
      traoMon(h, body.mon);
      danhDauQluc(h);
      await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
        .bind(JSON.stringify(h), u.id, slot).run();
      await ghiNk("qua", `${u.ten} ô ${slot}: +${tien} vàng, +${xu} xu, ${(body.mon || []).length} món`);
      return json({ ok: true, msg: `Đã gửi quà cho ${u.ten}` });
    }

    if (viec === "thong-bao") {
      const chu = String(body.chu ?? body.t ?? "").trim().slice(0, 300);   // client gửi { t }
      if (!chu) return loi(400, "Thiếu nội dung thông báo");
      await damBaoBang(env);
      await env.DB.prepare("INSERT INTO thong_bao (chu, boi, luc) VALUES (?,?,datetime('now'))").bind(chu, nd.ten).run();
      lamMoiThongBao();
      await ghiNk("thong-bao", chu);
      return json({ ok: true, msg: "Đã gửi thông báo" });
    }

    if (viec === "thong-bao-hen") {
      // F8: {act:"ds"|"tao"|"xoa"}; tao: {chu, luc} với luc = mili-giây (client) -> lưu UTC "YYYY-MM-DD HH:MM:SS"
      await damBaoBang(env);
      const act = String(body.act || body.viec || "ds");
      const dsHen = async () => {
        const st = await env.DB.prepare("SELECT id, chu, luc_phat, boi, phat, luc FROM thong_bao_hen ORDER BY phat, luc_phat LIMIT 100").all().catch(() => ({ results: [] }));
        return (st.results || []).map((r) => ({
          id: r.id | 0, chu: r.chu, lucPhat: r.luc_phat, boi: r.boi, phat: !!r.phat, luc: r.luc,
          t: Date.parse(String(r.luc_phat || "").replace(" ", "T") + "Z") || 0,
        }));
      };
      if (act === "tao") {
        const chu = String(body.chu ?? body.t ?? "").trim().slice(0, 300);
        const luc = Number(body.luc ?? body.den) || 0;
        if (!chu) return loi(400, "Thiếu nội dung thông báo");
        if (!(luc > Date.now() - 60000)) return loi(400, "Giờ phát đã qua");
        if (luc > Date.now() + 365 * 864e5) return loi(400, "Giờ phát quá xa (tối đa 1 năm)");
        const lucPhat = henLuc(luc);
        await env.DB.prepare("INSERT INTO thong_bao_hen (chu, luc_phat, boi, phat, luc) VALUES (?,?,?,0,datetime('now'))")
          .bind(chu, lucPhat, nd.ten).run();
        await ghiNk("thong-bao-hen", `${lucPhat}: ${chu}`);
        return json({ ok: true, msg: "Đã hẹn thông báo", ds: await dsHen() });
      }
      if (act === "xoa") {
        const id = Number(body.id) | 0;
        if (!id) return loi(400, "Thiếu mã thông báo hẹn");
        const r = await env.DB.prepare("DELETE FROM thong_bao_hen WHERE id = ? AND phat = 0").bind(id).run();
        if (!(r.meta && r.meta.changes)) return loi(409, "Không có thông báo hẹn này (hoặc đã phát)");
        await ghiNk("thong-bao-hen", `xoá #${id}`);
        return json({ ok: true, msg: "Đã xoá", ds: await dsHen() });
      }
      return json({ ds: await dsHen(), luc: Date.now() });
    }

    if (viec === "lich-hd") {
      const v = String(body.viec || "xem");
      const MAC = LICH_MAC;
      if (v === "xem") {
        const st = await env.DB.prepare("SELECT id, ten, kieu, gio, bat, thu, mac_gio, sua_ai, sua_luc FROM lich_hd ORDER BY id").all();
        let rows = st.results || [];
        if (!rows.length) {
          for (const m of MAC) {
            await env.DB.prepare("INSERT OR IGNORE INTO lich_hd (id, ten, kieu, gio, bat, thu, mac_gio) VALUES (?,?,?,?,1,'',?)")
              .bind(m.id, m.ten, "gio", m.gio, m.gio).run();
          }
          const st2 = await env.DB.prepare("SELECT id, ten, kieu, gio, bat, thu, mac_gio, sua_ai, sua_luc FROM lich_hd ORDER BY id").all();
          rows = st2.results || [];
        }
        return json({ gio: Date.now(), ds: rows.map((r) => ({
          id: r.id, ten: r.ten, kieu: r.kieu || "gio", gio: r.gio, bat: !!r.bat,
          thu: r.thu ? String(r.thu).split(",").filter(Boolean).map(Number) : [],
          so: [], mac: { gio: r.mac_gio }, tt: {},
          ...(r.sua_luc ? { sua: { ai: r.sua_ai, luc: Date.parse(String(r.sua_luc).replace(" ", "T") + "Z") || 0 } } : {}),
        })) });
      }
      if (v === "luu") {
        const id = Number(body.id) | 0;
        const gio = String(body.gio || "").slice(0, 140);
        if (!/^\d{1,2}(:\d{2})?(,\s*\d{1,2}(:\d{2})?)*$/.test(gio)) return loi(400, "Giờ phải dạng HH:MM, cách nhau dấu phẩy");
        await env.DB.prepare("UPDATE lich_hd SET gio = ?, bat = ?, thu = ?, sua_ai = ?, sua_luc = datetime('now') WHERE id = ?")
          .bind(gio, body.bat ? 1 : 0, (Array.isArray(body.thu) ? body.thu.join(",") : ""), nd.ten, id).run();
        await ghiNk("lich-hd", `#${id}: giờ ${gio}${body.bat ? "" : " (tắt)"}`);
        return json({ ok: true, msg: "Đã lưu lịch" });
      }
      if (v === "macDinh") {
        const id = Number(body.id) | 0;
        await env.DB.prepare("UPDATE lich_hd SET gio = mac_gio, bat = 1, sua_ai = ?, sua_luc = datetime('now') WHERE id = ?")
          .bind(nd.ten, id).run();
        await ghiNk("lich-hd", `#${id}: về mặc định`);
        return json({ ok: true, msg: "Đã về mặc định" });
      }
      return loi(400, "viec chưa hỗ trợ: " + v);
    }

    if (viec === "xu-ly") {
      const v = String(body.viec || "");
      const ten = String(body.ten || "");
      const u = ten ? await timTk(ten) : null;
      if (["khoa", "mo-khoa", "doi-mk", "xoa-tk", "da", "cap", "phai", "bo-hack", "luyen"].includes(v) && !u) {
        return loi(404, "Không thấy tài khoản " + ten);
      }
      if (["khoa", "xoa-tk", "doi-mk"].includes(v) && u.admin) return loi(409, "Không thao tác trên tài khoản quản trị");

      if (v === "tao") {
        const mk = String(body.mk || "");
        if (ten.length < 3 || mk.length < 4) return loi(400, "Tên ≥ 3 và mật khẩu ≥ 4 ký tự");
        if (await timTk(ten)) return loi(409, "Tên đã có người dùng");
        const muoi = crypto.getRandomValues(new Uint8Array(16));
        const bam = await bamMatKhau(mk, muoi);
        await env.DB.prepare("INSERT INTO users (ten, muoi, bam) VALUES (?,?,?)")
          .bind(ten, b64u(muoi), bam).run();
        await ghiNk("tao-tk", ten);
        return json({ ok: true, msg: "Đã tạo tài khoản " + ten });
      }
      if (v === "khoa") {
        const gio = Number(body.gio) || 0;
        const den = gio > 0 ? new Date(Date.now() + gio * 3600e3).toISOString().slice(0, 19).replace("T", " ") : null;
        await env.DB.batch([env.DB.prepare("INSERT INTO khoa_tk (user_id, den, ly_do, boi, luc) VALUES (?,?,?,?,datetime('now')) " +
          "ON CONFLICT(user_id) DO UPDATE SET den = excluded.den, ly_do = excluded.ly_do, boi = excluded.boi, luc = datetime('now')")
          .bind(u.id, den, String(body.lyDo || "").slice(0, 100), nd.ten), lenhThuHoiPhien(env, u.id)]);
        await ghiNk("khoa", `${ten}${den ? " tới " + den : " vĩnh viễn"} — ${body.lyDo || ""}`);
        const n = await daKhoiPhong(u.id, ten);   // khoá thì đá luôn khỏi khu đang chơi
        return json({ ok: true, msg: "Đã khoá " + ten + (n ? ` — đóng ${n} kết nối` : "") });
      }
      if (v === "mo-khoa") {
        await env.DB.prepare("DELETE FROM khoa_tk WHERE user_id = ?").bind(u.id).run();
        await ghiNk("mo-khoa", ten);
        return json({ ok: true, msg: "Đã mở khoá " + ten });
      }
      if (v === "doi-mk") {
        const mk = String(body.mk || "");
        if (mk.length < 4) return loi(400, "Mật khẩu ≥ 4 ký tự");
        const muoi = crypto.getRandomValues(new Uint8Array(16));
        const bam = await bamMatKhau(mk, muoi);
        await env.DB.batch([env.DB.prepare("UPDATE users SET muoi = ?, bam = ? WHERE id = ?").bind(b64u(muoi), bam, u.id), lenhThuHoiPhien(env, u.id)]);
        await ghiNk("doi-mk", ten);
        return json({ ok: true, msg: "Đã đổi mật khẩu " + ten });
      }
      if (v === "doi-mk-minh") {
        const mkc = String(body.cu || ""), mk = String(body.mk || "");
        const row = await env.DB.prepare("SELECT muoi, bam FROM users WHERE id = ?").bind(nd.id).first();
        if (!row) return loi(404, "Không thấy tài khoản");
        if ((await bamMatKhau(mkc, unb64u(row.muoi))) !== row.bam) return loi(403, "Mật khẩu hiện tại không đúng");
        if (mk.length < 4) return loi(400, "Mật khẩu mới ≥ 4 ký tự");
        const muoi = crypto.getRandomValues(new Uint8Array(16));
        await env.DB.batch([env.DB.prepare("UPDATE users SET muoi = ?, bam = ? WHERE id = ?").bind(b64u(muoi), await bamMatKhau(mk, muoi), nd.id), lenhThuHoiPhien(env, nd.id)]);
        await ghiNk("doi-mk-minh", nd.ten);
        return json({ ok: true, msg: "Đã đổi mật khẩu của bạn" });
      }
      if (v === "xoa-tk") {
        // MỘT lô D1 (guard → phụ thuộc → characters → users → chặn → nhật ký): lỗi ở bất kỳ câu nào hoàn tác cả lô, kể cả nhật ký.
        // Guard chặn (409, không tự xoá/hoàn gì): admin; tác giả CMS; đang có giao_dich (đồ/vàng ký quỹ của cả hai bên nằm trong hàng đó);
        // còn dòng ở bảng user_id mà schema thật KHÔNG có FK ON DELETE CASCADE tới users (xoá sẽ để mồ côi, không dọn đúng nghiệp vụ được).
        // Cùng các điều kiện được lặp lại trong câu đầu của lô nên race giữa kiểm và ghi (tạo giao dịch, thăng admin…) vẫn bị chặn.
        const coBang = async (b) => !!(await env.DB.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = ?").bind(b).first());
        const coCascade = async (b) => {
          try {
            const r = await env.DB.prepare(`PRAGMA foreign_key_list(${b})`).all();
            return (r.results || []).some((f) => String(f.table).toLowerCase() === "users" && f.from === "user_id" && (f.to == null || f.to === "id") && String(f.on_delete).toUpperCase() === "CASCADE");
          } catch { return false; }   // không đọc được schema → coi như không cascade (fail-closed)
        };
        const chanDk = [];   // { sql: câu SELECT 1 …, so: số tham số = u.id, msg }
        if (await coBang("giao_dich")) chanDk.push({ sql: "SELECT 1 FROM giao_dich WHERE a_user = ? OR b_user = ?", so: 2, msg: "Tài khoản đang trong giao dịch (có thể có đồ/vàng ký quỹ); hãy để giao dịch kết thúc hoặc huỷ trước, hệ thống không tự hoàn" });
        for (const [b, c] of [["portal_posts", "author_id"], ["portal_post_revisions", "actor_id"]]) {
          if (await coBang(b)) chanDk.push({ sql: `SELECT 1 FROM ${b} WHERE ${c} = ?`, so: 1, msg: "Tài khoản là tác giả nội dung CMS, không thể xoá" });
        }
        // Phần thưởng phòng đã công bố (room_rewards.claimed=0) chưa nhận: xoá nhân vật/tài khoản sẽ để biên nhận mồ côi, mất thưởng hợp lệ.
        // Chặn cả ở câu đầu của lô; bên công bố (room-rewards/qc-loot/private-farm) chèn có điều kiện theo chủ sở hữu nên thứ tự nào cũng không tạo biên nhận mồ côi.
        if (await coBang("room_rewards")) chanDk.push({ sql: "SELECT 1 FROM room_rewards WHERE user_id = ? AND claimed = 0", so: 1, msg: "Tài khoản còn phần thưởng phòng chưa nhận (room_rewards); xoá sẽ làm mất thưởng nên bị chặn, hãy để người chơi nhận hoặc xử lý biên nhận trước" });
        for (const b of ["cho", "minh_chu", "nhat_chia_se", "tk_thuong", "tong_kim", "tu_lam"]) {
          if ((await coBang(b)) && !(await coCascade(b))) chanDk.push({ sql: `SELECT 1 FROM ${b} WHERE user_id = ?`, so: 1, msg: `Bảng ${b} còn dữ liệu của tài khoản nhưng schema không có FK ON DELETE CASCADE; xoá sẽ để mồ côi nên bị chặn` });
        }
        const thamSo = (d) => Array(d.so).fill(u.id);
        for (const d of chanDk) if (await env.DB.prepare(d.sql).bind(...thamSo(d)).first()) return loi(409, d.msg);
        const phuThuoc = ["portal_account_versions"];
        if (await coBang("portal_roles")) phuThuoc.push("portal_roles");
        const chan = "INSERT INTO chan_nt (x) SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = ? AND admin = 0)" +
          chanDk.map((d) => ` OR EXISTS (${d.sql})`).join("");
        const lo = [env.DB.prepare(chan).bind(u.id, ...chanDk.flatMap(thamSo))];
        for (const b of phuThuoc) lo.push(env.DB.prepare(`DELETE FROM ${b} WHERE user_id = ?`).bind(u.id));
        lo.push(env.DB.prepare("DELETE FROM characters WHERE user_id = ?").bind(u.id));
        lo.push(env.DB.prepare("DELETE FROM users WHERE id = ? AND admin = 0").bind(u.id), chanNT(env.DB), lenhNk("xoa-tk", `${ten} — ${body.lyDo || ""}`));
        try { await env.DB.batch(lo); }
        catch (e) {
          if (/chan_nt|NOT NULL constraint/i.test(String(e && e.message))) return loi(409, "Tài khoản vừa đổi trạng thái (quản trị, giao dịch, tác giả CMS…) hoặc đã bị xoá; không có gì thay đổi");
          throw e;
        }
        return json({ ok: true, msg: "Đã xoá " + ten });
      }
      if (v === "da") {
        const n = await daKhoiPhong(u.id, ten);
        await ghiNk("da", `${ten}${n ? ` (đóng ${n} kết nối)` : " (không có kết nối)"}`);
        return json({ ok: true, msg: `Đã đá ${ten}` + (n ? ` — đóng ${n} kết nối` : " — không có kết nối trực tiếp") });
      }
      if (v === "bo-hack") {
        await ghiNk("bo-hack", ten);
        return json({ ok: true, msg: "Đã xoá cờ nghi tăng tốc của " + ten });
      }
      if (v === "luyen") {
        // luyện chiêu cho một nhân vật: { o: ô, chieu: mã chiêu, cap: cấp muốn đặt (0 = xoá chiêu) }
        const chieu = Number(body.chieu) || 0;
        if (!chieu) return loi(400, "Thiếu mã chiêu");
        const slot = Number(body.o) | 0;
        const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(u.id, slot).first();
        if (!row) return loi(409, "Nhân vật không tồn tại");
        const cap = Math.max(0, Math.min(300, Number(body.cap) || 0));
        const h = JSON.parse(row.data);
        h.skills = h.skills && typeof h.skills === "object" ? h.skills : {};
        if (cap > 0) h.skills[chieu] = cap; else delete h.skills[chieu];
        danhDauQluc(h);
        await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
          .bind(JSON.stringify(h), u.id, slot).run();
        await ghiNk("luyen", `${ten} ô ${slot}: chiêu ${chieu} = ${cap}`);
        return json({ ok: true, msg: cap > 0 ? `Đã luyện chiêu ${chieu} lên cấp ${cap} cho ${ten}` : `Đã bỏ chiêu ${chieu} của ${ten}`, skills: h.skills });
      }
      if (v === "cap" || v === "phai") {
        const slot = Number(body.o) | 0;
        const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(u.id, slot).first();
        if (!row) return loi(409, "Nhân vật không tồn tại");
        const h = JSON.parse(row.data);
        if (v === "cap") {
          const lv = Math.max(1, Math.min(200, Number(body.lv) || 1));
          h.lvl = lv;
          h.exp = 0;
        } else {
          h.fac = body.fac == null ? null : Number(body.fac);
        }
        danhDauQluc(h);
        await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
          .bind(JSON.stringify(h), u.id, slot).run();
        await ghiNk(v, `${ten} ô ${slot}: ${v === "cap" ? "cấp " + h.lvl : "phái " + h.fac}`);
        return json({ ok: true, msg: "Đã cập nhật " + (v === "cap" ? "cấp" : "phái") });
      }
      if (v === "ds-mau-bot") return json({ ds: [] });
      return loi(400, "viec chưa hỗ trợ: " + v);
    }

    // Dọn bảng theo tuổi (G6): quản trị bấm tay, không tự chạy. Trả số dòng đã xoá từng bảng.
    if (viec === "don-bang") {
      const viecXoa = [
        ["so_nhip", "DELETE FROM so_nhip WHERE ngay < date('now', ?)", "-30 days"],
        ["canh_bao", "DELETE FROM canh_bao WHERE luc < datetime('now', ?)", "-90 days"],
        ["nhat_ky", "DELETE FROM nhat_ky WHERE luc < datetime('now', ?)", "-180 days"],
        ["lich_su_gd", "DELETE FROM lich_su_gd WHERE luc < datetime('now', ?)", "-90 days"],
        ["loi_nhan", "DELETE FROM loi_nhan WHERE luc < datetime('now', ?)", "-30 days"],
        ["thong_bao", "DELETE FROM thong_bao WHERE luc < datetime('now', ?)", "-30 days"],
        ["thong_bao_hen", "DELETE FROM thong_bao_hen WHERE phat = 1 AND luc < datetime('now', ?)", "-30 days"],
      ];
      const kq = {};
      for (const [ten, sql, moc] of viecXoa) {
        try { const r = await env.DB.prepare(sql).bind(moc).run(); kq[ten] = (r.meta && r.meta.changes) | 0; }
        catch { kq[ten] = -1; }
      }
      await ghiNk("don-bang", JSON.stringify(kq));
      return json({ ok: true, kq, msg: "Đã dọn bảng theo tuổi (xem kq từng bảng)" });
    }

    if (viec === "ma-qua") return maQuaAdmin(c, body, ghiNk);

    if (viec === "nv") {
      // devtool: đẩy nhân vật từ trình duyệt lên (chỉ tài khoản quản trị)
      const slot = Number(body.o) | 0;
      if (!body.hero) return loi(400, "Thiếu hero");
      const w = await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
        .bind(JSON.stringify(body.hero), nd.id, slot).run();
      if (!w.meta || Number(w.meta.changes) < 1) return loi(404, "Không có nhân vật ở ô này");
      await ghiNk("nv", `${nd.ten} ô ${slot}: đẩy nhân vật từ devtool`);
      return json({ ok: true });
    }

    if (viec === "uy-thac") {
      // devtool (công cụ thử): {o, xem:1} -> trạng thái giờ ủy thác hôm nay; {o, gio, bai, boCap} -> như vừa vắng `gio` giờ rồi vào lại
      // (chạy đúng uy-thac.js chot như /api/nhip, lưu nhân vật có kiểm phiên bản). Bất kể công tắc "uy-thac" (công tắc chỉ khoá đường tự chốt).
      const slot = Number(body.o) | 0;
      const row = await env.DB.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      if (!row) return loi(404, "Không có nhân vật ở ô này");
      const hero = JSON.parse(row.data), now = Date.now();
      const trangThai = () => { const g = gioConLai(hero, now); return { dung: g.fr + g.bu, gioNgay: UT.gioNgay, mienPhi: g.fr, bch: g.bch, conGiay: g.duoc }; };
      if (body.xem) return json({ ok: true, trangThai: trangThai() });
      const bai = Number(body.bai) | 0;
      if (!laBaiUyThac(bai)) return loi(400, "Bãi không phải bãi luyện công");
      const gio = Math.max(0.05, Math.min(48, Number(body.gio) || 1));
      const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
      const ut = srv.ut && typeof srv.ut === "object" ? srv.ut : (srv.ut = {});
      if (body.boCap) { ut.fr = 0; ut.bu = 0; ut.ngay = null; }
      ut.dang = 1; ut.z = bai; ut.t = now - Math.round(gio * 3600e3);
      const uyThac = chotUyThac(hero, { now });
      const r = await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND id = ? AND ver = ?")
        .bind(JSON.stringify(hero), nd.id, slot, row.id, row.ver).run();
      // D1 đếm cả dòng do trigger characters_ver sinh ra -> changes có thể là 2; chỉ 0 mới là không ghi được.
      if (!r.meta || Number(r.meta.changes) < 1) return loi(409, "Nhân vật vừa thay đổi — thử lại", "nhan-vat-da-thay-doi");
      await ghiNk("uy-thac", `thử ${gio} giờ ở bãi ${bai} (${nd.ten} ô ${slot})`);
      return json({ ok: true, uyThac, trangThai: trangThai(), tui: { exp: hero.exp, lvl: hero.lvl, gold: hero.gold, bag: hero.bag } });
    }

    return loi(400, "nhóm quản trị chưa hỗ trợ: " + viec);
}
