// PHONG HỎA LIÊN THÀNH — phòng máy chủ (11/11/2026).
// Dữ liệu quân lấy từ assets/data/phong-hoa.json (client PC gốc) qua tools/chuan-hoa/phong-hoa-quan.mjs:
//   duong (3 đường), sinh (150 điểm sinh/đường), xeToi (mốc xe), mau (mẫu quái), chuSoai, thanBinh.
// Máy chủ giữ: danh sách quân, máu, vị trí, điểm thủ thành, điểm/EXP của người chơi (bảng D1 `ph_diem`).
// Client chỉ vẽ + báo sát thương (`phd`), vị trí (`phh`, do chủ trận gửi) và sát thương NPC (`phn`).
import CFG from "../phong-hoa.json";
import Q from "../phong-hoa-quan.json";
import { GH, canhBao } from "../gioihan.js";
import { satThuongPvp } from "../pvp.js";
import { mauQuai } from "../mobhp.js";
import {phSchema,phUnpack,phEvent,phReadOwner,phOwnerGuard,phOwnerKey} from "../ph-settlement.js";
import {chanNT} from "../nguyentu.js";

const BAI = Number(CFG.bai) || 580;
const VAI_ENEMY = ["th", "dt", "tp", "ct"];
const TPL = {
  th: (Q.mau.tieuHieu || {}).tpl, dt: (Q.mau.doiTruong || {}).tpl, tp: (Q.mau.tienPhong || {}).tpl,
  ct: (Q.mau.chuTuong || {}).tpl, cs: (Q.mau.chuSoai || {}).tpl, xe: (Q.mau.xe || {}).tpl,
  ve: (Q.mau.veBinh || {}).tpl, tq: (Q.mau.tuongQuan || {}).tpl, tb: (Q.mau.thanBinh || {}).tpl,
};
const tplCua = (vai, i = 0) => {
  const a = TPL[vai];
  return Array.isArray(a) ? a[i % a.length] : Number(a) || 0;
};
const homNay = () => new Date().toISOString().slice(0, 10);

export const PHONG_HOA = {
  // ---------------- trạng thái ----------------
  lay(ph) {
    if (!ph.phRoom) ph.phRoom = null;
    return ph.phRoom;
  },

  // G6 (chi phí): vòng 1 giây chỉ nên chạy khi còn trận sống. Trận đã kết thúc và quá `ra`
  // (hoặc quá hạn chờ khi chưa kết thúc) thì DỪNG vòng — trước đây `setInterval` không bao giờ
  // được xoá nên DO thức 1 giây/lần mãi mãi, tính GB-s dù không còn ai trong bãi.
  nenDung(s, now = Date.now()) {
    if (!s) return true;
    if (s.ket) return now >= (Number(s.ra) || 0);
    return now > Number(s.het || 0) + 60000;
  },

  taoPhong(now) {
    const ph = {
      u: Math.floor(now / 1000), bd: now, moneyV: 1, run: crypto.randomUUID(),
      kc: now + GH.ph.baoDanh * 1000,
      het: now + (GH.ph.baoDanh + GH.ph.phut * 60) * 1000,
      pha: "bd", ket: null, ra: 0,
      diem: 0, dich: 0, xe: 0, soai: 0, soaiTong: 0, tq: 0, tqTong: 0, cs: now + GH.ph.giaySoai * 1000,
      seq: 0, uid: 0, ds: new Map(), tin: [], tinN: 0, nguoi: new Map(), ack: 0, chu: "", daSoai: 0,
    };
    // quân địch: mỗi đường một đợt, đi dọc `duong[đường]`, sinh từ `sinh[đường]`
    for (let d = 0; d < Q.duong.length; d++) {
      const duong = Q.duong[d] || [], sinh = Q.sinh[d] || [];
      const so = Math.min(GH.ph.soQuan, sinh.length || GH.ph.soQuan);
      const buoc = Math.max(1, Math.floor((sinh.length || 1) / so));
      for (let i = 0; i < so; i++) {
        const p = sinh[i * buoc] || duong[0] || CFG.vao;
        const vai = i % 8 === 7 ? "ct" : i % 4 === 3 ? "tp" : i % 2 === 1 ? "dt" : "th";
        this.themQuan(ph, { vai, duong: d, at: p, phe: 0, bd: now + Math.round(i * GH.ph.giayLech * 1000) });
        if (i === (Q.xeToi[d] || 12)) this.themQuan(ph, { vai: "xe", duong: d, at: p, phe: 0, bd: now + Math.round(i * GH.ph.giayLech * 1000) });
      }
    }
    // quân giữ thành (phe mình)
    for (const [x, y] of CFG.veBinh || []) this.themQuan(ph, { vai: "ve", at: [x, y], phe: 1 });
    for (const [x, y] of CFG.tuongQuan || []) this.themQuan(ph, { vai: "tq", at: [x, y], phe: 1 });
    for (const [x, y, tpl] of Q.thanBinh || []) this.themQuan(ph, { vai: "tb", at: [x, y], tpl, phe: 1 });
    ph.tqTong = [...ph.ds.values()].filter((m) => m.vai === "tq").length;
    ph.tq = ph.tqTong;
    ph.soaiTong = 0;
    return ph;
  },

  themQuan(ph, o) {
    const u = ++ph.uid;
    const lv = GH.ph.cap;
    const tpl = o.tpl || tplCua(o.vai, u);
    if (!tpl) return null;
    const he = 0;
    const boss = o.vai === "cs" || o.vai === "xe";
    const mauMax = Math.max(1, Math.round(mauQuai(tpl, he, lv) * (GH.ph.heSoMau || 1) * (o.vai === "cs" ? GH.ph.heSoSoai : 1)));
    const duong = Q.duong[o.duong || 0] || [];
    const m = {
      u, tpl, lv, he, hpMax: mauMax, hp: mauMax,
      x: o.at ? o.at[0] : (duong[0] || CFG.vao)[0], y: o.at ? o.at[1] : (duong[0] || CFG.vao)[1],
      loai: o.vai === "cs" || o.vai === "ct" ? 1 : o.vai === "tp" ? 2 : 0,
      vai: o.vai, duong: o.duong || 0, phe: o.phe | 0, cs: 0,
      idx: 0, bd: o.bd || Date.now(), toc: 1,
    };
    ph.ds.set(u, m);
    ph.seq += 1;
    if (m.phe === 0 && o.vai === "cs") { ph.soai += 1; ph.soaiTong += 1; }
    return m;
  },

  tin(ph, text, mau) {
    ph.tin.push([++ph.tinN, text, mau || "#ffd54a"]);
    if (ph.tin.length > 30) ph.tin.splice(0, ph.tin.length - 30);
  },

  // ---------------- lưu bền (DO có thể bị reset) ----------------
  async nap(ph) {
    if (ph.phRoom) return;
    await phSchema(ph.env.DB);
    const row = await ph.env.DB.prepare("SELECT data FROM phong_tt WHERE khoa = 'ph'").first();
    if (row) ph.phRoom = phUnpack(row.data);
    ph.phVisible = structuredClone(ph.phRoom || null);
  },
  async diemNguoi() { throw Error('ph-cumulative-publication-unsupported'); },

  // ---------------- vào phòng ----------------
  async vao(ph, sock) {
    const s = await phEvent(ph, async commands => {
      const owner = await phReadOwner(ph.env.DB, sock);
      if (!owner) return null;
      commands.push(phOwnerGuard(ph.env.DB, owner));
      let room = this.lay(ph);
      const now = Date.now();
      if (!room || (room.ket && now >= (room.ra || 0)) || (!room.ket && now > room.het + 60000)) {
        room = this.taoPhong(now); ph.phRoom = room;
      }
      if (!room.chu) room.chu = owner.ten;
      const key = phOwnerKey(owner);
      if (!room.nguoi.has(key)) room.nguoi.set(key, {ten:owner.ten,diem:0,giet:0});
      return room;
    });
    if (!s || sock.closed) return null;
    sock.phRoom = s; sock.phSv = 0;
    return s;
  },
  async roi(ph, sock) {
    const joined = !!sock.phRoom;
    sock.phRoom = null;
    if (!joined && sock.zone !== BAI) return;
    return phEvent(ph, () => {
      const s = this.lay(ph);
      if (!s || s.chu !== sock.ten) return;
      s.chu = [...(ph.socks || [])].find(x=>x!==sock&&!x.closed&&x.zone===BAI&&x.phRoom?.run===s.run)?.ten || "";
    });
  },

  // ---------------- sát thương ----------------
  // client (chủ trận) báo: { s, d:[[uid, dmg]], st:[[uid, choang, cham]] }
  async dam(ph, sock, m) {
    return phEvent(ph, async commands => {
      const s = this.lay(ph);
      if (!s || s.ket || s.pha !== "danh") return;
      const owner = await phReadOwner(ph.env.DB, sock);
      if (!owner) return;
      const khoa = phOwnerKey(owner), acc = s.nguoi.get(khoa) || {ten:owner.ten,diem:0,giet:0};
      const toiDa = Math.max(1, Math.round(satThuongPvp(sock, "", 1) * (GH.ph.heSoSatThuong || 1)));
      let guarded = false;
      for (const r of Array.isArray(m.d) ? m.d.slice(0, 64) : []) {
        if (!Array.isArray(r)) continue;
        const u = Number(r[0]) | 0, it = s.ds.get(u);
        if (!it || it.phe) continue;
        if (!guarded) { commands.push(phOwnerGuard(ph.env.DB, owner)); guarded = true; }
        const khai = Math.max(0, Number(r[1]) || 0);
        if (khai > toiDa) canhBao(ph.env, owner.ten, "ph-dmg", `khai ${Math.round(khai)} > ${toiDa}`);
        it.hp = Math.max(0, it.hp - toiDa);
        if (it.hp > 0) continue;
        const diem = it.vai === "cs" ? 3 : 1;
        commands.push(ph.env.DB.prepare("INSERT INTO ph_rewards(run,actor,user_id,slot,character_id,token,ngay,diem,giet,exp) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(run,actor) DO NOTHING")
          .bind(s.run,u,owner.uid,owner.o,owner.characterId,owner.token,homNay(),diem,1,diem*GH.ph.expMoiDiem+GH.ph.expMoiGiet), chanNT(ph.env.DB));
        s.ds.delete(u); s.seq += 1;
        if (it.vai === "cs") s.soai = Math.max(0, s.soai - 1);
        s.diem += diem; acc.giet += 1; acc.diem += diem; s.nguoi.set(khoa, acc);
        this.tin(s, `${owner.ten} hạ ${it.vai === "cs" ? "chủ soái" : "quân Tống"} — điểm thủ thành ${s.diem}/${GH.ph.diemMax}`);
        if (s.diem >= GH.ph.diemMax) this.ketThuc(ph, "thang");
      }
      if (guarded) s.ack = Math.max(s.ack, Number(m.s) || 0);
    });
  },
  // NPC damage shares the canonical commit boundary; it grants no player receipt.
  async npc(ph, sock, m) {
    return phEvent(ph, async commands => {
      const s = this.lay(ph);
      if (!s || s.ket || s.pha !== "danh") return;
      const owner = await phReadOwner(ph.env.DB, sock);
      if (!owner || s.chu !== owner.ten) return;
      commands.push(phOwnerGuard(ph.env.DB, owner));
      for (const r of Array.isArray(m.d) ? m.d.slice(0, 64) : []) {
        if (!Array.isArray(r)) continue;
        const it = s.ds.get(Number(r[0]) | 0);
        if (!it || it.phe) continue;
        it.hp = Math.max(0, it.hp - Math.max(0, Math.min(GH.ph.satThuongNpc, Number(r[1]) || 0)));
        if (it.hp <= 0) { s.ds.delete(it.u); s.seq += 1; if (it.vai === "cs") s.soai = Math.max(0, s.soai - 1); }
      }
    });
  },

  ketThuc(ph, ket) {
    const s = this.lay(ph);
    if (!s || s.ket) return;
    s.ket = ket;
    s.pha = "ket";
    s.ra = Date.now() + GH.ph.giayRa * 1000;
    this.tin(s, `Trận kết thúc — ${ket === "thang" ? "thủ thành thành công" : "thủ thành thất bại"}`, ket === "thang" ? "#8bff6a" : "#ff6b5b");
  },

  // ---------------- vòng chạy ----------------
  async tick(ph) {
    return phEvent(ph, () => {
    const s = this.lay(ph);
    if (!s) return;
    const live = [...(ph.socks || [])].filter(x=>!x.closed&&x.zone===BAI&&x.phRoom?.run===s.run);
    if (s.chu && !live.some(x=>x.ten===s.chu)) s.chu = live[0]?.ten || "";
    const now = Date.now();
    if (s.pha === "bd" && now >= s.kc) { s.pha = "danh"; this.tin(s, "Khai chiến — quân Tống bắt đầu tiến công"); }
    if (!s.ket && now >= s.het) this.ketThuc(ph, s.diem >= GH.ph.diemMax ? "thang" : "thua");
    if (!s.ket && s.pha === "danh") {
      // chủ soái ra trận
      if (!s.daSoai && now >= s.cs) {
        s.daSoai = 1;
        for (const [x, y] of Q.chuSoai || []) this.themQuan(s, { vai: "cs", at: [x, y], phe: 0 });
        this.tin(s, "Chủ soái quân Tống xuất trận");
      }
      // quân địch tiến dọc đường; tới cuối đường = lọt cổng
      for (const it of [...s.ds.values()]) {
        if (it.phe || it.vai === "cs") continue;
        const duong = Q.duong[it.duong] || [];
        if (!duong.length) continue;
        if (now < it.bd) continue;
        const idx = Math.min(duong.length - 1, Math.floor((now - it.bd) / (GH.ph.giayMoiDiem * 1000)));
        if (idx > it.idx) { it.idx = idx; it.x = duong[idx][0]; it.y = duong[idx][1]; }
        if (idx >= duong.length - 1) {
          s.ds.delete(it.u); s.seq += 1;
          s.dich += 1;
          if (it.vai === "xe") s.xe = Math.max(0, s.xe - 1);
          this.tin(s, "Quân Tống lọt cổng thành");
          if (s.dich >= GH.ph.dichThua) { this.ketThuc(ph, "thua"); break; }
        }
      }
      s.tq = [...s.ds.values()].filter((m) => m.phe === 1 && m.vai === "tq").length;
    }
    });
  },

  // ---------------- trạng thái gửi client ----------------
  bao(s, ten, sock) {
    const rows = [];
    for (const m of s.ds.values()) {
      rows.push([m.u, m.tpl, m.lv, m.he, m.hpMax, m.x, m.y, m.loai, m.vai, m.duong, m.cs, m.phe,
        0, 0, 0, 0, null, null, m.toc]);
    }
    const khoa = sock ? phOwnerKey(sock) : ten;
    const acc = s.nguoi.get(khoa) || { diem: 0, giet: 0 };
    const p = {
      u: s.u, gio: Date.now(), pha: s.pha, ket: s.ket, ra: s.ra,
      kc: s.kc, het: s.het, cs: s.cs,
      diem: s.diem, diemMax: GH.ph.diemMax, dich: s.dich, xe: s.xe,
      soai: s.soai, soaiRa: s.daSoai ? 1 : 0, soaiTong: s.soaiTong,
      tq: s.tq, tqTong: s.tqTong, nguoi: s.nguoi.size, chu: s.chu,
      sv: s.seq, ack: s.ack, khang: 50, me: { giet: acc.giet, diem: acc.diem },
      hp: rows.map((r) => [r[0], Math.max(0, Math.round(s.ds.get(r[0]).hp))]),
      tin: s.tin,
    };
    // gửi danh sách quân đầy đủ khi danh sách đổi, còn lại gửi delta rỗng (máu đi qua `hp`)
    if (!sock || sock.phSv !== s.seq) {
      p.q = rows;
      if (sock) sock.phSv = s.seq;
    } else p.qd = { tu: s.seq, x: [], a: [] };
    return p;
  },

  phat(ph) {
    const s = ph.phVisible;
    if (!s) return;
    for (const sock of ph.socks) {
      if ((sock.zone | 0) !== BAI || sock.phRoom?.run !== s.run) continue;
      try { sock.ws.send(JSON.stringify({ t: "ph", p: this.bao(s, sock.ten, sock) })); } catch { /* socket đã đóng */ }
    }
  },

  // gói "không có trận" cho người vào bãi mà chưa báo danh
  baoKhong(ph, sock, lyDo) {
    try { sock.ws.send(JSON.stringify({ t: "ph", p: { khong: lyDo || 1 } })); } catch { /* đóng */ }
  },
};
