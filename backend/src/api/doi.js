// Endpoint /api/doi  (tách từ index.js)
import { json, loi } from "../util.js";

export async function doiNhom(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Tổ đội (net.js doi(o,b): viec = lap | moi | nhan | tuChoi | roi | duoi | giao | giai)
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "");
    const ten = String(body.ten || "");
    const thanhVien = async (doiId) => {
      const st = await env.DB.prepare("SELECT ten FROM doi_thanh_vien WHERE doi_id = ? ORDER BY vao_luc").bind(doiId).all();
      return (st.results || []).map((r) => r.ten);
    };
    const cuaToi = async () => {
      const m = await env.DB.prepare("SELECT doi_id FROM doi_thanh_vien WHERE user_id = ?").bind(nd.id).first();
      if (!m) return null;
      const d = await env.DB.prepare("SELECT id, chu, ten FROM doi WHERE id = ?").bind(m.doi_id).first();
      if (!d) return null;
      return { id: d.id, chu: d.chu, ten: d.ten, ds: await thanhVien(d.id) };
    };
    const traVe = async (msg) => json({ doi: await cuaToi(), msg, ok: true });

    if (viec === "lap") {
      if (await cuaToi()) return loi(409, "Bạn đã ở trong đội");
      const r = await env.DB.prepare("INSERT INTO doi (chu, ten) VALUES (?, ?)").bind(nd.id, nd.ten).run();
      const id = r.meta && r.meta.last_row_id;
      await env.DB.prepare("INSERT INTO doi_thanh_vien (doi_id, user_id, ten) VALUES (?,?,?)").bind(id, nd.id, nd.ten).run();
      return traVe("Đã lập đội");
    }
    if (viec === "moi") {
      const d = await cuaToi();
      if (!d) return loi(409, "Bạn chưa ở trong đội");
      if (d.chu !== nd.id) return loi(409, "Chỉ đội trưởng mới mời được");
      const u = await env.DB.prepare("SELECT id FROM users WHERE ten = ?").bind(ten).first();
      if (!u) return loi(409, "Không thấy người chơi " + ten);
      await env.DB.prepare("INSERT OR REPLACE INTO doi_moi (doi_id, user_id, tu_user) VALUES (?,?,?)")
        .bind(d.id, u.id, nd.id).run();
      return traVe("Đã mời " + ten);
    }
    if (viec === "nhan" || viec === "tuChoi") {
      const moi = await env.DB.prepare("SELECT doi_id FROM doi_moi WHERE user_id = ? ORDER BY luc DESC LIMIT 1")
        .bind(nd.id).first();
      if (!moi) return loi(409, "Không có lời mời");
      await env.DB.prepare("DELETE FROM doi_moi WHERE user_id = ?").bind(nd.id).run();
      if (viec === "tuChoi") return traVe("Đã từ chối lời mời");
      if (await cuaToi()) return loi(409, "Bạn đã ở trong đội khác");
      await env.DB.prepare("INSERT INTO doi_thanh_vien (doi_id, user_id, ten) VALUES (?,?,?)")
        .bind(moi.doi_id, nd.id, nd.ten).run();
      return traVe("Đã vào đội");
    }
    if (viec === "roi" || viec === "giai") {
      const d = await cuaToi();
      if (!d) return loi(409, "Bạn chưa ở trong đội");
      if (viec === "giai") {
        if (d.chu !== nd.id) return loi(409, "Chỉ đội trưởng mới giải tán");
        await env.DB.prepare("DELETE FROM doi_thanh_vien WHERE doi_id = ?").bind(d.id).run();
        await env.DB.prepare("DELETE FROM doi_moi WHERE doi_id = ?").bind(d.id).run();
        await env.DB.prepare("DELETE FROM doi WHERE id = ?").bind(d.id).run();
        return json({ doi: null, msg: "Đã giải tán đội", ok: true });
      }
      await env.DB.prepare("DELETE FROM doi_thanh_vien WHERE doi_id = ? AND user_id = ?").bind(d.id, nd.id).run();
      const con = await thanhVien(d.id);
      if (!con.length) {
        await env.DB.prepare("DELETE FROM doi WHERE id = ?").bind(d.id).run();
      } else if (d.chu === nd.id) {
        const moi = await env.DB.prepare("SELECT user_id FROM doi_thanh_vien WHERE doi_id = ? ORDER BY vao_luc LIMIT 1").bind(d.id).first();
        if (moi) await env.DB.prepare("UPDATE doi SET chu = ? WHERE id = ?").bind(moi.user_id, d.id).run();
      }
      return traVe("Đã rời đội");
    }
    if (viec === "duoi" || viec === "giao") {
      const d = await cuaToi();
      if (!d) return loi(409, "Bạn chưa ở trong đội");
      if (d.chu !== nd.id) return loi(409, "Chỉ đội trưởng mới làm được");
      const u = await env.DB.prepare("SELECT id FROM users WHERE ten = ?").bind(ten).first();
      if (!u) return loi(409, "Không thấy người chơi " + ten);
      if (viec === "duoi") {
        await env.DB.prepare("DELETE FROM doi_thanh_vien WHERE doi_id = ? AND user_id = ?").bind(d.id, u.id).run();
        return traVe("Đã đuổi " + ten);
      }
      await env.DB.prepare("UPDATE doi SET chu = ? WHERE id = ?").bind(u.id, d.id).run();
      return traVe("Đã giao đội trưởng cho " + ten);
    }
    return loi(400, "viec chưa hỗ trợ: " + viec);
}
