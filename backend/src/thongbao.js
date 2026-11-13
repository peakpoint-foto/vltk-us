// Thông báo toàn server: quản trị ghi vào bảng thong_bao, /api/nhip đưa vào kênh chat của từng phòng DO dưới dạng tin hệ thống (qt = 1).
let boNho = { t: 0, ds: [] };
export function lamMoiThongBao() { boNho = { t: 0, ds: [] }; }

// Các thông báo trong 60 giây gần nhất (đệm 4 giây trong isolate để không đọc D1 mỗi nhịp).
export async function thongBaoGanDay(env) {
  const now = Date.now();
  if (now - boNho.t < 4000) return boNho.ds;
  boNho.t = now;
  try {
    const { phatThongBaoHen } = await import("./hengio.js");   // F8: hẹn giờ (import muộn tránh vòng lặp)
    await phatThongBaoHen(env);
    const st = await env.DB.prepare("SELECT rowid AS id, chu FROM thong_bao WHERE luc >= datetime('now', '-60 seconds') ORDER BY rowid").all();
    boNho.ds = (st.results || []).map((r) => ({ id: Number(r.id), chu: String(r.chu || "") }));
  } catch { boNho.ds = []; }
  return boNho.ds;
}
