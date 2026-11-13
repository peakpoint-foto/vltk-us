// /api/cong-thanh — cụm 3 (12/11/2026): Công Thành Quan / Tiếp Dẫn Công Thành Chiến (tpl 950), theo sim_cities.lua của máy chủ PC.
//   * 7 thành: Phượng Tường, Thành Đô, Đại Lý, Biện Kinh, Tương Dương, Dương Châu, Lâm An. Chủ thành mặc định = bang Sims theo thứ tự lẻ/chẵn:
//     thành thứ i thuộc Bé Thích nếu i lẻ, Thiếu nếu i chẵn (SC_New: mod(i-1,2)+1). Thành do bang người chơi giữ được cộng 7 ngày sau mỗi trận thắng.
//   * Báo danh: chỉ thành viên bang người chơi; chọn đúng MỘT thành, một lần một trận (pending). Thành của Sims -> bang mình là phe công.
//     Báo danh tự hết hạn sau ready + 1800s + 60s như SC_Expire của PC.
//   * KHÔNG làm: chiến trường (bản đồ 379), trận đánh, trao thành, thưởng Công Thành Lễ Bao — bản web chưa có chiến trường. Báo danh chỉ là bản ghi;
//     "Vào chiến trường" và "Nhận thưởng" báo rõ là chưa mở. Nên chủ thành luôn là hai bang Sims.
import { SO_O, json, loi } from "../util.js";
import { damBaoBang } from "../schema.js";
import { BOT } from "./bang.js";

export const THANH = ["Phượng Tường", "Thành Đô", "Đại Lý", "Biện Kinh", "Tương Dương", "Dương Châu", "Lâm An"];
export const CHO_PHUT = 60, TRAN_TOI_DA = 1800, DU = 60;   // giây
export const chuMacDinh = (i) => ((i - 1) % 2) + 1;       // 1 = Bé Thích, 2 = Thiếu
export const hetHan = (s, now) => !!(s && s.pending > 0 && now > s.ready + TRAN_TOI_DA + DU);

export async function congThanh(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  if (!(await env.DB.prepare("SELECT 1 AS x FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first())) return loi(409, "Chưa có nhân vật ở ô này");
  await damBaoBang(env);
  const D = env.DB;
  const now = env.TEST_MODE === "1" && Number.isFinite(body.now) ? Math.floor(body.now) : Math.floor(Date.now() / 1000);   // body.now chỉ nhận ở bộ test
  const viec = String(body.viec || "ds");

  const doc = async () => {
    const r = await D.prepare("SELECT du_lieu FROM cong_thanh_tt WHERE id = 1").first();
    let s = null; try { s = r ? JSON.parse(r.du_lieu) : null; } catch { s = null; }
    if (s && hetHan(s, now)) { await D.prepare("DELETE FROM cong_thanh_tt WHERE id = 1").run(); s = null; }
    return s;
  };
  const bang = await D.prepare("SELECT id, ten FROM bang_hoi ORDER BY id LIMIT 1").first();
  const vien = bang ? await D.prepare("SELECT 1 AS x FROM bang_vien WHERE user_id = ? AND slot = ? AND bang_id = ?").bind(nd.id, slot, bang.id).first() : null;

  const tom = async () => {
    const s = await doc();
    return {
      thanh: THANH.map((ten, k) => ({ i: k + 1, ten, chu: BOT[chuMacDinh(k + 1) - 1], phe: "công" })),
      bang: bang ? bang.ten : "", thanhVien: !!vien,
      tran: s ? { thanh: s.pending, ten: THANH[s.pending - 1], che: s.mode === 1 ? "công" : "thủ", doi: Math.max(0, s.ready - now), dangGiao: false } : null,
      chienTruong: false,
    };
  };

  if (viec === "ds") return json(await tom());

  if (viec === "bao-danh") {
    if (!bang || !vien) return loi(409, "Hãy gia nhập bang người chơi trước.", "chua-vao-bang");
    const i = Number(body.i) | 0;
    if (i < 1 || i > 7) return loi(400, "Thành 1..7");
    if (await doc()) return loi(409, "Một lần chỉ được chọn một thành. Hãy hoàn tất trận hiện tại.", "dang-co-tran");
    const s = { pending: i, mode: 1, challenger: chuMacDinh(i), ready: now + CHO_PHUT };
    await D.prepare("INSERT INTO cong_thanh_tt (id, du_lieu) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET du_lieu = excluded.du_lieu").bind(JSON.stringify(s)).run();
    return json({ ok: true, msg: `Đã báo danh ${THANH[i - 1]}; bang mình là phe công. Chiến trường công thành chưa mở trên bản web, lượt báo danh sẽ tự hết hạn.`, ...(await tom()) });
  }
  if (viec === "vao") return loi(409, "Chiến trường công thành chưa mở trên bản web (bản PC có).", "chua-mo");
  if (viec === "thuong") return loi(409, "Chưa có phần thưởng công thành: bản web chưa có chiến trường.", "chua-mo");
  return loi(400, "việc chưa hỗ trợ: " + viec);
}
