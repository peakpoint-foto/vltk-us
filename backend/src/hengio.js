// THÔNG BÁO HỆN GIỜ (F8): quản trị hẹn giờ, đến giờ thì nhịp phát như thông báo toàn server.
// Bảng thong_bao_hen(id, chu, luc_phat, boi, phat, luc). luc_phat lưu UTC "YYYY-MM-DD HH:MM:SS"
// (cùng dạng datetime('now') của SQLite) để so được bằng SQL, không phụ thuộc giờ máy chủ.
import { lamMoiThongBao } from "./thongbao.js";

let lanPhat = 0;                     // đệm trong isolate: tối đa 1 lượt kiểm / 5 giây
export function xoaDemHen() { lanPhat = 0; }

const utc = (ms) => new Date(Number(ms)).toISOString().slice(0, 19).replace("T", " ");

// Phát các thông báo đã tới giờ: mỗi dòng đúng MỘT lần (UPDATE có điều kiện phat = 0 thắng cuộc),
// rồi chèn vào thong_bao để mọi phòng DO nhận như thông báo thường trong 60 giây sau.
export async function phatThongBaoHen(env) {
  const now = Date.now();
  if (now - lanPhat < 5000) return 0;
  lanPhat = now;
  let n = 0;
  try {
    const st = await env.DB.prepare(
      "SELECT id, chu FROM thong_bao_hen WHERE phat = 0 AND luc_phat <= datetime('now') ORDER BY id LIMIT 5"
    ).all();
    for (const r of (st.results || [])) {
      const up = await env.DB.prepare("UPDATE thong_bao_hen SET phat = 1 WHERE id = ? AND phat = 0").bind(r.id).run();
      if (up && up.meta && up.meta.changes) {
        await env.DB.prepare("INSERT INTO thong_bao (chu, boi, luc) VALUES (?, ?, datetime('now'))")
          .bind(String(r.chu || "").slice(0, 300), "hẹn giờ").run();
        lamMoiThongBao();
        n++;
      }
    }
  } catch { /* bảng chưa có: bỏ qua */ }
  return n;
}

// Dùng ở route quản trị.
export const henLuc = (ms) => utc(ms);
export const laUtc = (s) => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(String(s || ""));
