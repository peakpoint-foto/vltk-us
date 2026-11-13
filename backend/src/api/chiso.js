// Endpoint /api/chiso — máy chủ trả chỉ số nhân vật do CHÍNH MÁY CHỦ tính (bước 1 của việc
// giành quyền tính sát thương). Client dùng để hiển thị/đối chiếu; bước 2 sẽ dùng số này để tính đòn.
import { SO_O, json, loi } from "../util.js";
import { tinhChiso } from "../chiso.js";

export async function chiso(c) {
  const { env, url, nd } = c;
  const slot = Number(url.searchParams.get("o") || 0) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(404, "Chưa có nhân vật ở ô này");
  let hero;
  try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  return json({ o: slot, chiso: tinhChiso(hero) });
}
