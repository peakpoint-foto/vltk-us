// Endpoint /api/tong-kim  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import TK_SHOP from "../tong-kim-shop.json";
import {serverTransfer} from '../server-transfer.js';
import TK_DATA from '../tong-kim.json';
import {XungDot} from '../nguyentu.js';

export async function tongKim(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Tống Kim (net.js tongKim(o,b)): bản tự chủ giữ trạng thái phe/điểm trong D1 và trả đúng hình dạng
    // {mo | vao | luat | shop | tin | nv}; các việc của trận thật (moTran/ketTran) chưa có hệ chiến trường.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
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
      const t0 = await tranSong();
      const opts = [["Chọn phe Tống", "phe", 0], ["Chọn phe Kim", "phe", 1], ["Quân nhu", "qn", null],
                    ["Vào chiến trường", "vao", null], ["Xem trận", "xemTran", null]];
      if (nd.admin) opts.push(["Mở trận (quản trị)", "moTran", null], ["Kết thúc trận (quản trị)", "ketTran", null]);
      opts.push(["Đóng", null, null]);
      return json({ say: { text: t0
                  ? "Chiến trường Tống Kim đang mở — Tống " + (t0.diem_tong | 0) + " điểm, Kim " + (t0.diem_kim | 0) + " điểm."
                  : "Chiến trường Tống Kim chưa mở trận. Chọn phe rồi chờ Mộ binh quan phát lệnh.",
                opts }, mo: trangThai, tran: docTran(t0), luat, nv: hero });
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
      if(!nd.admin&&!(body.test===1&&env.TEST_MODE==='1'))return loi(403,'Chỉ quản trị được kết thúc trận');
      const t = await tranSong();
      if (!t) return loi(409, "Không có trận nào đang mở");
      const closeMatch=c.requestMemo?.get('tk-close-match');
      if(closeMatch!==undefined&&closeMatch!==t.id)return loi(409,'Trận cần kết thúc đã thay đổi');
      c.requestMemo?.set('tk-close-match',t.id);
      const diemTong = Math.max(0, Number(body.diemTong ?? body.tong) || (t.diem_tong | 0));
      const diemKim = Math.max(0, Number(body.diemKim ?? body.kim) || (t.diem_kim | 0));
      const huy = viec === "huyTran";
      const thang = huy ? -1 : (diemTong === diemKim ? -1 : (diemTong > diemKim ? 0 : 1));
      const closed=await env.DB.prepare(
        "UPDATE tk_tran SET trang_thai = 2, diem_tong = ?, diem_kim = ?, thang = ?, ket_luc = datetime('now') WHERE id = ? AND trang_thai=1 AND diem_tong=? AND diem_kim=?")
        .bind(diemTong, diemKim, thang, t.id,t.diem_tong,t.diem_kim).run();
      if(closed?.meta?.changes!==1)throw new XungDot();
      // cộng điểm cho người đã chọn phe (thắng +100, thua +20, hoà +50)
      const thuong = (phe) => (thang < 0 ? 50 : phe === thang ? 100 : 20);
      const moi = await env.DB.prepare("SELECT user_id, slot, phe FROM tong_kim WHERE phe >= 0").all();
      for (const r of (moi.results || [])) {
        await env.DB.prepare("UPDATE tong_kim SET diem = diem + ?, luc = datetime('now') WHERE user_id = ? AND slot = ?")
          .bind(thuong(r.phe), r.user_id, r.slot).run();
      }
      const cuaToi = await env.DB.prepare("SELECT phe, diem FROM tong_kim WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      await env.DB.prepare("INSERT INTO nhat_ky (boi, viec, chi_tiet, luc) VALUES (?,?,?,datetime('now'))")
        .bind(nd.ten, "tk-ketTran", "#" + t.id + " Tống " + diemTong + " - Kim " + diemKim + " → " + (thang < 0 ? "hoà/huỷ" : thang === 0 ? "Tống thắng" : "Kim thắng")).run();
      const pheToi = cuaToi && Number(cuaToi.phe) >= 0 ? Number(cuaToi.phe) : null;
      // ----- thưởng cuối trận theo hạng (hạ người nhiều nhất) -----
      const dsNguoi = await env.DB.prepare("SELECT ten, phe, ha, chet FROM tk_nguoi WHERE tran_id = ? ORDER BY ha DESC, chet ASC").bind(t.id).all();
      const bang = dsNguoi.results || [];
      const ketQua = [];
      for (let i = 0; i < bang.length; i++) {
        const r0 = bang[i], hang = i + 1;
        const rowNv = await env.DB.prepare(
          "SELECT c.user_id, c.slot, c.data, u.id AS uid FROM characters c JOIN users u ON u.id = c.user_id " +
          "WHERE json_extract(c.data, '$.name') = ? LIMIT 1").bind(r0.ten).first();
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
        hv.exp = (Number(hv.exp) || 0) + exp;
        hv.gold = (Number(hv.gold) || 0) + gold;
        hv.diemTk = (Number(hv.diemTk) || 0) + diemTk;
        let lv = lvl;
        const can = (x) => EXP_TABLE[Math.min(Math.max(x - 1, 0), EXP_TABLE.length - 1)] || 1e9;
        while (lv < EXP_TABLE.length && hv.exp >= can(lv)) { hv.exp -= can(lv); lv += 1; }
        hv.lvl = lv;
        const bag = Array.isArray(hv.bag) ? hv.bag : [];
        const mon = [];
        const soMon = (thangPhe >= 0 && (r0.phe | 0) === thangPhe) ? (hang === 1 ? 2 : 1) : (hang === 1 ? 1 : 0);
        for (let k = 0; k < soMon; k++) {
          const [iid0] = TK_SHOP[(hang + k) % TK_SHOP.length];
          const co = bag.find((b) => b && Number(b.u) === iid0);
          if (co) co.n = (Number(co.n) || 0) + 1;
          else bag.push({ u: iid0, n: 1, k: "srv:" + iid0 });
          mon.push({ u: iid0, n: 1 });
        }
        hv.bag = bag.slice(0, 120);
        await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
          .bind(JSON.stringify(hv), rowNv.user_id, rowNv.slot).run();
        await env.DB.prepare(
          "INSERT INTO tk_thuong (user_id, slot, tran_id, ten, phe, ha, chet, hang, exp, gold, diem, mon, luc) " +
          "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))")
          .bind(rowNv.user_id, rowNv.slot, t.id, r0.ten, r0.phe | 0, r0.ha | 0, r0.chet | 0, hang, exp, gold, diemTk, JSON.stringify(mon)).run();
        ketQua.push({ ten: r0.ten, phe: r0.phe | 0, ha: r0.ha | 0, chet: r0.chet | 0, hang, exp, gold, diem: diemTk, mon });
      }
      const cuaToiThuong = ketQua.find((x) => x.ten === nd.ten || (hero && x.ten === hero.name)) || null;
      return json({ ok: true, tran: { id: t.id, diem: { tong: diemTong, kim: diemKim }, thang },
                    dsThuong: ketQua,
                    ket: { thang, diem: { tong: diemTong, kim: diemKim },
                           thuong: pheToi === null ? null : thuong(pheToi),
                           chiTiet: cuaToiThuong },
                    mo: { phe: cuaToi ? cuaToi.phe : -1, diem: (cuaToi && cuaToi.diem) || 0 },
                    msg: thang < 0 ? "Trận kết thúc — hoà" : ("Trận kết thúc — " + (thang === 0 ? "Tống" : "Kim") + " thắng"),
                    nv: hero });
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
