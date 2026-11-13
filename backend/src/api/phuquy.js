// Endpoint /api/phu-quy  (tách từ index.js)
import { json, loi } from "../util.js";
import {chayNT} from '../nguyentu.js';
import {activitySchema,activityOwner,activityWrite} from '../activity-schema.js';

export async function phuQuy(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Phú Quý Cẩm Hạp — Thần Tài (net.js phuQuy(o,b): {viec, n}).
    // Client hiện khung thoại bằng {say:{text, opts:[[nhãn, viec, n], …]}} và cập nhật bằng {nv}.
    // Bản tự chủ: trò "đoán số" 10–99, 100 vàng một lượt, trúng được 1000 vàng; lưu thống kê vào D1.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw=env.DB.raw;
    await activitySchema(raw);
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,row,slot)) return loi(409,"Nhân vật đã thay đổi — hãy mở lại hoạt động");
    const hero = JSON.parse(row.data);
    const tk = await env.DB.prepare("SELECT luot, thang, thua FROM phu_quy WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    const thongKe = { luot: tk ? tk.luot : 0, thang: tk ? tk.thang : 0, thua: tk ? tk.thua : 0 };
    const GIA = 100, THUONG = 1000;
    const luuTk = () => raw.prepare(
      "INSERT INTO phu_quy (user_id, slot, luot, thang, thua, luc) VALUES (?,?,?,?,?,datetime('now')) " +
      "ON CONFLICT(user_id, slot) DO UPDATE SET luot = excluded.luot, thang = excluded.thang, thua = excluded.thua, luc = datetime('now')")
      .bind(nd.id, slot, thongKe.luot, thongKe.thang, thongKe.thua);
    const menu = () => ({
      say: {
        text: "Phú Quý Cẩm Hạp: đoán một số 10–99. Mỗi lượt " + GIA + " vàng, trúng được " + THUONG +
              " vàng. Đã chơi " + thongKe.luot + " lượt (thắng " + thongKe.thang + ", thua " + thongKe.thua + "). " +
              "Hiện có " + (Number(hero.gold) || 0) + " vàng.",
        opts: [["Chơi (nhập số 10–99)", "choi", GIA], ["Xem luật", "luat", null], ["Thôi", null, null]],
      },
      nv: hero, thongKe,
    });

    if (viec === "mo") return json(menu());

    if (viec === "luat") {
      return json({ say: { text: "Luật: chọn một số từ 10 đến 99. Máy quay ngẫu nhiên cùng khoảng; trùng số thì nhận " +
                                  THUONG + " vàng, không trùng thì mất " + GIA + " vàng.",
                            opts: [["Quay lại", "mo", null]] }, nv: hero, thongKe });
    }

    if (viec === "choi") {
      const n = Number(body.n);
      if (!Number.isInteger(n) || n < 10 || n > 99) return loi(400, "Số phải trong khoảng 10–99");
      if ((Number(hero.gold) || 0) < GIA) return loi(409, "Không đủ " + GIA + " vàng");
      hero.gold = (Number(hero.gold) || 0) - GIA;
      const ra = 10 + Math.floor(Math.random() * 90);
      thongKe.luot += 1;
      const trung = ra === n;
      if (trung) { hero.gold += THUONG; thongKe.thang += 1; } else thongKe.thua += 1;
      await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),luuTk()]);
      return json({
        say: {
          text: trung
            ? "Cẩm hạp mở ra số " + ra + " — trùng số bạn chọn! Bạn nhận " + THUONG + " vàng."
            : "Cẩm hạp mở ra số " + ra + ", không trùng số " + n + ". Mất " + GIA + " vàng.",
          opts: [["Chơi tiếp", "choi", GIA], ["Thôi", null, null]],
        },
        nv: hero, thongKe, ketQua: { ban: n, ra, trung, thuong: trung ? THUONG : -GIA },
      });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
