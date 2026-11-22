// /api/lich-hd — Lịch hoạt động (net.js lichHd): đọc bảng lich_hd do quản trị đặt (mặc định 4 hoạt động).
// Trả {ds:[{id, ten, gio, toi, dang}], homNay, ngay, luc}; giờ tính theo giờ VN (UTC+7).
// Logic đọc/tính nằm ở backend/src/lich.js (dùng chung với F11 nhắc hoạt động).
import { json, loi } from "../util.js";
import { dsLich } from "../lich.js";

export async function lichHd(c) {
  const { env, nd } = c;
  const body = c.request ? await c.request.json().catch(() => ({})) : {};
  const slot = Number(body.o ?? 0);
  const r = await dsLich(env);
  if (r.source === 'unavailable') return loi(503, "Lịch hoạt động chưa sẵn sàng");
  const homNay = nd ? await usage(env, nd.id, slot, r.ngay) : unknownUsage();
  return json({ ds: r.ds, homNay, source: r.source, ngay: r.ngay, luc: r.luc, t: r.t, tcv: r.tcv });
}

// Quota is only reported when the server can prove its source. Anything else is
// explicitly unknown, never a fabricated 0/limit pair.
const unknownUsage = () => ({
  va: { known: false, used: null, toiDa: null, nguon: 'chua-ro' },
  sn: { known: false, used: null, toiDa: null, nguon: 'chua-ro' },
});

async function usage(env, uid, slot, ngay) {
  const result = unknownUsage();
  const db = env.DB.raw ?? env.DB;
  if (env.REALM_ID) {
    // Realm VA quota is account-wide per realm/day (admission table), never the slot history.
    try {
      const row = await db.prepare("SELECT used FROM pve_daily WHERE realm_id=? AND user_id=? AND activity='va' AND day=?").bind(env.REALM_ID, uid, ngay).first();
      result.va = { known: true, used: Number(row?.used) || 0, toiDa: 4, nguon: 'realm-account', accountWide: true };
    } catch { result.va = { known: false, used: null, toiDa: null, nguon: 'thieu-bang' }; }
  } else if (Number.isInteger(slot) && slot >= 0 && slot <= 2) {
    // Legacy history is per slot, so it must not be presented as an account-wide quota.
    try {
      const row = await db.prepare('SELECT COUNT(*) AS n FROM vuot_ai WHERE user_id=? AND slot=? AND ngay=?').bind(uid, slot, ngay).first();
      result.va = { known: true, used: Number(row?.n) || 0, toiDa: 4, nguon: 'slot-history', accountWide: false };
    } catch { result.va = { known: false, used: null, toiDa: null, nguon: 'thieu-bang' }; }
  }
  return result;
}
