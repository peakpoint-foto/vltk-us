// /api/bang — cụm 3 (12/11/2026): Bang hội người chơi, theo luật sim_guilds.lua của máy chủ PC (script/missions/sevencity):
//   * Một máy chủ chỉ có MỘT bang hội người chơi (bản PC: "Một server chỉ có một bang hội người chơi"); tạo bang miễn phí, người lập đầu tiên làm bang chủ;
//   * người chưa có bang tự gia nhập bang đó; bang chủ đặt 5 chức danh (1-16 ký tự, không dùng / < > hay ký tự điều khiển), chọn phe Chánh/Trung/Tà
//     (hai bang Sims Bé Thích / Thiếu nhận hai phe còn lại, ngẫu nhiên), giải tán bang. Chức danh 1 mặc định "Đệ Tử" khi lập bang.
//   * thêm (web, "bang hội cơ bản"): rời bang, bang chủ mời ra khỏi bang / đổi chức vụ (Thành viên, Tinh anh, Trưởng lão ≤3, Phó bang chủ ≤1) / nhường bang chủ.
//   Không làm: "Thêm 200 Sims vào bang" (web không có quần thể Sims), kho/quỹ bang (PC dùng hệ TONG gốc của engine).
// Dữ liệu ở D1 (bang_hoi, bang_vien) — không nằm trong hero nên client không sửa được.
import { SO_O, json, loi } from "../util.js";
import { damBaoBang } from "../schema.js";

export const CHUC = ["Thành viên", "Tinh anh", "Trưởng lão", "Phó bang chủ", "Bang chủ"];
export const PHE = { 1: "Chánh", 2: "Tà", 3: "Trung" };
export const BOT = ["Bé Thích", "Thiếu"];
export const GIOI_HAN = { truongLao: 3, pho: 1 };
export const SIMS_TEXT = "Bé Thích: 200 Sims; Làm Trùm là bang chủ và mạnh nhất.\nThiếu: 200 Sims; Gia là bang chủ.";

export function tenChucDanhHopLe(v) {
  const s = String(v == null ? "" : v);
  return s.length >= 1 && s.length <= 16 && !/[\/<>\u0000-\u001f]/.test(s);
}
export function tenBangHopLe(v) {
  const s = String(v == null ? "" : v).trim();
  return s.length >= 2 && s.length <= 16 && !/[\/<>\u0000-\u001f]/.test(s) ? s : "";
}
// bot nhận hai phe còn lại, ngẫu nhiên thứ tự (PC SG_SetPlayerCamp)
export function chiaPhe(phe, rnd = Math.random) {
  const con = [1, 2, 3].filter((x) => x !== phe);
  if (rnd() < 0.5) con.reverse();
  return con;
}

export async function bang(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  await damBaoBang(env);
  const viec = String(body.viec || "ds");
  const ten = String(hero.name || "").slice(0, 40), lvl = Number(hero.lvl) | 0;
  const D = env.DB;

  const lay = async () => await D.prepare("SELECT * FROM bang_hoi ORDER BY id LIMIT 1").first();
  const toi = async () => await D.prepare("SELECT * FROM bang_vien WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  const chucDanh = (b) => { try { const a = JSON.parse(b.chuc_danh); if (Array.isArray(a) && a.length === 5) return a; } catch { /* mặc định */ } return CHUC.slice(); };

  const tom = async () => {
    const b = await lay(), me = b ? await toi() : null;
    if (!b) return { bang: null, sims: SIMS_TEXT };
    const vs = (await D.prepare("SELECT user_id, slot, ten, lvl, chuc FROM bang_vien WHERE bang_id = ? ORDER BY chuc DESC, lvl DESC, ten").bind(b.id).all()).results || [];
    let bots = []; try { bots = JSON.parse(b.bots || "[]"); } catch { /* chưa chọn phe */ }
    return {
      bang: {
        id: b.id, ten: b.ten, chu: b.chu_ten, chucDanh: chucDanh(b), phe: b.phe | 0, bots, soVien: vs.length,
        vien: vs.map((v) => ({ ten: v.ten, lvl: v.lvl | 0, chuc: v.chuc | 0, toi: v.user_id === nd.id && v.slot === slot })),
        toiLa: me ? (me.chuc | 0) : -1,
      },
      sims: SIMS_TEXT,
    };
  };
  const tra = async (msg, extra = {}) => json({ ok: true, msg, ...(await tom()), ...extra });

  if (viec === "ds") {
    const me = await toi();
    if (me && (me.ten !== ten || me.lvl !== lvl)) await D.prepare("UPDATE bang_vien SET ten = ?, lvl = ? WHERE user_id = ? AND slot = ?").bind(ten, lvl, nd.id, slot).run();
    return json(await tom());
  }

  if (viec === "tao") {
    if (await lay()) return loi(409, "Một máy chủ chỉ có một bang hội người chơi. Hãy chọn Gia nhập bang người chơi.", "da-co-bang");
    if (await toi()) return loi(409, "Nhân vật đã có bang hội; không thể tạo bang mới.", "da-vao-bang");
    const tb = tenBangHopLe(body.ten);
    if (!tb) return loi(400, "Tên bang 2-16 ký tự, không dùng dấu / < > hay ký tự điều khiển");
    const cd = CHUC.slice(); cd[0] = "Đệ Tử";
    try {
      const r = await D.prepare("INSERT INTO bang_hoi (ten, chu_uid, chu_slot, chu_ten, chuc_danh, phe, bots, luc) VALUES (?,?,?,?,?,0,'[]',datetime('now'))")
        .bind(tb, nd.id, slot, ten, JSON.stringify(cd)).run();
      const id = r.meta && r.meta.last_row_id;
      await D.prepare("INSERT INTO bang_vien (user_id, slot, bang_id, ten, lvl, chuc, luc) VALUES (?,?,?,?,?,4,datetime('now'))").bind(nd.id, slot, id, ten, lvl).run();
    } catch (e) { return loi(409, "Không tạo được bang (có thể vừa có người lập trước)", "tao-loi"); }
    // bảo đảm đúng 1 bang (hai người lập cùng lúc): giữ bang có id nhỏ nhất
    const ds = (await D.prepare("SELECT id, chu_uid, chu_slot FROM bang_hoi ORDER BY id").all()).results || [];
    if (ds.length > 1) {
      const giu = ds[0];
      for (const x of ds.slice(1)) {
        await D.prepare("DELETE FROM bang_vien WHERE bang_id = ?").bind(x.id).run();
        await D.prepare("DELETE FROM bang_hoi WHERE id = ?").bind(x.id).run();
      }
      if (!(giu.chu_uid === nd.id && giu.chu_slot === slot)) return loi(409, "Đã có người lập bang trước ngươi. Hãy gia nhập bang đó.", "da-co-bang");
    }
    return tra(`Đã thành lập bang hội ${tb}. Ngươi là bang chủ; hãy đặt 5 chức danh và chọn phe.`);
  }

  const b = await lay();
  if (!b) return loi(409, "Chưa có bang hội người chơi", "chua-co-bang");
  const me = await toi();

  if (viec === "vao") {
    if (me) return loi(409, me.bang_id === b.id ? `Nhân vật đã thuộc bang ${b.ten}.` : "Nhân vật đã thuộc bang khác", "da-vao-bang");
    await D.prepare("INSERT INTO bang_vien (user_id, slot, bang_id, ten, lvl, chuc, luc) VALUES (?,?,?,?,?,0,datetime('now'))").bind(nd.id, slot, b.id, ten, lvl).run();
    return tra(`Đã gia nhập bang ${b.ten}.`);
  }
  if (!me || me.bang_id !== b.id) return loi(409, "Hãy gia nhập bang người chơi trước", "chua-vao-bang");
  const chu = (me.chuc | 0) === 4;

  if (viec === "roi") {
    if (chu) return loi(409, "Bang chủ không rời bang được: hãy nhường chức bang chủ hoặc giải tán bang.", "la-bang-chu");
    await D.prepare("DELETE FROM bang_vien WHERE user_id = ? AND slot = ?").bind(nd.id, slot).run();
    return json({ ok: true, msg: `Đã rời bang ${b.ten}.`, ...(await tom()) });
  }

  const dich = async () => {   // thành viên bị chỉ định theo tên nhân vật trong bang
    const t = String(body.ten || "");
    return t ? await D.prepare("SELECT * FROM bang_vien WHERE bang_id = ? AND ten = ?").bind(b.id, t).first() : null;
  };

  if (viec === "duoi") {
    const x = await dich();
    if (!x) return loi(404, "Không có thành viên này", "khong-thay");
    if ((me.chuc | 0) < 3) return loi(403, "Chỉ bang chủ và phó bang chủ mới mời người ra khỏi bang", "khong-du-quyen");
    if ((x.chuc | 0) >= (me.chuc | 0)) return loi(403, "Không thể mời người có chức vụ ngang hoặc cao hơn mình", "khong-du-quyen");
    await D.prepare("DELETE FROM bang_vien WHERE user_id = ? AND slot = ?").bind(x.user_id, x.slot).run();
    return tra(`Đã mời ${x.ten} ra khỏi bang.`);
  }
  if (viec === "chuc") {
    if (!chu) return loi(403, "Chỉ bang chủ mới đổi chức vụ", "khong-du-quyen");
    const x = await dich(), nc = Number(body.chuc);
    if (!x) return loi(404, "Không có thành viên này", "khong-thay");
    if (!Number.isInteger(nc) || nc < 0 || nc > 3) return loi(400, "Chức vụ 0..3");
    if ((x.chuc | 0) === 4) return loi(409, "Không đổi chức vụ của bang chủ; hãy dùng nhường bang chủ", "la-bang-chu");
    const dem = async (c2) => Number((await D.prepare("SELECT COUNT(*) AS n FROM bang_vien WHERE bang_id = ? AND chuc = ?").bind(b.id, c2).first()).n) || 0;
    if (nc === 3 && (x.chuc | 0) !== 3 && (await dem(3)) >= GIOI_HAN.pho) return loi(409, `Chỉ được ${GIOI_HAN.pho} phó bang chủ`, "day");
    if (nc === 2 && (x.chuc | 0) !== 2 && (await dem(2)) >= GIOI_HAN.truongLao) return loi(409, `Chỉ được ${GIOI_HAN.truongLao} trưởng lão`, "day");
    await D.prepare("UPDATE bang_vien SET chuc = ? WHERE user_id = ? AND slot = ?").bind(nc, x.user_id, x.slot).run();
    return tra(`${x.ten} giờ là ${chucDanh(b)[nc]}.`);
  }
  if (viec === "nhuong") {
    if (!chu) return loi(403, "Chỉ bang chủ mới nhường chức", "khong-du-quyen");
    const x = await dich();
    if (!x) return loi(404, "Không có thành viên này", "khong-thay");
    if (x.user_id === nd.id && x.slot === slot) return loi(409, "Đã là bang chủ", "chinh-minh");
    await D.prepare("UPDATE bang_vien SET chuc = 4 WHERE user_id = ? AND slot = ?").bind(x.user_id, x.slot).run();
    await D.prepare("UPDATE bang_vien SET chuc = 3 WHERE user_id = ? AND slot = ?").bind(nd.id, slot).run();
    await D.prepare("UPDATE bang_hoi SET chu_uid = ?, chu_slot = ?, chu_ten = ? WHERE id = ?").bind(x.user_id, x.slot, x.ten, b.id).run();
    return tra(`Đã nhường chức bang chủ cho ${x.ten}.`);
  }
  if (viec === "chuc-danh") {
    if (!chu) return loi(403, "Chỉ bang chủ mới đặt chức danh.", "khong-du-quyen");
    const ds = Array.isArray(body.ds) ? body.ds.map((s) => String(s == null ? "" : s)) : [];
    if (ds.length !== 5 || !ds.every(tenChucDanhHopLe)) return loi(400, "Cần đủ 5 chức danh, mỗi cái 1-16 ký tự, không dùng dấu / < > hay ký tự điều khiển.");
    await D.prepare("UPDATE bang_hoi SET chuc_danh = ? WHERE id = ?").bind(JSON.stringify(ds), b.id).run();
    return tra(`Đã lưu đủ 5 chức danh cho bang ${b.ten}.`);
  }
  if (viec === "phe") {
    if (!chu) return loi(403, "Chỉ bang chủ bang người chơi được chọn phe.", "khong-du-quyen");
    const p = Number(body.phe);
    if (![1, 2, 3].includes(p)) return loi(400, "Phe 1 (Chánh), 2 (Tà), 3 (Trung)");
    const bots = chiaPhe(p);
    await D.prepare("UPDATE bang_hoi SET phe = ?, bots = ? WHERE id = ?").bind(p, JSON.stringify(bots), b.id).run();
    return tra(`Bang mình: ${PHE[p]}; ${BOT[0]}: ${PHE[bots[0]]}; ${BOT[1]}: ${PHE[bots[1]]}.`);
  }
  if (viec === "giai-tan") {
    if (!chu) return loi(403, "Chỉ bang chủ mới được giải tán bang.", "khong-du-quyen");
    if (body.xacNhan !== true) return loi(400, "Cần xác nhận giải tán", "can-xac-nhan");
    await D.prepare("DELETE FROM bang_vien WHERE bang_id = ?").bind(b.id).run();
    await D.prepare("DELETE FROM bang_hoi WHERE id = ?").bind(b.id).run();
    await D.prepare("DELETE FROM cong_thanh_tt WHERE id = 1").run();   // trận báo danh (nếu có) của bang cũ
    return json({ ok: true, msg: "Đã giải tán bang. Thành do bang giữ (nếu có) trả về hai bang Sims; có thể lập bang mới tại Công Thành Quan.", bang: null, sims: SIMS_TEXT });
  }
  return loi(400, "việc chưa hỗ trợ: " + viec);
}
