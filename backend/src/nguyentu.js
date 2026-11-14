// Ghi nhân vật có khoá lạc quan (cột characters.ver) — KIỂM PHÁT HÀNH 11/11/2026.
// Vấn đề gốc: mọi handler đọc cả JSON nhân vật → sửa → ghi cả JSON, hai yêu cầu song song làm mất cập nhật hoặc nhân đôi đồ.
// Cách chữa: (1) mỗi lần đọc `SELECT data FROM characters WHERE user_id=? AND slot=?` ghi nhớ ID nhân vật và `ver`;
//            (2) mỗi lần ghi `UPDATE characters SET data=?, sua_luc=… WHERE user_id=? AND slot=?` chỉ thành công nếu ID và ver chưa đổi
//                (nếu đổi → ném XungDot; dispatcher chạy lại handler từ đầu với dữ liệu mới, tối đa SO_LAN_THU lần);
//            (3) trigger `characters_ver` tự tăng ver cho mọi writer khác (admin, DO…), nên không ai ghi "lén".
// Các luồng nhiều bảng (chợ, giao dịch) dùng thêm lenhGhi/chanNT/chayNT để cả lô là MỘT giao dịch D1.
export class XungDot extends Error { constructor() { super("xung-dot-phien-ban"); } }
class NhanVatThayDoi extends XungDot {}
export const SO_LAN_THU = 6;

const RE_DOC = /^SELECT data FROM characters WHERE user_id = \? AND slot = \?$/;
const RE_GHI = /^UPDATE characters SET data = \?, sua_luc = datetime\('now'\) WHERE user_id = \? AND slot = \?$/;

// Bọc env.DB cho MỘT lần chạy handler (mỗi lần thử có bản bọc mới, bộ nhớ ver riêng).
export function envNT(env, characterIntent = new Map()) {
  const raw = env.DB, ver = new Map(), ids = new Map();
  const khoa = (u, s) => (Number(u) | 0) + ":" + (Number(s) | 0);
  const prepare = (sql) => {
    const st = raw.prepare(sql);
    if (RE_DOC.test(sql)) {
      const mk = (s) => ({
        bind: (u, sl) => { const b = raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(u, sl);
          return { first: async () => { const r = await b.first(); if (r) {
              const pin = u + ':' + sl;
              if (!Number.isSafeInteger(r.id) || r.id <= 0 || characterIntent.has(pin) && characterIntent.get(pin) !== r.id) throw new NhanVatThayDoi();
              characterIntent.set(pin, r.id); ids.set(khoa(u, sl), r.id); ver.set(khoa(u, sl), Number(r.ver) || 0);
            } return r; }, all: () => b.all(), run: () => b.run(), _sql: b._sql, _args: b._args }; },
        first: () => s.first(), all: () => s.all(), run: () => s.run(),
      });
      return mk(st);
    }
    if (RE_GHI.test(sql)) {
      return {
        bind: (data, u, sl) => {
          const k = khoa(u, sl);
          const chay = async () => {
            if (!ver.has(k)) return raw.prepare(sql).bind(data, u, sl).run();   // chưa đọc trong yêu cầu này → ghi thường (trigger vẫn tăng ver)
            const v = ver.get(k);
            const r = await raw.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND id = ? AND ver = ?").bind(data, u, sl, ids.get(k), v).run();
            if (!r || !r.meta || r.meta.changes !== 1) throw new XungDot();
            ver.set(k, v + 1);
            return r;
          };
          return { run: chay, first: chay, all: chay };
        },
      };
    }
    return st;
  };
  return { ...env, DB: { prepare, batch: (l) => raw.batch(l), exec: (s) => raw.exec(s), raw, _ver: ver } };
}

// Chạy handler; nếu xung đột phiên bản thì chạy lại (đọc lại dữ liệu mới). `request` được nhân bản mỗi lần thử.
export async function chayCoThu(c, h) {
  // Shared legacy reads and participating handlers pin character/run across retries.
  const characterIntent = new Map();
  const requestMemo = new Map(); // Successful external phases survive CAS retry.
  for (let i = 0; i < SO_LAN_THU; i++) {
    try { return await h({ ...c, characterIntent, requestMemo, env: envNT(c.env, characterIntent), request: i === SO_LAN_THU - 1 ? c.request : c.request.clone() }); }
    catch (e) { if (!(e instanceof XungDot) || e instanceof NhanVatThayDoi) throw e; await new Promise((r) => setTimeout(r, Math.random() * 15 * (i + 1))); }
  }
  throw new XungDot();
}

// ---- Luồng nhiều bảng: ghép lô nguyên tử ----
export function lenhGhi(raw, uid, slot, hero, ver) {
  return raw.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND ver = ?")
    .bind(JSON.stringify(hero), uid, slot, ver);
}
// Câu ngay sau một lệnh cần 'changes() = 1'; nếu không thì lô bị hoàn tác.
export const chanNT = (raw) => raw.prepare("INSERT INTO chan_nt (x) SELECT NULL WHERE changes() = 0");
export async function chayNT(raw, danhSach) {
  try { return await raw.batch(danhSach); }
  catch (e) { if (/chan_nt|NOT NULL constraint/i.test(String(e && e.message))) throw new XungDot(); throw e; }
}

// Nhân vật ô thấp nhất của một tài khoản (nơi nhận tiền/đồ khi giao dịch/chợ), kèm ver để ghi có điều kiện.
export async function docThap(raw, uid) {
  const r = await raw.prepare("SELECT slot, data, ver FROM characters WHERE user_id = ? ORDER BY slot LIMIT 1").bind(uid).first();
  if (!r) return null;
  let hero; try { hero = JSON.parse(r.data); } catch { return null; }
  return { slot: r.slot, hero, ver: Number(r.ver) || 0 };
}
export function themDo(hero, ds) {
  hero.bag = Array.isArray(hero.bag) ? hero.bag : [];
  for (const it of ds) {
    const n = Number(it.n) || 0; if (n <= 0) continue;
    const co = hero.bag.find((b) => b && Number(b.u) === Number(it.u));
    if (co) co.n = (Number(co.n) || 0) + n; else hero.bag.push({ u: it.u, n, k: it.k });
  }
}
// Hai câu liền nhau: ghi nhân vật có điều kiện ver + chặn nếu không ghi được (hoàn tác cả lô).
export const ghiChan = (raw, uid, slot, hero, ver) => [lenhGhi(raw, uid, slot, hero, ver), chanNT(raw)];
