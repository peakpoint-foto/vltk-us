// Tìm người chơi theo TÊN TÀI KHOẢN hoặc TÊN NHÂN VẬT (F13–F15 dùng chung).
// Trả { uid, ten (tài khoản), tenNv (tên nhân vật nếu có) } hoặc null.
export async function timNguoi(env, tenRaw) {
  const ten = String(tenRaw == null ? "" : tenRaw).trim().slice(0, 40);
  if (!ten) return null;
  const u = await env.DB.prepare("SELECT id, ten FROM users WHERE ten = ?").bind(ten).first();
  if (u) return { uid: Number(u.id) | 0, ten: u.ten, tenNv: null };
  const r = await env.DB.prepare(
    "SELECT user_id, data FROM characters WHERE json_extract(data, '$.name') = ? LIMIT 1"
  ).bind(ten).first().catch(() => null);
  if (!r) return null;
  let tenNv = ten;
  try { tenNv = String(JSON.parse(r.data).name || ten); } catch { /* giữ tên đã gõ */ }
  const acc = await env.DB.prepare("SELECT ten FROM users WHERE id = ?").bind(r.user_id).first();
  return { uid: Number(r.user_id) | 0, ten: acc ? acc.ten : tenNv, tenNv };
}

// Nhân vật đang chơi gần đây (online ≤ 3 phút) — dùng cho danh sách bạn bè.
export const DANG_CHOI_SQL = "o.luc > datetime('now','-3 minutes')";
