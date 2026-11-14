// Endpoint /api/vuot-ai  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import VA_DATA from "../vuot-ai.json";
import {serverTransfer} from '../server-transfer.js';

export async function vuotAi(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Vượt Ải — Thách thức thời gian (net.js vuotAi(o,b): {viec: "vao" | "ra" | "chet" | "xem"}).
    // Dữ liệu: assets/data/vuot-ai.json → backend/src/vuot-ai.json (2 bậc: 464 sơ cấp, 480 cao cấp;
    // mỗi bậc 28 đợt, tổng 617 quái; quái ải do client sinh từ hero.va.dang, máy chủ đếm kill loại 4).
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "xem");
    const slot = Number(body.o) | 0;
    const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    const hero = JSON.parse(row.data);
    const lvl = Math.max(1, Number(hero.lvl) || 1);
    const ngay = new Date().toISOString().slice(0, 10);
    const luu = () => env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
      .bind(JSON.stringify(hero), nd.id, slot).run();
    const TOI_DA = 4, PHI = 5000;
    const va = hero.va && typeof hero.va === "object" ? hero.va : {};
    const bacCua = (c) => VA_DATA.cap.find((x) => x.cap === c) || null;
    const soLanHomNay = async () => {
      const st = await env.DB.prepare("SELECT COUNT(*) AS n FROM vuot_ai WHERE user_id = ? AND slot = ? AND ngay = ?")
        .bind(nd.id, slot, ngay).first();
      return (st && st.n) || 0;
    };
    const ghiSo = (cap, ket, kn, bai) => env.DB.prepare(
      "INSERT INTO vuot_ai (user_id, slot, cap, bai, ket, kn, ngay, luc) VALUES (?,?,?,?,?,?,?,datetime('now'))")
      .bind(nd.id, slot, cap, bai, ket ? 1 : 0, kn, ngay).run();
    const chuanHoa = () => {
      va.luot = Number(va.luot) || 0;
      va.toiDa = TOI_DA;
      va.phi = { gian: 1, tien: PHI };
      va.lo = 50;
      va.nhin = Number(va.nhin) || 0;
      va.keo = Number(va.keo) || 180;
      va.mau = va.mau || { 1: 1, 2: 1 };
      va.dang = va.dang || null;
      va.gio = Date.now();
      hero.va = va;
    };

    if (viec === "xem" || viec === "mo") {
      chuanHoa();
      return json({ nv: hero, va, homNay: await soLanHomNay(), toiDa: TOI_DA });
    }

    if (viec === "vao") {
      chuanHoa();
      if (va.dang && !va.dang.ket) return loi(409, "Đang trong ải, phải ra trước");
      const cap = Number(body.cap) || (lvl >= 90 ? 2 : 1);
      const B = bacCua(cap);
      if (!B) return loi(400, "Bậc ải không hợp lệ");
      if (lvl < B.lo || lvl > B.hi) return loi(409, `${B.ten} chỉ nhận cấp ${B.lo}–${B.hi} (bạn cấp ${lvl})`);
      const da = await soLanHomNay();
      // hook kiểm thử: tài khoản thử + cờ test được miễn giới hạn 4 lượt/ngày và lệ phí (chỉ ?test=1)
      const duocThu = body.test === 1 && env.TEST_MODE === "1";
      if (da >= TOI_DA && !duocThu) return loi(409, `Hôm nay đã vào ải ${da}/${TOI_DA} lần`);
      if ((Number(hero.gold) || 0) < PHI && !duocThu) return loi(409, `Cần ${PHI} vàng lệ phí vào ải`);
      if (!duocThu) hero.gold = (Number(hero.gold) || 0) - PHI;
      va.dang = {
        cap: B.cap, bai: B.bai, dot: 1, tong: B.dot.length, dem: 0, giet: [],
        bd: Date.now() + 15000, han: VA_DATA.han, ket: 0,
      };
      va.gio = Date.now();
      serverTransfer(hero,B.bai,VA_DATA.vao[0],VA_DATA.vao[1]);
      await luu();
      return json({ di: { z: B.bai, at: VA_DATA.vao }, talk: [`${B.ten}: quái xuất hiện sau 15 giây, cố thủ ${VA_DATA.han / 60} phút.`], nv: hero });
    }

    if (viec === "xongDot") {
      // MÁY CHỦ giữ tiến độ đợt: client chỉ báo "đợt này đã hết quái"; máy chủ kiểm đúng số đợt hiện tại
      // rồi mới tăng — trước đây KHÔNG có đường nào tăng `dot` hay đặt `ket`, nên Vượt Ải không bao giờ
      // hoàn thành và `ra` luôn trả 0 EXP.
      chuanHoa();
      const D = va.dang;
      if (!D) return loi(409, "Không ở trong ải");
      const B0 = bacCua(D.cap);
      if (!B0) return loi(400, "Bậc ải không hợp lệ");
      if (D.ket) return json({ nv: hero, va: { dot: D.dot, tong: B0.dot.length, ket: D.ket } });
      const dot = Number(body.dot) | 0;
      if (dot !== (Number(D.dot) | 0)) return loi(409, "Đợt không khớp");
      const now = Date.now();
      if (now < (Number(D.bd) || 0)) return loi(409, "Chưa tới giờ xuất quái");
      if (now - (Number(D.xongLuc) || 0) < 5000) return loi(409, "Vừa xong đợt trước");
      D.xongLuc = now;
      if ((Number(D.dot) | 0) >= B0.dot.length) { D.ket = 1; D.ketLuc = now; }
      else D.dot = (Number(D.dot) | 0) + 1;
      D.bd = now;                       // đợt mới: quái xuất hiện ngay (client tự nghỉ 4 giây giữa đợt)
      va.dang = D; hero.va = va;
      await luu();
      return json({ nv: hero, va: { dot: D.dot, tong: B0.dot.length, ket: D.ket || 0 } });
    }

    if (viec === "ra" || viec === "chet") {
      chuanHoa();
      const D = va.dang;
      if (!D) return json({ nv: hero, msg: "Không ở trong ải" });
      const B = bacCua(D.cap);
      const xong = !!D.ket;
      let kn = 0;
      if (xong && B) {
        const phut = Math.max(0, Math.floor((Date.now() - (D.bd || Date.now())) / 60000));
        const w = B.xong;
        kn = phut < w.m ? Math.floor(w.a * (1 - phut / w.m)) + w.b : w.c;
        kn *= 1000;
      }
      va.dang = null;
      va.luot = (Number(va.luot) || 0) + 1;
      hero.va = va;
      if (kn > 0) {
        hero.exp = (Number(hero.exp) || 0) + kn;
        let lvlHt = lvl;
        const need = (l) => EXP_TABLE[Math.min(Math.max(l - 1, 0), EXP_TABLE.length - 1)] || 1e9;
        while (lvlHt < EXP_TABLE.length && hero.exp >= need(lvlHt)) { hero.exp -= need(lvlHt); lvlHt += 1; }
        hero.lvl = lvlHt;
      }
      serverTransfer(hero,VA_DATA.ve.z,VA_DATA.ve.at[0],VA_DATA.ve.at[1]);
      await luu();
      await ghiSo(D.cap, xong, kn, D.bai);
      return json({
        nv: hero,
        ...(kn ? { vaKq: { kn, tin: [`Vượt ải thành công — nhận ${kn} điểm kinh nghiệm.`] } } : {}),
        di: { z: VA_DATA.ve.z, at: VA_DATA.ve.at },
        msg: xong ? "Đã vượt qua ải" : (viec === "chet" ? "Tử vong trong ải — về Ba Lăng" : "Rời ải — về Ba Lăng"),
      });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
