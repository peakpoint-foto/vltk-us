// Trùm thế giới do MÁY CHỦ điều khiển (11/11/2026) — trước đây bản web không có: server không gửi
// `btg`, không tạo `btgThuong`, WS `bst` không có handler nên client chờ mãi (trùm không sinh, không thưởng).
//
// Số liệu (web chọn, GH.btg): máu = máu quái mẫu cấp 95 × 50, hồi 2 giờ, thưởng 3% nhu cầu cấp theo
// % sát thương. Vị trí/tên/mẫu lấy từ assets/data/boss-tg.json (3 điểm ở bãi 225).
// Sát thương: client báo `bst {u, d}`; máy chủ cắt theo chỉ số đã lưu (satThuongPvp, đòn thường crit)
// × GH.pvp.lechBoDon rồi mới trừ máu — client chỉ báo ý định.
import BOSS from "../boss-tg.json";
import MOB from "../mob-hp.json";
import EXP_TABLE from "../exp-table.json";
import { GH, canhBao } from "../gioihan.js";
import { satThuongPvp, satThuongSauHapThu } from "../pvp.js";

const need = (lvl) => Number(EXP_TABLE[Math.min(Math.max(1, lvl) - 1, EXP_TABLE.length - 1)]) || 1e9;
const BAI = Number((BOSS.cho || [])[0]?.bai) || 225;

export const BOSS_TG = {
  bai: BAI,

  // soNguoi = số người đang ở bãi (ph.socks.size) — G3: máu trùm nhân theo số người, có sàn 1 và trần GH.btg.tran
  mau(tpl, he, lv, soNguoi = 1) {
    const m = (MOB.mobs || {})[String(tpl)];
    const poolIx = m ? (m.life[Math.min(Math.max(0, Number(he) || 0), m.life.length - 1)] ?? m.life[0]) : null;
    const pool = poolIx != null ? (MOB.pool || {})[String(poolIx)] : null;
    const goc = pool ? Number(pool[Math.min(Math.max(1, lv), pool.length) - 1]) || 0 : 0;
    const n = Math.max(1, Number(soNguoi) || 1);
    const heSo = Math.min(GH.btg.tran, 1 + (n - 1) * GH.btg.moiNguoi);
    return Math.max(1000, Math.round((goc || 5000) * GH.btg.mauNhan * heSo));
  },

  sinh(ph) {
    const ds = BOSS.ds || [], cho = BOSS.cho || [];
    if (!ds.length || !cho.length) return null;
    const t = ds[Math.floor(Math.random() * ds.length)], c = cho[Math.floor(Math.random() * cho.length)];
    const lv = Number(BOSS.lv) || 95;
    const mauMax = this.mau(t.tpl, t.he, lv, ph && ph.socks ? ph.socks.size : 1);
    ph.btgSeq = (ph.btgSeq | 0) + 1;
    ph.btg = { u: ph.btgSeq, tpl: t.tpl, ten: t.ten, he: Number(t.he) || 0, lv,
      x: Number(c.x) || 0, y: Number(c.y) || 0, bai: Number(c.bai) || BAI,
      mau: mauMax, mauMax, sorb: t.sorb ?? 0, sorbPct: t.sorbPct ?? 0, v: 0, ket: 0, dmg: new Map(), tenByUid: new Map(), sinhLuc: Date.now() };
    return ph.btg;
  },

  // khối `b` cho 1 người: `nhan`/`cua` = phần máy chủ đã nhận của chính người đó
  khoaNguoi(uid, o) { return Number.isInteger(uid) ? `${uid}:${Number(o) | 0}` : null; },
  bao(ph, ten, uid, o) {
    const b = ph.btg;
    if (!b) return null;
    const key = this.khoaNguoi(uid, o) ?? ten;
    const cua = b.dmg.get(key) || 0;
    return { u: b.u, v: ++b.v, tpl: b.tpl, ten: b.ten, he: b.he, lv: b.lv, x: b.x, y: b.y, bai: b.bai,
      mau: Math.max(0, b.mau), mauMax: b.mauMax, nhan: cua, cua, ket: b.ket || 0, muc: null };
  },

  dam(ph, sock, m) {
    const b = ph.btg;
    if (!b || b.ket) return;
    if (Number(m.u) !== b.u) return;
    const khai = Math.max(0, Math.min(5_000_000, Number(m.d) || 0));
    if (!(khai > 0)) return;
    const toiDa = Math.max(1, satThuongPvp(sock, "", 1, { boss: true })) * GH.btg.tranBoi;
    const nhan = satThuongSauHapThu(Math.min(khai, toiDa), b);
    if (khai > toiDa) canhBao(ph.env, sock.ten, "btg-dmg", `khai ${Math.round(khai)} > ${Math.round(toiDa)}`);
    b.mau = Math.max(0, b.mau - nhan);
    // Khóa sát thương theo uid tài khoản (ổn định); ten chỉ để hiển thị
    const khoa = Number.isInteger(sock.uid) ? `${sock.uid}:${Number(sock.o) | 0}` : sock.ten;
    b.dmg.set(khoa, (b.dmg.get(khoa) || 0) + nhan);
    if (sock.ten) { b.tenByUid = b.tenByUid || new Map(); b.tenByUid.set(khoa, sock.ten); }
    if (b.mau <= 0) this.chet(ph);
  },

  chet(ph) {
    const b = ph.btg;
    if (!b || b.ket === "chet") return;
    b.ket = "chet";
    b.het = Date.now() + GH.btg.hoiPhut * 60000;
    const tong = [...b.dmg.values()].reduce((a, v) => a + v, 0) || 1;
    const ds = [...b.dmg.entries()].sort((x, y) => y[1] - x[1]).map(([khoa, d], i) => ({
      key: khoa, ten: (b.tenByUid && b.tenByUid.get(khoa)) || String(khoa), tenNv: (b.tenByUid && b.tenByUid.get(khoa)) || String(khoa),
      hang: i + 1, pct: Math.round((d / tong) * 1000) / 10, kn: 0, len: 0, mon: [],
    }));
    ph.btgCho = ph.btgCho || new Map();
    for (const r of ds) ph.btgCho.set(r.key, { ds, pct: r.pct, hang: r.hang });
    return ds;
  },

  // gọi mỗi nhịp của người chơi trong bãi trùm: sinh/ hồi sinh + trả {btg, btgThuong}
  tick(ph, ten, zone, lvl, uid, o) {
    if ((Number(zone) | 0) !== BAI) return null;
    const b = ph.btg, now = Date.now();
    if (!b || (b.ket === "chet" && now >= (b.het || 0)) || (!b.ket && now - (b.sinhLuc || now) > GH.btg.gioToiDa * 3600e3)) this.sinh(ph);
    const out = { btg: this.bao(ph, ten, uid, o) };
    const khoa = this.khoaNguoi(uid, o) ?? ten;
    const cho = ph.btgCho && ph.btgCho.get(khoa);
    if (cho) {
      // thưởng theo cấp người chơi: 3% nhu cầu cấp × % sát thương (hạng 1 nhận trọn 3%)
      const co = Math.round(need(lvl) * GH.btg.expPct * (cho.hang === 1 ? 1 : Math.min(1, cho.pct / 100)));
      // Không gửi khóa nội bộ (uid:slot) ra client
      out.btgThuong = cho.ds.map(({ key, ...r }) => (key === khoa ? { ...r, kn: co } : r));
      ph.btgCho.delete(khoa);
    }
    return out;
  },
};
