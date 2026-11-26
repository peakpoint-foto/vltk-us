// Mã quà: người chơi nhập ở Lễ quan (POST /api/ma-qua) + phần quản trị (quan-tri/ma-qua) khớp hợp đồng của client (quantri.js).
import { SO_O, json, loi } from "../util.js";
import { damBaoBang } from "../schema.js";
import { canhBao } from "../gioihan.js";
import ITEM_DB from "../item-catalog.json";
import { chanNT, chayNT, ghiChan } from "../nguyentu.js";
import { nhanMon } from "../tui.js";

const KY_TU = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const so = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const ms = (luc) => { const t = Date.parse(String(luc || "").replace(" ", "T") + "Z"); return Number.isFinite(t) ? t : 0; };
const chuanMa = (ma) => String(ma || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32);
const idMon = (k, u) => { const m = String(k == null ? "" : k).match(/(\d+)\s*$/); return m ? Number(m[1]) : (Number(u) || 0); };

// body.mon của client: [{ k, n: số lượng, dong?, he? }] -> danh sách chuẩn để lưu
function chuanMon(ds) {
  const out = [];
  for (const m of (Array.isArray(ds) ? ds : []).slice(0, 20)) {
    const iid = idMon(m && m.k, m && m.u);
    if (!iid || !ITEM_DB[String(iid)]) continue;
    const mon = { k: String(m.k), iid, n: Math.min(999, Math.max(1, Math.floor(Number(m.n) || 1))) };
    if (m.dong !== undefined) mon.dong = Number(m.dong) | 0;
    if (m.he !== undefined) mon.he = Number(m.he);
    out.push(mon);
  }
  return out;
}
function moTa(tien, xu, mon) {
  return [...mon.map((m) => `${m.n} ${ITEM_DB[String(m.iid)] || "vật phẩm " + m.iid}`),
          ...(tien ? [`${so(tien)} vàng`] : []), ...(xu ? [`${so(xu)} Xu`] : [])];
}
function themQua(hero, tien, xu, mon) {
  hero.gold = (Number(hero.gold) || 0) + tien;
  hero.xu = (Number(hero.xu) || 0) + xu;
  for (const m of mon) {
    const { iid, ...item } = m;
    if (!nhanMon(hero, { ...item, k: m.k || "srv:" + iid })) return false;
  }
  return true;
}
function trangThai(m, ct, bay) {
  if (ct && ct.tat) return "tat";
  const het = hetHan(m, ct);
  if (het && bay > het) return "het";
  if (m.toi_da > 0 && m.da_dung >= m.toi_da) return "day";
  return "mo";
}
// hạn: ma_qua_ct.het (ms). Có dòng mở rộng thì dòng đó là nguồn duy nhất: het=0 nghĩa là KHÔNG hết hạn (admin bỏ hạn hoặc tạo không hạn),
// không được tính lại từ ma_qua.ngay. Chỉ mã từ bản cũ chưa có dòng mở rộng mới tính từ ngày tạo + số ngày.
export function hetHan(m, ct) {
  if (ct) return Number(ct.het) || 0;
  const ngay = Number(m.ngay) || 0;
  return ngay > 0 ? ms(m.luc) + ngay * 864e5 : 0;
}
const docMon = (ct) => { try { return JSON.parse((ct && ct.mon) || "[]"); } catch { return []; } };

// chống đoán mã: tối đa 8 lần nhập sai trong 10 phút cho mỗi tài khoản (đếm trong isolate)
const sai = new Map();
function biChan(uid, bay) { const s = sai.get(uid); return !!s && s.n >= 8 && bay - s.t < 600000; }
function ghiSai(uid, bay) { const s = sai.get(uid); sai.set(uid, !s || bay - s.t >= 600000 ? { n: 1, t: bay } : { n: s.n + 1, t: s.t }); }

// ---------------------------------------------------------------- người chơi
export async function maQua(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const ma = chuanMa(body.ma);
  if (!ma) return loi(400, "Nhập mã kích hoạt");
  const bay = Date.now();
  if (biChan(nd.id, bay)) return loi(429, "Nhập sai quá nhiều lần, thử lại sau ít phút");
  await damBaoBang(env);
  const m = await env.DB.prepare("SELECT id, ma, toi_da, da_dung, ngay, tien, xu, luc FROM ma_qua WHERE ma = ? ORDER BY id DESC LIMIT 1").bind(ma).first();
  if (!m) { ghiSai(nd.id, bay); canhBao(env, nd.ten, "ma-qua-sai", ma); return loi(404, "Mã không đúng hoặc đã bị xoá"); }
  const ct = await env.DB.prepare("SELECT mon, loi, het, tat FROM ma_qua_ct WHERE ma = ?").bind(ma).first();
  const tt = trangThai(m, ct, bay);
  if (tt === "tat") return loi(409, "Mã này đã bị tắt");
  if (tt === "het") return loi(409, "Mã đã hết hạn");
  if (tt === "day") return loi(409, "Mã đã hết lượt dùng");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  const hero = JSON.parse(row.data);

  if (await env.DB.prepare("SELECT user_id FROM ma_qua_dung WHERE ma = ? AND user_id = ?").bind(ma, nd.id).first())
    return loi(409, "Tài khoản này đã dùng mã rồi");

  const mon = docMon(ct).map((x) => ({ ...x, iid: idMon(x.k, x.iid), n: Math.max(1, Number(x.n) || 1) })).filter((x) => x.iid);
  const tien = Math.max(0, Number(m.tien) || 0), xu = Math.max(0, Number(m.xu) || 0);
  // A realm mints Xu only through verified economic receipts, never a gift code.
  if(env.REALM_ID&&xu>0)return loi(409,'Xu chỉ được cấp qua giao dịch kinh tế có chứng từ xác minh.','mint-forbidden');
  if (!themQua(hero, tien, xu, mon)) return loi(409, "Hành trang không đủ chỗ nhận quà");
  hero.last = Date.now();
  // Quota, redemption marker and character credit commit together. A stale
  // character version rolls back the claim before the dispatcher retries.
  const raw = env.DB.raw, ver = env.DB._ver.get((nd.id | 0) + ":" + (slot | 0));
  await chayNT(raw, [
    ...ghiChan(raw, nd.id, slot, hero, ver),
    raw.prepare("UPDATE ma_qua SET da_dung = da_dung + 1 WHERE id = ? AND (toi_da <= 0 OR da_dung < toi_da)").bind(m.id), chanNT(raw),
    raw.prepare("INSERT OR IGNORE INTO ma_qua_dung (ma, user_id, slot, ten, nv, luc) VALUES (?,?,?,?,?,datetime('now'))")
      .bind(ma, nd.id, slot, nd.ten, String(hero.name || "")), chanNT(raw),
  ]);
  return json({ ds: moTa(tien, xu, mon), loi: (ct && ct.loi) || "", tui: { gold: hero.gold, xu: hero.xu, bag: hero.bag } });
}

// ---------------------------------------------------------------- quản trị (gọi từ api/quantri.js)
export async function maQuaAdmin(c, body, ghiNk) {
  const { env, nd } = c;
  await damBaoBang(env);
  const v = String(body.viec || "ds"), bay = Date.now();
  const lay = async (ma) => {
    const m = await env.DB.prepare("SELECT id, ma, toi_da, da_dung, ngay, tien, xu, boi, luc FROM ma_qua WHERE ma = ? ORDER BY id DESC LIMIT 1").bind(ma).first();
    if (!m) return [null, null];
    return [m, await env.DB.prepare("SELECT mon, loi, het, tat FROM ma_qua_ct WHERE ma = ?").bind(ma).first()];
  };

  if (v === "ds") {
    const st = await env.DB.prepare("SELECT id, ma, toi_da, da_dung, ngay, tien, xu, boi, luc FROM ma_qua ORDER BY id DESC LIMIT 100").all();
    const ds = [];
    for (const m of st.results || []) {
      const ct = await env.DB.prepare("SELECT mon, loi, het, tat FROM ma_qua_ct WHERE ma = ?").bind(m.ma).first();
      const ai = await env.DB.prepare("SELECT ten, nv, luc FROM ma_qua_dung WHERE ma = ? ORDER BY luc DESC LIMIT 50").bind(m.ma).all();
      ds.push({ ma: m.ma, tt: trangThai(m, ct, bay), daDung: m.da_dung | 0, toiDa: m.toi_da | 0, het: hetHan(m, ct),
                tao: { boi: m.boi || "", luc: ms(m.luc) }, qua: moTa(m.tien | 0, m.xu | 0, docMon(ct).map((x) => ({ iid: idMon(x.k, x.iid), n: x.n }))).join(", "),
                loi: (ct && ct.loi) || "", ai: (ai.results || []).map((r) => ({ luc: ms(r.luc), tk: r.ten, nv: r.nv })) });
    }
    return json({ ds });
  }

  if (v === "lay") {
    const [m, ct] = await lay(chuanMa(body.ma));
    if (!m) return loi(404, "Không thấy mã");
    return json({ ma: m.ma, toiDa: m.toi_da | 0, daDung: m.da_dung | 0, het: hetHan(m, ct), tien: m.tien | 0, xu: m.xu | 0, loi: (ct && ct.loi) || "",
      mon: docMon(ct).map((x) => ({ k: x.k, n: ITEM_DB[String(idMon(x.k, x.iid))] || "vật phẩm", so: x.n, loai: x.dong !== undefined ? "do" : "vp", ic: "",
                                    ...(x.dong !== undefined ? { dong: x.dong, he: x.he == null ? -1 : x.he } : {}) })) });
  }

  if (v === "tao" || v === "sua") {
    const tien = Math.max(0, Math.floor(Number(body.tien) || 0)), xu = Math.max(0, Math.floor(Number(body.xu) || 0));
    const mon = chuanMon(body.mon), loiNhan = String(body.loi || "").slice(0, 100);
    const toiDa = Math.max(0, Math.floor(Number(body.toiDa) || 0));
    if (!tien && !xu && !mon.length) return loi(400, "Chưa chọn quà cho mã");
    let ma = chuanMa(body.ma);
    if (v === "tao") {
      if (!ma) { const r = crypto.getRandomValues(new Uint8Array(10)); ma = [...r].map((x) => KY_TU[x % KY_TU.length]).join(""); }
      if (ma.length < 4) return loi(400, "Mã ≥ 4 ký tự (chữ không dấu, số, - _)");
      const [co] = await lay(ma);
      if (co) return loi(409, "Mã đã tồn tại");
      const ngay = Math.max(0, Math.floor(Number(body.ngay) || 0));
      await env.DB.prepare("INSERT INTO ma_qua (ma, toi_da, ngay, tien, xu, boi, luc) VALUES (?,?,?,?,?,?,datetime('now'))")
        .bind(ma, toiDa, String(ngay), tien, xu, nd.ten).run();
      await env.DB.prepare("INSERT OR REPLACE INTO ma_qua_ct (ma, mon, loi, het, tat) VALUES (?,?,?,?,0)")
        .bind(ma, JSON.stringify(mon), loiNhan, ngay ? bay + ngay * 864e5 : 0).run();
      await ghiNk("ma-qua", `tạo ${ma}: ${moTa(tien, xu, mon).join(", ")} · ${toiDa || "∞"} lượt · ${ngay || "không"} ngày`);
      return json({ ok: true, msg: "Đã tạo mã " + ma, ma });
    }
    const [m, ct] = await lay(ma);
    if (!m) return loi(404, "Không thấy mã");
    let het = hetHan(m, ct);
    if (body.ngay !== "giu") {
      const ngay = Math.max(0, Math.floor(Number(body.ngay) || 0));
      het = ngay ? (het > bay ? het : bay) + ngay * 864e5 : 0;
    }
    await env.DB.prepare("UPDATE ma_qua SET toi_da = ?, tien = ?, xu = ? WHERE id = ?").bind(toiDa, tien, xu, m.id).run();
    await env.DB.prepare("INSERT OR REPLACE INTO ma_qua_ct (ma, mon, loi, het, tat) VALUES (?,?,?,?,?)")
      .bind(ma, JSON.stringify(mon), loiNhan, het, ct ? (ct.tat | 0) : 0).run();
    await ghiNk("ma-qua", `sửa ${ma}: ${moTa(tien, xu, mon).join(", ")} · ${toiDa || "∞"} lượt`);
    return json({ ok: true, msg: "Đã lưu mã " + ma });
  }

  if (v === "tat" || v === "mo") {
    const ma = chuanMa(body.ma), [m, ct] = await lay(ma);
    if (!m) return loi(404, "Không thấy mã");
    await env.DB.prepare("INSERT OR REPLACE INTO ma_qua_ct (ma, mon, loi, het, tat) VALUES (?,?,?,?,?)")
      .bind(ma, (ct && ct.mon) || "[]", (ct && ct.loi) || "", hetHan(m, ct), v === "tat" ? 1 : 0).run();
    await ghiNk("ma-qua", (v === "tat" ? "tắt " : "mở lại ") + ma);
    return json({ ok: true, msg: v === "tat" ? "Đã tắt mã " + ma : "Đã mở lại mã " + ma });
  }

  if (v === "xoa") {
    const ma = chuanMa(body.ma);
    if (ma) {
      await env.DB.prepare("DELETE FROM ma_qua WHERE ma = ?").bind(ma).run();
      await env.DB.prepare("DELETE FROM ma_qua_ct WHERE ma = ?").bind(ma).run();
    } else await env.DB.prepare("DELETE FROM ma_qua WHERE id = ?").bind(Number(body.id) | 0).run();   // cách cũ theo id
    await ghiNk("ma-qua", "xoá " + (ma || "#" + body.id));
    return json({ ok: true, msg: "Đã xoá mã" });
  }
  return loi(400, "viec chưa hỗ trợ: " + v);
}
