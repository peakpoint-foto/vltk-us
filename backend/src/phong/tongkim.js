// Phòng Tống Kim (bãi 380, hai phe) — các method trộn vào class Phong (xem phong/index.js).
import { mo } from "../util.js";
import TK_DATA from "../tong-kim.json";
import TK_CHIEU from "../tk-chieu.json";       // chiêu chính từng phái (bản sao LO của client do-toc-do.js + dữ liệu skills.json): { khoá phái: { kieu, chieu: [{id, req, lv, r}] } }
import { gioiHanSatThuong, GH, canhBao } from "../gioihan.js";
import { tinhChiso } from "../chiso.js";
import { satThuongPvp, satThuongSauHapThu, canhBaoLech, boDonLech, chieuChuaHoc } from "../pvp.js";
import {tkPacketAllowed,tkSkillRef,tkActorAlive,projectTkActor,syncTkHealthCache} from '../tongkim-actor.js';
import {commitTkPvp,TAM_DANH_TK,khoangCachTK} from '../tongkim-pvp.js';
import {healthState} from '../health-state.js';
import {saveTkScore,finishTkScore} from '../tongkim-score.js';

// ---- cân bằng Tống Kim (chỉnh ở đây)
const PHAI_BOT = [["shaolin", "tangmen", "emei"], ["tianwang", "tangmen", "wudu"]];   // 3 bot mỗi phe: ngoại công cận chiến / tầm xa / nội công (khoá phái của client skills.json)
const BOT_MAU = 500000;
const BOT_HOI_SINH_MS = 25000;            // bot bị hạ hồi sinh ở doanh sau 25 giây (trước đây hạ là mất hẳn, hết bot)
const BOT_CHOANG_NGUONG = 0.05, BOT_CHOANG_MS = 2000;   // một đòn lấy ≥ 5% máu tối đa -> bot choáng 2 giây (không đi, không đánh)
const BOT_CHAM_NGUONG = 0.02, BOT_CHAM_MS = 3000;       // ≥ 2% -> chậm 3 giây (đi nửa tốc)
const BOT_TAM = { ngoai: 120, noi: 220, xa: 320 };       // khoảng cách bot dừng lại ra đòn theo kiểu phái
const BOT_SAT_THUONG = { ngoai: 1.15, noi: 1, xa: 0.9 };  // cận chiến mạnh hơn nhưng phải áp sát
// điểm thưởng theo thời gian trôi: trận càng về cuối càng nhiều (1× lúc đầu -> 3× lúc hết giờ, tăng theo bình phương) — phe thua sớm vẫn có cơ hội lật ở cuối
export function heSoDiemThoiGian(giay, han) {
  const k = Math.min(1, Math.max(0, (Number(giay) || 0) / (Number(han) || 1800)));
  return 1 + 2 * k * k;
}

// GO-C1: kiểm một đòn vào NPC / bot Tống Kim — phe địch + trong tầm vị trí máy chủ.
export const TAM_DANH_NPC = TAM_DANH_TK;
function kiemTraDonMuc(sock, pheCua, pheDich, x, y, tam) {
  if (pheCua !== 0 && pheCua !== 1) return { ok: false, lyDo: "chua-chon-phe" };
  if (pheDich === pheCua) return { ok: false, lyDo: "danh-phe-minh" };
  // Vị trí phải là snapshot D1 mỗi thông điệp (dungBaiWS). Cache ph.vt/tkActor là dữ liệu cũ,
  // có thể lách bằng cách nối lại socket gần mục tiêu — không dùng làm fallback (fail-closed).
  const pos = sock.viTri && Number.isFinite(Number(sock.viTri.x)) && Number.isFinite(Number(sock.viTri.y)) ? sock.viTri : null;
  if (!pos) return { ok: false, lyDo: "khong-vi-tri" };
  const dd = khoangCachTK(pos, x, y);
  if (!(dd <= tam)) return { ok: false, lyDo: `ngoai-tam ${Math.round(dd)} > ${tam}`, dd };
  return { ok: true, pheDich, dd };
}
// NPC Tống Kim (id < 9000): ph.bi = [id, phe, bậc, …, x, y]
export function kiemTraDonNpc(ph, sock, id, pheCua, tam = TAM_DANH_NPC) {
  const rowDich = (ph && ph.bi ? ph.bi : []).find((x) => (x[0] | 0) === (Number(id) | 0));
  if (!rowDich) return { ok: false, lyDo: "khong-co-npc" };
  return kiemTraDonMuc(sock, pheCua, rowDich[1] | 0, Number(rowDich[10] || 0), Number(rowDich[11] || 0), tam);
}
// Bot "người" (id >= 9000): ph.bot = [id, tên, phe, …], vị trí sống ở ph.botVT (chỉ bot còn sống có mặt trong cả hai)
export function kiemTraDonBot(ph, sock, id, pheCua, tam = TAM_DANH_NPC) {
  const rowDich = (ph && ph.bot ? ph.bot : []).find((x) => (x[0] | 0) === (Number(id) | 0));
  const vt = rowDich && ph.botVT ? ph.botVT.get(rowDich[0]) : null;
  if (!rowDich || !vt) return { ok: false, lyDo: "khong-co-bot" };
  return kiemTraDonMuc(sock, pheCua, rowDich[2] | 0, Number(vt.x), Number(vt.y), tam);
}

export const TONGKIM = {
  // ---------------- phòng Tống Kim (bãi 380, hai phe, điểm theo thời gian)
  async vaoPhongTK(sock) {
    const bai = 380;
    let ph = this.phongTK.get(bai);
    // TẠO PHÒNG ĐỒNG BỘ trước mọi await: hai socket cùng lúc không được tạo 2 phòng
    if (!ph) {
      ph = { id: "tk-" + bai, bai, bd: Date.now(), han: 1800, diem: [0, 0], phe: new Map(), vt: new Map(),
             tv: new Map(), nguoi: new Map(), chu: "", gio: Date.now(), pha: "danh", ket: 0, tranId: null,
             soai: [0, 0], dem: 0, tin: [], persistedDiem:[0,0] };
      this.taoBinhTK(ph);
      this.taoBotTK(ph);
      canhBao(this.env, "tk", "tk-bot", "tao moi bot=" + ((ph.bot || []).length));
      ph.goc = ((TK_DATA.phe || []).map((x) => (x.dai && x.dai.tam) || null));
      this.phongTK.set(bai, ph);
      ph.dangChay = setInterval(() => this.tickTK(ph), 1000);
    }
    // sau đó mới đọc trận đang mở trong D1 để đồng bộ điểm / mở lại phòng khi có trận mới
    let tran = null;
    try {
      tran = await this.env.DB.prepare(
        "SELECT id, diem_tong, diem_kim, soai1, soai2 FROM tk_tran WHERE trang_thai = 1 ORDER BY id DESC LIMIT 1").first();
    } catch {}
    if (tran && ph.tranId !== tran.id) {
      ph.tranId = tran.id; ph.diem = [tran.diem_tong | 0, tran.diem_kim | 0]; ph.ket = 0; ph.pha = "danh";
      ph.persistedDiem=ph.diem.slice();
      ph.finishing=false;ph.finishJob=null;ph.finishToken=null;
      if(ph.scorePending){canhBao(this.env,'tk','tk-score-old-pending','Trận mới có delta cũ chưa đối soát');ph.retiredScoreJob=ph.scorePending;ph.scorePending=null;}
      ph.thang = null; ph.tin = []; ph.soai = [tran.soai1, tran.soai2]; ph.dem = 0; ph.bd = Date.now(); ph.le = [0, 0];
      this.taoBinhTK(ph); this.taoBotTK(ph);
      canhBao(this.env, "tk", "tk-bot", "sync tran " + tran.id + " bot=" + ((ph.bot || []).length));
      ph.goc = ((TK_DATA.phe || []).map((x) => (x.dai && x.dai.tam) || null));
    }

    if (sock.ten) {
      ph.tv.set(sock.ten, 1);
      if (!ph.chu) ph.chu = sock.ten;
      if (!ph.nguoi.has(sock.ten)) {
        const hpMax = 2000000;
        ph.nguoi.set(sock.ten, { phe: 0, hp: hpMax, hpMax, ha: 0, chet: 0, chetLuc: 0 });
      }
      if (!ph.phe.has(sock.ten)) {
        try {
          const r = await this.env.DB.prepare(
            "SELECT tk.phe FROM tong_kim tk JOIN users u ON u.id = tk.user_id " +
            "LEFT JOIN characters c ON c.user_id = u.id AND c.slot = tk.slot " +
            "WHERE u.ten = ? OR json_extract(c.data, '$.name') = ? LIMIT 1").bind(sock.ten, sock.ten).first();
          ph.phe.set(sock.ten, r ? (r.phe | 0) : 0);
        } catch { ph.phe.set(sock.ten, 0); }
      }
      const nv = ph.nguoi.get(sock.ten);
      if (nv) nv.phe = ph.phe.get(sock.ten) | 0;
    }
    sock.phongTK = ph;
    if(sock.tkActor)ph.vt.set(sock.ten,{x:sock.tkActor.x,y:sock.tkActor.y});
    syncTkHealthCache(sock);
    // client cần "tkMo" để mở chế độ trận, rồi "tk" để nhận trạng thái
    try { sock.ws.send(JSON.stringify({ t: "tkMo", mo: 1, bai: ph.bai, moi: 1, chung: 0, loai: "tran" })); } catch {}
    try { sock.ws.send(JSON.stringify({ t: "tk", p: this.goiPTK(ph, sock.ten) })); } catch {}
  },

  roiPhongTK(sock) {
    const ph = sock.phongTK; if (!ph) return;
    if (sock.ten) {
      ph.tv.delete(sock.ten); ph.phe.delete(sock.ten);
      if (ph.chu === sock.ten) ph.chu = [...ph.tv.keys()][0] || "";
    }
    sock.phongTK = null;
    if (!ph.tv.size) { this.luuDiemTK(ph); if (ph.dangChay) clearInterval(ph.dangChay); this.phongTK.delete(ph.bai); }
  },

  goiPTK(ph, ten) {
    ph.gio = Date.now();
    return { id: ph.id, bai: ph.bai, phe: (ph.phe.get(ten) | 0) || 0, pha: ph.pha,
             bd: ph.bd, han: ph.han, gio: ph.gio, chu: "", serverBots: 1, ket: ph.ket,
             diem: ph.diem, soai: ph.soai, thang: ph.thang == null ? null : ph.thang, tin: ph.tin || [],
             tv: [...ph.tv.entries()],
             actors:[...this.socks].filter(s=>s.phongTK===ph&&s.tkActor&&!s.closed).map(s=>({name:s.ten,cid:s.tkActor.cid,epoch:s.tkActor.epoch,ver:s.tkActor.ver,health:s.tkHealth,dead:s.tkActor.dead})),
             b: (ph.bot || []).map((r) => r.slice()),
             vt: [...ph.vt.entries()].map(([t, v]) => [t, v.x, v.y])
                 .concat([...(ph.botVT || new Map()).entries()].map(([id, v]) => [id, v.x, v.y])),
             ng: [...(ph.nguoi || new Map()).entries()].map(([ten, v]) => [ten, v.phe | 0, 0, v.ha | 0, v.chet | 0, 0, 1]),
             bi: ph.bi.map((r) => r.slice()),
             hp: [...ph.mau.entries()].map(([id, v]) => [id, v, (ph.mauMax.get(id) || 1), v <= 0 ? 1 : 0, 0])
                 // máu BOT "người" (id >= 9000): trước đây không gửi nên client không thấy máu bot giảm
                 .concat([...(ph.botHP || new Map()).entries()].map(([id, v]) => [id, Math.max(0, Math.round(v)), BOT_MAU, v <= 0 ? 1 : 0, 0])),
             bot: (ph.bot || []).map((r) => r.slice()), chucHs: null };
  },

  phatTK(ph) {
    // gửi lại "tkMo" mỗi 5 giây: client vào bãi trước khi kịp nhận trạng thái vẫn mở được chế độ trận
    const laiMo = (ph.dem | 0) % 5 === 0;
    for (const sock of this.socks) if (sock.phongTK === ph) {
      try {
        if (laiMo) sock.ws.send(JSON.stringify({ t: "tkMo", mo: 1, bai: ph.bai, moi: 1, chung: 0, loai: "tran" }));
        sock.ws.send(JSON.stringify({ t: "tk", p: this.goiPTK(ph, sock.ten) }));
      } catch {}
    }
  },

  async satThuongTK(sock, m) {
    const ph = sock.phongTK; if (!ph || ph.ket || ph.finishing) return;
    // Only an admitted hit may reach the victim. Rejected claims must not
    // cause client damage or status effects before the server checks them.
    const hit = await this.satThuongNguoiTK(ph, sock, m);
    if (!hit?.ok) return;
    for (const s2 of this.socks) if (s2.phongTK === ph && s2.characterId === hit.frame.character.cid) {
      try { s2.ws.send(JSON.stringify({t:'tkt',canonical:1,ai:sock.ten,v:hit.damage,crit:m.crit?1:0,st:hit.replay?null:m.st||null,...hit.frame})); } catch {}
    }
  },

  viTriTK(sock, m) {
    // Worker owns bot motion. Player positions come from authenticated D1
    // actor reads; no client row (including a claimed owner) grants a move.
    return false;
  },

  // bot "người" (máy chủ sinh): row = [id, ten, phe, fac, sex, lvl, seed, mauMax, mb] — tkbot.js tkTaoBot
  taoBotTK(ph) {
    const D = TK_DATA, bots = [], vt = new Map();
    for (let phe = 0; phe < 2; phe++) {
      const P0 = (D.phe || [])[phe] || {};
      const dai = (P0.dai && P0.dai.diem) || [[1600, 1600]];
      for (let i = 0; i < 3; i++) {
        const id = 9000 + phe * 10 + i;
        const at = dai[(i * 7) % dai.length] || [1600, 1600];
        // row[3] = KHOÁ PHÁI (chuỗi — heroBot của client tra P.factions theo khoá; số 0/15 như trước chỉ ra bot không phái, không có chiêu)
        bots.push([id, (phe ? "Kim" : "Tống") + " thủ " + (i + 1), phe, PHAI_BOT[phe][i], i % 2, 100, 100 + id, 0, -1]);
        vt.set(id, { x: at[0] + (i - 1) * 40, y: at[1] + i * 30 });
      }
    }
    ph.bot = bots; ph.botVT = vt;
    ph.botHP = new Map(bots.map((r) => [r[0], BOT_MAU]));
    ph.botMau = new Map(bots.map((r) => [r[0], { row: r.slice(), vt: { ...vt.get(r[0]) } }]));   // bản gốc để hồi sinh
    ph.botHoi = []; ph.botChoang = new Map(); ph.botCham = new Map(); ph.botXoay = new Map();
    ph.botAtk = new Map();
    ph.botSkill = new Map();   // id -> lần dùng chiêu gần nhất
    ph.buff = [null, null];    // { den, hs } buff sát thương theo phe
  },

  // sát thương giữa 2 người chơi (tkn): trừ máu, hạ thì cộng điểm + chờ hồi sinh
  async satThuongNguoiTK(ph, sock, m) {
    const ref=tkSkillRef(m);
    if(!tkPacketAllowed(sock,m)||ref===null)return;
    const target=[...this.socks].find(s=>s.phongTK===ph&&s.ten===m.ai&&s.characterId===m.target?.cid&&!s.closed);
    if(!target)return;
    const hit=await commitTkPvp(this,sock,target,m);if(!hit.ok)return hit;
    for(const [member,state] of [[sock,hit.source],[target,hit.target]]){
      if(!member.closed)projectTkActor(member,state.row,state.hero,state.stats);
    }
    if(!hit.replay&&hit.lethal){
      const ta=ph.nguoi.get(sock.ten);if(ta)ta.ha=(ta.ha|0)+1;
      if(!ph.ket&&(ph.tranId??null)===hit.match){
        if(ph.tranId!=null)ph.persistedDiem??=ph.diem.slice();
        ph.diem[hit.phe]+=10;
        if(ph.tranId!=null)ph.persistedDiem[hit.phe]+=10;
      }
      ph.tin??=[];ph.tin.push([ph.tin.length+1,`${sock.ten} hạ ${target.ten} — ${hit.phe?'Kim':'Tống'} +10 điểm`,'#ffd54a']);
    }
    this.phatTK(ph);
    return hit;
  },

  // quân NPC 6 bậc + Nguyên Soái mỗi phe (dữ liệu tong-kim.json: binh.tpl / phe[i].hau.diem / dai.diem / soai)
  taoBinhTK(ph) {
    const D = TK_DATA, bi = [], mau = new Map(), mauMax = new Map();
    for (let phe = 0; phe < 2; phe++) {
      const P0 = (D.phe || [])[phe] || {};
      const tpl = ((D.binh && D.binh.tpl && D.binh.tpl[phe]) || []).slice(0, 6);
      const hau = (P0.hau && P0.hau.diem) || [[1000, 1000]];
      const dai = (P0.dai && P0.dai.diem) || hau;
      const soaiAt = P0.soai || dai[0];
      for (let bac = 0; bac < 6; bac++) {
        const id = phe * 10 + bac + 1;
        const at = bac === 5 ? soaiAt : (bac < 2 ? hau[bac % hau.length] : dai[(bac - 2) % dai.length]);
        const hp = bac === 5 ? 600000 : 60000 * (bac + 1);   // quân 60k…300k, Nguyên Soái 600k (trận ~1,5 triệu máu/phe)
        bi.push([id, phe, bac, tpl[bac] || (phe ? 637 : 631), 100, hp,
                 800 + bac * 400, 1200 + bac * 500, 300 + bac * 60, 220 + bac * 40, at[0], at[1]]);
        mau.set(id, hp); mauMax.set(id, hp);
      }
    }
    ph.bi = bi; ph.mau = mau; ph.mauMax = mauMax;
  },

  // Sát thương PvP do MÁY CHỦ tính (backend/src/pvp.js) từ chỉ số đã lưu lúc vào trận (sock.chiso),
  // KHÔNG dùng số client gửi. ref = mã chiêu ("" = đòn thường), crit = 1 nếu chí mạng.
  satThuongCua(sock, ref, crit) { return satThuongPvp(sock, ref, crit); },
  // ghi cảnh báo khi số client khai lệch quá GH.pvp.lechCanhBao (nghi sửa client)
  soClientLech(sock, khai, that) { return canhBaoLech(this.env, sock, khai, that); },

  satThuongBinhTK(sock, m) {
    const ph = sock.phongTK; if (!ph || ph.ket || ph.finishing) return;
    if(!tkPacketAllowed(sock,m))return;
    const pheCua = ph.phe.get(sock.ten) | 0;
    // Trạng thái THẬT người chơi gây cho bot: client gửi tkd.st = [[id, choángGiây, chậmGiây], …]
    // (tkbot.js tkTT). Chỉ ghi nhận ở đây; áp thật sau khi đòn vào đúng bot đó được máy chủ chấp nhận.
    const stKhai = new Map();
    for (const s of (Array.isArray(m.st) ? m.st.slice(0, 24) : [])) {
      if (!Array.isArray(s)) continue;
      const id = Number(s[0]) | 0;
      if (id >= 9000) stKhai.set(id, s);
    }
    for (const r of (Array.isArray(m.d) ? m.d.slice(0, GH.phong.donMoiThongDiep) : [])) {
      if(ph.finishing)break;
      const ref=tkSkillRef({ref:r?.[2]});if(ref===null)continue;
      const id = Number(r[0]) | 0;
      // GO-C1: đòn vào NPC / bot phe địch phải đúng phe và trong tầm — chặn đứng ở doanh mình
      // rồi bắn Nguyên Soái địch hoặc giết bot đồng minh từ xa (client sửa gửi tkd.d tuỳ ý).
      {
        const kt = id < 9000 ? kiemTraDonNpc(ph, sock, id, pheCua) : kiemTraDonBot(ph, sock, id, pheCua);
        if (!kt.ok) { canhBao(this.env, sock.ten, id < 9000 ? "tk-npc" : "tk-bot", kt.lyDo); continue; }
      }
      const rowMuc = id >= 9000 ? ph.bot.find((x) => x[0] === id) : null;
      // sát thương do MÁY CHỦ tính (sock.chiso + mã chiêu + crit); số client gửi chỉ để so cảnh báo
      if (chieuChuaHoc(sock, ref, this.env)) continue;   // chiêu chưa học: bỏ đòn
      const that = this.satThuongCua(sock, ref, r[3]);
      if (boDonLech(this.env, sock, Number(r[1]) || 0, that)) continue;
      const dmg = gioiHanSatThuong(this.env, sock, that || Number(r[1]) || 0, id >= 9000 ? (rowMuc ? BOT_MAU : 0) : ph.mauMax.get(id), id);
      if (dmg <= 0) continue;
      // bot "người" (id >= 9000): trừ máu bot, hạ thì cộng điểm
      if (id >= 9000) {
        const hpB = ph.botHP.get(id);
        if (hpB == null || hpB <= 0) continue;
        const conB = Math.max(0, hpB - dmg);
        ph.botHP.set(id, conB);
        if (conB > 0) {
          // choáng / chậm theo cỡ đòn (tỉ lệ máu tối đa): đòn nặng khựng bot lại, đòn vừa làm bot chậm
          const ti = dmg / BOT_MAU, tg = Date.now();
          if (ti >= BOT_CHOANG_NGUONG) ph.botChoang.set(id, tg + BOT_CHOANG_MS);
          else if (ti >= BOT_CHAM_NGUONG) ph.botCham.set(id, tg + BOT_CHAM_MS);
          // trạng thái client khai chỉ có hiệu lực với bot vừa nhận đòn hợp lệ ngay trong gói này
          const s = stKhai.get(id);
          if (s) {
            const cg = Number(s[1]) || 0, cm = Number(s[2]) || 0;
            if (cg > 0) ph.botChoang.set(id, Math.max(ph.botChoang.get(id) || 0, tg + Math.min(5000, Math.round(cg * 1000))));
            if (cm > 0) ph.botCham.set(id, Math.max(ph.botCham.get(id) || 0, tg + Math.min(8000, Math.round(cm * 1000))));
          }
          continue;
        }
        const ib = ph.bot.findIndex((x) => x[0] === id);
        if (ib < 0) continue;
        const rowB = ph.bot[ib], pheB = rowB[2] | 0;
        ph.bot.splice(ib, 1); ph.botVT.delete(id);
        ph.botHoi.push({ id, luc: Date.now() + BOT_HOI_SINH_MS });
        ph.diem[1 - pheB] += 5;
        ph.tin = ph.tin || [];
        ph.tin.push([ph.tin.length + 1, `Bot ${rowB[1]} bị hạ`, "#ffd54a"]);
        this.luuDiemTK(ph);
        continue;
      }
      const cur = ph.mau.get(id);
      if (cur == null || cur <= 0) continue;
      const con = Math.max(0, cur - dmg);
      ph.mau.set(id, con);
      if (con > 0) continue;
      const i = ph.bi.findIndex((x) => x[0] === id);
      if (i < 0) continue;
      const row = ph.bi[i], pheBi = row[1] | 0, bac = row[2] | 0;
      ph.bi.splice(i, 1);
      ph.diem[1 - pheBi] += bac === 5 ? 50 : 5;
      ph.tin = ph.tin || [];
      ph.tin.push([ph.tin.length + 1,
        (bac === 5 ? "Nguyên Soái " : "Quân ") + (pheBi ? "Kim" : "Tống") + " bị hạ" +
        (pheCua >= 0 && pheCua !== pheBi ? " — " + (pheCua ? "Kim" : "Tống") + " được điểm" : ""), "#ffd54a"]);
      this.luuDiemTK(ph);
      if (bac === 5) this.ketThucTK(ph, 1 - pheBi);
    }
    this.phatTK(ph);
  },

  async ketThucTK(ph, thang) {
    return finishTkScore(this,ph,thang);
  },

  // bot "người" tự chạy + đánh: mỗi tick tiến về mục tiêu gần nhất (người phe đối diện, rồi quân địch), cách < 140 thì đánh mỗi 2 giây
  // chiêu kế tiếp của bot theo phái (xoay vòng các chiêu chính trong tk-chieu.json); client bắn thật bằng chiêu này nên hiệu ứng choáng / chậm / độc theo dữ liệu chiêu
  chieuBotTK(ph, row) {
    const ds = ((TK_CHIEU[row[3]] || {}).chieu || []).filter((c) => (c.req | 0) <= (row[5] | 0));
    if (!ds.length) return { id: 1, lv: 1 };      // không rõ phái: chiêu mặc định cũ
    ph.botXoay = ph.botXoay || new Map();
    const i = ph.botXoay.get(row[0]) | 0; ph.botXoay.set(row[0], i + 1);
    const c = ds[i % ds.length];
    return { id: c.id, lv: c.lv | 0 || 1 };
  },

  tickBotTK(ph) {
    if(ph.finishing)return;
    const now = Date.now();
    // bot bị hạ hồi sinh ở chỗ cũ sau BOT_HOI_SINH_MS
    if (ph.botHoi && ph.botHoi.length) {
      const con = [];
      for (const h of ph.botHoi) {
        if (h.luc > now) { con.push(h); continue; }
        const g = ph.botMau && ph.botMau.get(h.id); if (!g) continue;
        ph.bot.push(g.row.slice()); ph.botVT.set(h.id, { ...g.vt }); ph.botHP.set(h.id, BOT_MAU);
        ph.botChoang.delete(h.id); ph.botCham.delete(h.id);
        ph.tin = ph.tin || [];
        ph.tin.push([ph.tin.length + 1, `Bot ${g.row[1]} hồi sinh`, "#9ad0ff"]);
      }
      ph.botHoi = con;
    }
    if (!ph.bot || !ph.bot.length) return;
    for (const row of ph.bot.slice()) {
      if(ph.finishing)break;
      const id = row[0], phe = row[2] | 0, hpB = ph.botHP.get(id);
      if (hpB == null || hpB <= 0) continue;
      if ((ph.botChoang.get(id) || 0) > now) continue;                       // đang choáng: đứng im
      const cham = (ph.botCham.get(id) || 0) > now ? 0.5 : 1;                // đang chậm: nửa tốc
      // ---- buff phe mỗi 20 giây, ĐỘC LẬP với nhịp chiêu 6 giây (trước đây nằm trong nhánh 6 giây nên
      // gần như không bao giờ chạy: sau mỗi lần bắn chiêu, lanChieu vừa được đặt lại). Đặt trước phần
      // chọn mục tiêu để bot đang chạy vẫn dùng được Chiến Cờ.
      ph.buff = ph.buff || [null, null];
      ph.botBuff = ph.botBuff || new Map();
      if (now - (ph.botBuff.get(id) || 0) >= 20000) {
        ph.botBuff.set(id, now);
        ph.buff[phe] = { den: now + 8000, hs: 1.2 };
        ph.tin = ph.tin || [];
        ph.tin.push([ph.tin.length + 1, `Bot ${row[1]} dùng Chiến Cờ — phe ${phe ? "Kim" : "Tống"} +20% sát thương 8 giây`, "#ffd54a"]);
      }
      const kieu = (TK_CHIEU[row[3]] || {}).kieu || "ngoai";
      const tam = BOT_TAM[kieu] || 120, heDmg = BOT_SAT_THUONG[kieu] || 1;
      const pos = ph.botVT.get(id) || { x: 1600, y: 1600 };
      // chọn mục tiêu: người còn sống khác phe trong bán kính 1200, nếu không thì quân địch gần nhất
      let dich = null, d2 = 1e12;
      const khoa = (ph.botMuc && ph.botMuc.get(id)) || null;
      if (khoa && now - khoa.luc < 6000) {
        if (khoa.loai === "quan" && ph.mau.get(khoa.id) > 0) {
          const rb = ph.bi.find((x) => x[0] === khoa.id);
          if (rb) dich = { loai: "quan", id: rb[0], x: rb[10], y: rb[11] };
        } else if (khoa.loai === "nguoi" && ph.nguoi.get(khoa.ten) && !ph.nguoi.get(khoa.ten).chet) {
          const v2 = ph.nguoi.get(khoa.ten);
          const s3 = [...this.socks].find((x) => x.phongTK === ph && x.ten === khoa.ten);
          const vt2 = tkActorAlive(s3) ? ph.vt.get(khoa.ten) : null;
          if (vt2) dich = { loai: "nguoi", ten: khoa.ten, x: vt2.x, y: vt2.y };
        }
      }
      for (const [ten, v] of ph.nguoi) {
        if (v.chet || (v.phe | 0) === phe) continue;
        const s2 = [...this.socks].find((x) => x.phongTK === ph && x.ten === ten);
        const vt = tkActorAlive(s2) ? ph.vt.get(ten) : null;
        if (!vt) continue;
        const dd = Math.hypot(vt.x - pos.x, vt.y - pos.y);
        if (dd < 1200 && dd < d2) { dich = { loai: "nguoi", ten, x: vt.x, y: vt.y }; d2 = dd; }
      }
      if (!dich) {
        // ưu tiên quân địch MÁU THẤP nhất trong tầm (dọn quân nhanh), không chỉ gần nhất
        let diemSo = 1e12;
        for (const rowB of ph.bi) {
          if ((rowB[1] | 0) === phe) continue;
          const hpv = ph.mau.get(rowB[0]) || 0;
          if (hpv <= 0) continue;
          const dd = Math.hypot(rowB[10] - pos.x, rowB[11] - pos.y);
          const so = hpv * 10 + dd;
          if (so < diemSo) { diemSo = so; dich = { loai: "quan", id: rowB[0], x: rowB[10], y: rowB[11] }; d2 = dd; }
        }
      }
      if (dich) d2 = Math.hypot(dich.x - pos.x, dich.y - pos.y);

      if (dich) {
        ph.botMuc = ph.botMuc || new Map();
        const cu = ph.botMuc.get(id);
        if (!cu || cu.id !== (dich.id || dich.ten) || now - cu.luc > 6000)
          ph.botMuc.set(id, { id: dich.id || dich.ten, loai: dich.loai, ten: dich.ten, luc: now });
      }
      if (!dich) {
        const g = (ph.goc && ph.goc[1 - phe]) || [5000, 5000];
        const dx = g[0] - pos.x, dy = g[1] - pos.y, dd = Math.hypot(dx, dy);
        if (dd > 40) {
          const buoc = (dd > 400 ? 200 : Math.max(20, dd - 90)) * cham;
          const k = buoc / (dd || 1);
          pos.x += dx * k; pos.y += dy * k;
          ph.botVT.set(id, pos);
        }
        continue;
      }
      // tiến 60 px/tick; dừng ở tầm đánh của phái (cận chiến sát, nội công vừa, tầm xa xa)
      if (d2 > tam) {
        const dung = Math.max(90, tam - 30);     // đứng cách mục tiêu ~tầm đánh của phái (cận chiến 90, xa ~290)
        const buoc = (d2 > dung + 200 ? 200 : Math.max(20, d2 - dung)) * cham;
        const k = buoc / (d2 || 1);
        pos.x += (dich.x - pos.x) * k; pos.y += (dich.y - pos.y) * k;
        ph.botVT.set(id, pos);
        continue;
      }
      const lan = ph.botAtk.get(id) || 0;
      // ---- chiêu: mỗi 6 giây đánh diện rộng 200 px (1,5× sát thương thường), mỗi 20 giây buff phe
      const lanChieu = ph.botSkill.get(id) || 0;
      if (now - lanChieu >= 6000) {
        ph.botSkill.set(id, now);
        let soTrung = 0, tongDmg = 0;
        const ban = Math.round((90000 + Math.floor(Math.random() * 60000)) * heDmg);
        const rr = Math.max(200, tam);
        for (const rowB of ph.bi.slice()) {
          if ((rowB[1] | 0) === phe) continue;
          if (Math.hypot(rowB[10] - pos.x, rowB[11] - pos.y) > rr) continue;
          if (soTrung >= 3) break;
          const cur = ph.mau.get(rowB[0]) || 0;
          if (cur <= 0) continue;
          const con = Math.max(0, cur - ban);
          ph.mau.set(rowB[0], con); soTrung++; tongDmg += Math.min(cur, ban);
          if (con <= 0) {
            const i = ph.bi.findIndex((x) => x[0] === rowB[0]);
            if (i >= 0) {
              const r2 = ph.bi[i];
              ph.bi.splice(i, 1);
              ph.diem[phe] += (r2[2] | 0) === 5 ? 50 : 5;
              if ((r2[2] | 0) === 5) { this.ketThucTK(ph, phe); }
            }
          }
        }
        // người chơi đối phe trong 200 px
        for (const [ten2, v2] of ph.nguoi) {
          if (v2.chet || (v2.phe | 0) === phe) continue;
          const s4 = [...this.socks].find((x) => x.phongTK === ph && x.ten === ten2);
          const vt4 = tkActorAlive(s4) ? ph.vt.get(ten2) : null;
          if (!vt4 || Math.hypot(vt4.x - pos.x, vt4.y - pos.y) > rr) continue;
          v2.hp = Math.max(0, v2.hp - ban); soTrung++; tongDmg += ban;
          if (v2.hp <= 0) v2.chet = 1, v2.chetLuc = now, ph.diem[phe] += 10;
        }
        if (soTrung) {
          ph.tin = ph.tin || [];
          const ch = this.chieuBotTK(ph, row);
          ph.tin.push([ph.tin.length + 1, `Bot ${row[1]} dùng chiêu — trúng ${soTrung} mục tiêu (${tongDmg} sát thương)`, "#ffd54a"]);
          // gửi chiêu cho client (tkc: [nguồn, chiêu, cấp, x, y, đích x, đích y, tên người bị nhắm]) — chiêu chính của phái bot; client phe kia bắn thật, đạn chỉ trúng mình
          const tx = Math.round(dich.x), ty = Math.round(dich.y), nham = dich.loai === "nguoi" ? dich.ten : 0;
          for (const s5 of this.socks) if (s5.phongTK === ph) {
            try {
              s5.ws.send(JSON.stringify({ t: "tkc", c: [[("#" + id), ch.id, ch.lv, Math.round(pos.x), Math.round(pos.y), tx, ty, nham]] }));
            } catch {}
          }
          this.luuDiemTK(ph);
        }
      }
      if (now - lan < 2000) continue;
      ph.botAtk.set(id, now);
      let dmg = Math.round((60000 + Math.floor(Math.random() * 40000)) * heDmg);
      const bf = ph.buff && ph.buff[phe];
      if (bf && bf.den > now) dmg = Math.round(dmg * bf.hs);
      if (dich.loai === "nguoi") {
        const v = ph.nguoi.get(dich.ten);
        if (!v || v.chet) continue;
        v.hp = Math.max(0, v.hp - dmg);
        if (v.hp <= 0) {
          v.chet = 1; v.chetLuc = now;
          ph.diem[phe] += 10;
          ph.tin = ph.tin || [];
          ph.tin.push([ph.tin.length + 1, `Bot ${row[1]} hạ ${dich.ten} — ${phe ? "Kim" : "Tống"} +10 điểm`, "#ffd54a"]);
          this.luuDiemTK(ph);
        }
      } else {
        const cur = ph.mau.get(dich.id);
        if (cur == null || cur <= 0) continue;
        const con = Math.max(0, cur - dmg);
        ph.mau.set(dich.id, con);
        if (con <= 0) {
          const i = ph.bi.findIndex((x) => x[0] === dich.id);
          if (i >= 0) {
            const r2 = ph.bi[i];
            ph.bi.splice(i, 1);
            ph.diem[phe] += (r2[2] | 0) === 5 ? 50 : 5;
            ph.tin = ph.tin || [];
            ph.tin.push([ph.tin.length + 1, `Bot ${row[1]} hạ ${(r2[2] | 0) === 5 ? "Nguyên Soái" : "quân"} ${(r2[1] | 0) ? "Kim" : "Tống"}`, "#ffd54a"]);
            this.luuDiemTK(ph);
            if ((r2[2] | 0) === 5) this.ketThucTK(ph, phe);
          }
        }
      }
    }
  },

  luuDiemTK(ph) {
    return saveTkScore(this,ph);
  },

  async tickTK(ph) {
    if(ph.finishing)return;
    if (!ph.tv.size) { if (ph.dangChay) clearInterval(ph.dangChay); return; }
    // trận đã bị đóng từ HTTP (ketTran) -> báo xong rồi dừng
    if (!ph.ket) {
      this.tickBotTK(ph);
      if(ph.finishing)return;
      // gán phe cho người chơi (lấy từ map phe đã tra) + hồi sinh sau 8 giây
      for (const [ten, v] of (ph.nguoi || new Map())) {
        if (ph.phe.has(ten)) v.phe = ph.phe.get(ten) | 0;
        if (v.chet && !v.pvpDeath && Date.now() - (v.chetLuc || 0) > 8000) { v.chet = 0; v.hp = v.hpMax; }
      }
      const soTong = [...ph.phe.values()].filter((x) => (x | 0) === 0).length;
      const soKim = [...ph.phe.values()].filter((x) => (x | 0) === 1).length;
      // điểm theo thời gian không tuyến tính: hệ số 1× -> 3× về cuối trận; phần lẻ cộng dồn ở ph.le để điểm luôn nguyên
      const hs = heSoDiemThoiGian((Date.now() - (ph.bd || Date.now())) / 1000, ph.han);
      ph.le = ph.le || [0, 0];
      for (const [p2, so2] of [[0, soTong], [1, soKim]]) {
        ph.le[p2] += (1 + Math.min(3, so2)) * hs;
        const nguyen = Math.floor(ph.le[p2]); ph.le[p2] -= nguyen; ph.diem[p2] += nguyen;
      }
      ph.dem = (ph.dem | 0) + 1;
      if (ph.dem % 5 === 0) this.luuDiemTK(ph);
      if (ph.tranId) {
        try {
          const t = await this.env.DB.prepare("SELECT trang_thai FROM tk_tran WHERE id = ?").bind(ph.tranId).first();
          if (t && t.trang_thai === 2) {
            ph.ket = 1; ph.pha = "xong"; ph.raSau = 30;
            const k = await this.env.DB.prepare("SELECT diem_tong, diem_kim, thang FROM tk_tran WHERE id = ?").bind(ph.tranId).first();
            if (k) ph.diem = [k.diem_tong | 0, k.diem_kim | 0];
          }
        } catch {}
      }
    }
    this.phatTK(ph);
  },
};
