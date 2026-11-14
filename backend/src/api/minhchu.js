// Endpoint /api/minh-chu  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import { congExp } from "../thuong.js";
import MC_DATA from "../minh-chu.json";
import {chayNT,chanNT} from "../nguyentu.js";
import {activityOwner,activityWrite} from "../activity-schema.js";
import {nhanMon} from "../tui.js";

export async function minhChu(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Võ Lâm Minh Chủ — nhiệm vụ ngày của Hắc Bạch Sứ Giả / người nhận thư (net.js minhChu(o,b):
    // {viec: "mo" | "nhan" | "nguoi" | "haiBat" | "hai" | "thuong", ai?, cay?}).
    // Dữ liệu: assets/data/minh-chu.json → backend/src/minh-chu.json (16 cây, 2 người nhận, 4 loại cây).
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw = env.DB.raw;
    await raw.prepare("CREATE TABLE IF NOT EXISTS minh_chu(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,nv TEXT NOT NULL,xong INTEGER NOT NULL DEFAULT 0,thuong INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot))").run();
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhiệm vụ");
    const hero = JSON.parse(row.data);
    const ngay = new Date().toISOString().slice(0, 10);
    const docMc = () => env.DB.prepare("SELECT nv, xong, thuong FROM minh_chu WHERE user_id = ? AND slot = ? AND ngay = ?")
      .bind(nd.id, slot, ngay).first();
    const ghiMc = (nv, xong, thuong, prior = null) => {
      // Progress-only writes also join character CAS so stale requests cannot reopen rewards.
      const write = prior ? raw.prepare(
        "UPDATE minh_chu SET nv = ?, xong = ?, thuong = ?, luc = datetime('now') " +
        "WHERE user_id = ? AND slot = ? AND ngay = ? AND nv = ? AND xong = ? AND thuong = ?")
        .bind(JSON.stringify(nv), xong, thuong, nd.id, slot, ngay, prior.raw.nv, prior.raw.xong, prior.raw.thuong)
        : raw.prepare(
          "INSERT INTO minh_chu (user_id, slot, ngay, nv, xong, thuong, luc) VALUES (?,?,?,?,?,?,datetime('now')) " +
          "ON CONFLICT(user_id, slot) DO UPDATE SET ngay = excluded.ngay, nv = excluded.nv, xong = excluded.xong, " +
          "thuong = excluded.thuong, luc = datetime('now') WHERE minh_chu.ngay <> excluded.ngay")
          .bind(nd.id, slot, ngay, JSON.stringify(nv), xong, thuong);
      return chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), write, chanNT(raw)]);
    };
    const cayCua = (id) => MC_DATA.cay.find((c) => Number(c.id) === Number(id));
    const loaiCua = (loai) => MC_DATA.loaiCay.find((l) => Number(l.loai) === Number(loai));
    const docNv = async () => {
      const r = await docMc();
      if (!r || !r.nv) return null;
      let nv = null;
      try { nv = JSON.parse(r.nv); } catch { nv = null; }
      return nv ? { nv, xong: !!r.xong, thuong: !!r.thuong, raw: r } : null;
    };
    const tomTat = (q) => (q ? `Nhiệm vụ hôm nay: nói chuyện với ${q.nv.nguoi} và hái ${q.nv.cay.length} cây ` +
      `(đã hái ${q.nv.cayXong.length}/${q.nv.cay.length}${q.nv.daNoi ? ", đã nói chuyện" : ""}).` : "Hôm nay chưa nhận nhiệm vụ.");
    const MENU = { text: "'Hiệp Chi Đại Giả, Vì Nước Vì Dân'. Lần này ta phụng mệnh sư phụ, đến đây để tìm các chư vị anh hùng hào kiệt. Nhà ngươi có phải là người mà ta muốn tìm không?",
                   opts: [["Ta đến nhận nhiệm vụ Võ Lâm Minh Chủ", "nhan"],
                          ["Ta đến nhận thưởng nhiệm vụ", "thuong"],
                          ["Kết thúc đối thoại", null]] };

    if (viec === "mo") {
      const q = await docNv();
      return json({ say: MENU, talk: [tomTat(q)], nv: hero });
    }

    if (viec === "nhan") {
      const q = await docNv();
      if (q) return json({ say: MENU, talk: ["Ngươi đã nhận nhiệm vụ hôm nay rồi.", tomTat(q)], nv: hero });
      // chọn theo ngày + tài khoản để cả ngày ổn định
      let h = 0;
      for (const ch of (ngay + ":" + nd.ten)) h = (h * 31 + ch.charCodeAt(0)) % 100000;
      const nguoi = MC_DATA.nguoiNhan[h % MC_DATA.nguoiNhan.length].ten;
      const cay = [];
      for (let i = 0; i < 3; i++) {
        const c = MC_DATA.cay[(h + i * 5) % MC_DATA.cay.length];
        if (!cay.includes(c.id)) cay.push(c.id);
      }
      const nv = { nguoi, daNoi: false, cay, cayXong: [], bat: {} };
      await ghiMc(nv, 0, 0);
      const dsCay = cay.map((id) => { const c = cayCua(id); const l = loaiCua(c.loai);
        return `${l.ten} (bãi ${c.bai}, toạ độ ${c.x}, ${c.y})`; }).join(" · ");
      return json({ talk: [`Nhiệm vụ hôm nay: đến nói chuyện với ${nguoi}, rồi hái: ${dsCay}.`,
                           "Cây chỉ cho hái khi ngươi đứng yên thu thập, mỗi cây cách nhau 60 giây."],
                    nv: hero, nvMc: nv });
    }

    if (viec === "nguoi") {
      const q = await docNv();
      const ai = String(body.ai || "");
      if (!q) return json({ talk: ["Ngươi chưa nhận nhiệm vụ Võ Lâm Minh Chủ."], nv: hero });
      if (q.nv.nguoi !== ai) return json({ talk: [`${ai} không phải người trong nhiệm vụ hôm nay của ngươi.`], nv: hero });
      if (!q.nv.daNoi) { q.nv.daNoi = true; await ghiMc(q.nv, q.xong ? 1 : 0, q.thuong ? 1 : 0, q); }
      const n2 = MC_DATA.nguoiNhan.find((x) => x.ten === ai) || {};
      return json({ talk: [`${ai}: Ta đã nghe nói về ngươi. ${n2.noi ? "Hẹn gặp ở " + n2.noi + "." : ""}`,
                           "Ngươi hãy đi hái đủ cây rồi quay lại nhận thưởng."],
                    nv: hero, nvMc: q.nv });
    }

    if (viec === "haiBat") {
      const q = await docNv();
      const c = cayCua(body.cay);
      if (!q) return loi(409, "Chưa nhận nhiệm vụ Võ Lâm Minh Chủ");
      if (!c) return loi(409, "Không thấy cây này");
      if (!q.nv.cay.includes(c.id)) return loi(409, "Cây này không thuộc nhiệm vụ hôm nay");
      if (q.nv.cayXong.includes(c.id)) return loi(409, "Cây này đã hái rồi");
      const l = loaiCua(c.loai) || {};
      q.nv.bat = q.nv.bat || {};
      q.nv.bat[c.id] = Date.now();
      await ghiMc(q.nv, q.xong ? 1 : 0, q.thuong ? 1 : 0, q);
      return json({ haiGiay: 3, cay: { id: c.id, ten: l.ten, bai: c.bai, x: c.x, y: c.y }, nv: hero });
    }

    if (viec === "hai") {
      const q = await docNv();
      const c = cayCua(body.cay);
      if (!q) return loi(409, "Chưa nhận nhiệm vụ Võ Lâm Minh Chủ");
      if (!c || !q.nv.cay.includes(c.id)) return loi(409, "Cây này không thuộc nhiệm vụ hôm nay");
      if (q.nv.cayXong.includes(c.id)) return loi(409, "Cây này đã hái rồi");
      const bat = Number((q.nv.bat || {})[c.id]) || 0;
      if (!bat || Date.now() - bat < 2500) return loi(409, "Phải thu thập đủ thời gian mới hái được");
      const l = loaiCua(c.loai) || {};
      const iid = Number(String(l.mon || "ms:0").split(":")[1]) || 0;
      q.nv.cayXong.push(c.id);
      if (iid && !nhanMon(hero, { k: l.mon, n: 1 })) return loi(409, "Hành trang không đủ chỗ — lượt hái vẫn được giữ");
      const need = EXP_TABLE[Math.min(Math.max((Number(hero.lvl) || 1) - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      const exp = Math.max(1, Math.round(need * 0.005));
      congExp(hero, exp);   // F0: một quy tắc lên cấp duy nhất (thuong.js)
      await ghiMc(q.nv, 0, 0, q);
      return json({ nv: hero, msg: `Hái ${l.ten}: +1 ${l.mon} (id ${iid}), +${exp} điểm kinh nghiệm`, cd: 60, nvMc: q.nv });
    }

    if (viec === "thuong") {
      const q = await docNv();
      if (!q) return loi(409, "Chưa nhận nhiệm vụ Võ Lâm Minh Chủ");
      if (q.thuong) return loi(409, "Hôm nay đã nhận thưởng rồi");
      const duCay = q.nv.cay.every((id) => q.nv.cayXong.includes(id));
      if (!q.nv.daNoi || !duCay) {
        return json({ say: MENU, talk: ["Ngươi chưa làm xong nhiệm vụ.", tomTat(q)], nv: hero });
      }
      const need = EXP_TABLE[Math.min(Math.max((Number(hero.lvl) || 1) - 1, 0), EXP_TABLE.length - 1)] || 1e9;
      const exp = Math.max(1, Math.round(need * 0.03));
      const gold = 20000;
      hero.gold = (Number(hero.gold) || 0) + gold;
      congExp(hero, exp);   // F0: một quy tắc lên cấp duy nhất (thuong.js)
      await ghiMc(q.nv, 1, 1, q);
      return json({ talk: [`Xứng đáng là anh hùng. Nhận ${exp} điểm kinh nghiệm và ${gold} vàng.`],
                    tin: [`Võ Lâm Minh Chủ: +${exp} điểm kinh nghiệm, +${gold} vàng`], nv: hero, nvMc: q.nv });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
