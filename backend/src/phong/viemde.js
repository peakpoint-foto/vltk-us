// Phòng Viêm Đế Bảo Tàng (bãi 853, 12 đợt) — các method trộn vào class Phong (xem phong/index.js).
import VD_DATA from "../viem-de.json";
import { gioiHanSatThuong, GH } from "../gioihan.js";
import { satThuongPvp, boDonLech, chieuChuaHoc } from "../pvp.js";
import {loadVdMember,loadVdCurrent,sendVD,startVdTimer} from './vd-storage.js';
import {bindVdStream,vdChannel,validVdEnvelope} from './vd-packets.js';

// Chiêu của boss Nộ (đám 11) và Lương Mi Nhi (đám 12). Máy chủ chọn chỗ + giờ nổ, gửi "vdc" cho cả phòng; máy của từng người tự xét mình có đứng trong vùng
// lúc nổ không rồi trừ máu (như mọi sát thương lên người chơi trong game này). tre = ms từ lúc báo tới lúc nổ (báo trước để né); mul = bội sát thương tối đa của boss;
// cg / cm = choáng / chậm (đơn vị 1/18 giây của client, tối đa 27 / 54); tam = "nguoi" (rơi xuống chỗ một người trong phòng) | "boss" (quanh chính boss).
import { applyRoomControl } from "../option-duration.js";

const QA_CONTROL = Object.freeze({hurtFrame:14,hurtChance:25,stunResist:0});
const QA_SKILL = Object.freeze({stunFrames:9,stunChance:100});

const CHIEU_HE = {
  0: { ten: "Kim Cương Chưởng", cd: 8, tre: 1500, r: 230, mul: 1.5, tam: "nguoi" },
  1: { ten: "Vạn Mộc Triền", cd: 10, tre: 1600, r: 280, mul: 1.0, tam: "nguoi", cm: 54 },
  2: { ten: "Hàn Băng Phong Tỏa", cd: 10, tre: 1600, r: 280, mul: 1.0, tam: "boss", cm: 54 },
  3: { ten: "Liệt Hỏa Diệm Trảm", cd: 8, tre: 1400, r: 250, mul: 1.6, tam: "nguoi" },
  4: { ten: "Địa Chấn Phá", cd: 11, tre: 1800, r: 330, mul: 1.2, tam: "boss", cg: 27 },
};
const CHIEU_CUOI = [
  { ten: "Liên Hoàn Kích", cd: 5, tre: 1300, r: 170, mul: 1.0, tam: "nguoi", so: 3 },
  { ten: "Vạn Kiếm Quy Tông", cd: 12, tre: 2200, r: 430, mul: 1.8, tam: "boss" },
  { ten: "Huyết Ảnh Chấn", cd: 9, tre: 1600, r: 300, mul: 1.1, tam: "boss", cg: 20, cm: 36 },
];
const CUOI_CUONG_NO_S = 600;      // sau 10 phút Lương Mi Nhi cuồng nộ: sát thương chiêu × 1,5
export const KHOA_VD = "vd-853";

export const VIEMDE = {
  // ---------------- phòng Viêm Đế Bảo Tàng (bãi 853, 12 đợt: 10 ải + trung tâm + Lương Mi Nhi)
  taoDotVD(ph) {
    const D = VD_DATA, dot = ph.dot, q = [], hp = new Map();
    const lv = D.lv | 0, HM = GH.vd.heSoMau;
    const day = (i, tpl, ten, hpMax, boss, at, he) => {
      const uid = dot * 1000 + i;
      q.push([uid, tpl, lv, he | 0, ten, hpMax, at[0], at[1], boss ? 1 : 0,
              2000 + dot * 300, 3500 + dot * 400, 500 + dot * 50, 400 + dot * 40, 80]);
      hp.set(uid, hpMax);
    };
    if (dot <= 10) {
      const A = D.ai[dot - 1] || { cho: [], tam: [0, 0] };
      const M = D.mon[dot - 1] || [1299, "Môn đệ", 1289, "Thủ lĩnh", 0];
      const cho = A.cho || [];
      const soThuong = Math.min(9, Math.max(0, cho.length - 1));
      const hpThuong = Math.round((300000 + dot * 40000) * HM);
      for (let i = 0; i < soThuong; i++) day(i, M[0], M[1], hpThuong, 0, cho[i], M[4]);
      const atBoss = cho[soThuong] || A.tam || cho[0] || [0, 0];
      day(soThuong, M[2], M[3], hpThuong * 8, 1, atBoss, M[4]);
    } else if (dot === 11) {
      const tam = (D.ai[9] && D.ai[9].tam) || [0, 0];
      const ds = [(D.noAi["1"] || {})["3"], (D.noAi["1"] || {})["6"]].filter(Boolean);
      let i = 0;
      for (const b of ds) for (let k = 0; k < 2; k++, i++) {
        day(i, b[0], b[1], Math.round(4000000 * HM), 1, [tam[0] + (i % 2 ? 120 : -120), tam[1] + Math.floor(i / 2) * 120], b[2] == null ? 0 : b[2]);
      }
    } else {
      const c = D.cuoi || [1309, "Lương Mi Nhi", -1];
      const tam = (D.ai[9] && D.ai[9].tam) || [0, 0];
      day(0, c[0], c[1], Math.round(20000000 * HM), 1, tam, 0);
    }
    ph.q = q; ph.hp = hp; ph.optionControl = new Map(); ph.sv = (ph.sv | 0) + 1; ph.sinh = Math.max(Number(ph.bd)||0,Date.now() + 4000);
    if (ph.dangChay) clearInterval(ph.dangChay);
    ph.dangChay = startVdTimer(this,ph);
  },

  // Phòng theo tổ đội: id phòng do HTTP "vao" ghi vào hero.vd.dang.phong (vd-853-d<đội> | vd-853-u<tài khoản>) — máy chủ đọc lại từ D1 nên người chơi không tự chọn phòng được.
  async phongVDcua(sock) {
    const row = await this.env.DB.prepare("SELECT id, data FROM characters WHERE user_id = ? AND slot = ?").bind(sock.uid, sock.o | 0).first();
    let dang = null; try { dang = row && JSON.parse(row.data).vd && JSON.parse(row.data).vd.dang; } catch { dang = null; }
    if (!dang || typeof dang.phong !== "string" || !dang.phong.startsWith(KHOA_VD)) return null;
    if(sock.characterId && sock.characterId!==row.id) return null;
    if (Date.now() > (Number(dang.bd) || 0) + ((Number(dang.han) || 1800) + 120) * 1000) return null;   // lượt quá hạn
    return { khoa: dang.phong, bd: Number(dang.bd) || 0, characterId:row.id, run:String(dang.run || dang.bd) };
  },

  async vaoPhongVD(sock,message={}) {
    if (!sock.ten || !sock.uid) return;
    if(message.v!==2){sendVD(this,sock,JSON.stringify({t:'loi',ma:'vd-protocol',loi:'Phiên chơi đã thay đổi. Hãy tải lại game.'}));return;}
    const nay = Date.now();
    if (sock.vdThu && nay - sock.vdThu < 800) return;      // client xin liên tục khi chưa có phòng
    sock.vdThu = nay;
    const r = await this.phongVDcua(sock);
    if (!r) { try { sock.ws.send(JSON.stringify({ t: "vd", p: null })); } catch {} return; }
    await loadVdMember(this,sock.uid,sock.o|0);
    await loadVdCurrent(this,r.khoa);
    // từ đây không còn await: tạo / tìm phòng đồng bộ (hai người vào cùng lúc không được tạo hai phòng)
    const member=this.vdMembers?.get(sock.uid+':'+(sock.o|0));
    const admitted=member && member.characterId===r.characterId && member.run===r.run;
    let ph = admitted ? member.ph : this.phongVD.get(r.khoa);
    if(admitted && !this.phongVD.has(r.khoa)) this.phongVD.set(r.khoa,ph);
    // A settled participant starting a new run must not reuse previously paid
    // partial progress. Other members remain bound to their original room.
    const paidPreviousRun=!admitted&&member&&member.ph===ph;
    if (!admitted && ph && (paidPreviousRun || (ph.ket && r.bd > (ph.ketLuc || 0)))) {
      if (ph.ket && ph.dangChay){clearInterval(ph.dangChay);ph.dangChay=null;}
      this.phongVD.delete(r.khoa); ph = null;
    }
    if (sock.phong && sock.phong !== ph) this.roiPhongVD(sock);
    if (!ph) {
      ph = { id: r.khoa, khoa: r.khoa, vdId:crypto.randomUUID(), streams:new Map(), zone: 853, bai: VD_DATA.bai | 0, cap: 1, bd: r.bd, han: 1800,
             dot: 1, tong: 12, sinh: Date.now() + 15000, ket: 0, sv: 0, q: [], hp: new Map(),
             vt: new Map(), dan: [], ack: 0, chu: "", tv: new Map(), tvTung: new Set(), gio: Date.now(), giet: 0, cd: new Map(), xoay: 0 };
      this.phongVD.set(r.khoa, ph);
      this.taoDotVD(ph);
    }
    this.hetGioVD(ph);
    if(!ph.ket && ph.dangChay===null) ph.dangChay=startVdTimer(this,ph);
    if (r.khoa === `${KHOA_VD}-u${sock.uid}` && this.env.STAGING_COMBAT_QA_ACCOUNT &&
        sock.tk === this.env.STAGING_COMBAT_QA_ACCOUNT) ph.optionProfile = QA_CONTROL;
    ph.tv.set(sock.ten, 1); ph.tvTung.add(sock.ten);
    // Bind admission to a character/run, not a reusable name or team-room key.
    // Keep the referenced old room when a teammate starts the next one.
    if(!this.vdMembers) this.vdMembers=new Map();
    this.vdMembers.set(sock.uid+':'+(sock.o|0),{characterId:r.characterId,run:r.run,ph,at:nay});
    if (!ph.chu) ph.chu = sock.ten;
    sock.characterId=r.characterId;
    bindVdStream(ph,sock,message.stream);
    sock.phong = ph;
    sendVD(this,sock,JSON.stringify({ t: "vd", p: this.goiPVD(ph,sock) }));
  },

  roiPhongVD(sock) {
    const ph = sock.phong; if (!ph) return;
    const another=[...this.socks].some(other=>other!==sock&&!other.closed&&other.phong===ph&&other.ten===sock.ten);
    if (sock.ten&&!another) {
      ph.tv.delete(sock.ten);
      if (ph.chu === sock.ten) ph.chu = [...ph.tv.keys()][0] || "";
    }
    sock.phong = null;
    if (!ph.tv.size) {
      if (ph.dangChay) clearInterval(ph.dangChay);
      ph.dangChay=null;
      if(this.phongVD.get(ph.khoa)===ph) this.phongVD.delete(ph.khoa);
    }
  },

  goiPVD(ph,sock) {
    ph.gio = Date.now();
    const channel=sock&&vdChannel(ph,sock);
    return { v:2,epoch:ph.vdId,stream:channel?.id||null,id: ph.id, cap: ph.cap, bai: ph.bai, bd: ph.bd, dot: ph.dot, ai: ph.dot, tong: ph.tong, han: ph.han,
             sinh: ph.sinh, ket: ph.ket, giet: ph.giet, sv: ph.sv, chu: ph.chu,
             tv: [...ph.tv.entries()], hp: [...ph.hp.entries()], dan: ph.dan, ack: channel?.seq||0,
             gio: ph.gio, q: ph.q,
             ...(ph.optionProfile ? {optionControl:[...ph.optionControl.entries()]} : {}),
             vt: [...ph.vt.entries()].map(([u, v]) => [u, v.x, v.y, v.i | 0]) };
  },

  phatVD(ph) {
    for (const sock of this.socks) if (sock.phong === ph) {
      try { sendVD(this,sock,JSON.stringify({ t: "vd", p:this.goiPVD(ph,sock) })); } catch {}
    }
  },

  qaWaveVD(sock, m) {
    const ph = sock.phong;
    if (!ph?.optionProfile || sock.tk !== this.env.STAGING_COMBAT_QA_ACCOUNT ||
        ph.khoa !== `${KHOA_VD}-u${sock.uid}` || ![11,12].includes(m.wave)) return;
    ph.dot = m.wave;
    ph.cd.clear();
    this.taoDotVD(ph);
    this.phatVD(ph);
  },

  satThuongVD(sock, m) {
    const ph = sock.phong; if (!ph || ph.ket) return;
    if(!validVdEnvelope(ph,sock,m)||!Number.isSafeInteger(m.s)||m.s<=0)return;
    const channel=vdChannel(ph,sock);
    if(m.s<=channel.seq){sendVD(this,sock,JSON.stringify({t:'vd',p:this.goiPVD(ph,sock)}));return;}
    const now=Date.now();
    if(this.hetGioVD(ph,now)||now<Math.max(Number(ph.bd),Number(ph.sinh)))return;
    let changed=false;
    for (const r of (Array.isArray(m.d) ? m.d.slice(0, GH.phong.donMoiThongDiep) : [])) {
      if(!Array.isArray(r))continue;
      const uid = Number(r[0]) | 0;
      const cur = ph.hp.get(uid);
      if (cur == null || cur <= 0) continue;
      const mucTieu = ph.q.find((x) => x[0] === uid);
      // sát thương do MÁY CHỦ tính (sock.chiso + mã chiêu + crit); số client gửi chỉ để so cảnh báo
      const that = satThuongPvp(sock, r[2], r[3]);
      if (chieuChuaHoc(sock, r[2], this.env)) continue;   // chiêu chưa học: bỏ đòn
      if (boDonLech(this.env, sock, Number(r[1]) || 0, that)) continue;
      const dmg = gioiHanSatThuong(this.env, sock, that || Number(r[1]) || 0, mucTieu ? mucTieu[5] : 0, uid);
      if (dmg <= 0) continue;
      ph.hp.set(uid, Math.max(0, cur - dmg));
      changed=true;
      if (ph.optionProfile && cur > dmg && sock.tk === this.env.STAGING_COMBAT_QA_ACCOUNT) {
        const control = ph.optionControl.get(uid) || {};
        applyRoomControl(control, ph.optionProfile, sock.chiso, r[2] ? QA_SKILL : null);
        ph.optionControl.set(uid, control);
      }
      ph.dan = [[uid, [...ph.tv.keys()].indexOf(sock.ten)]];
    }
    // Finalize before acknowledging the killing hit. A timer delayed past the
    // deadline must not turn an accepted on-time kill into a partial reward.
    if(changed)this.haDotVD(ph,now);
    channel.seq=m.s;
    this.phatVD(ph);
  },

  viTriVD(sock, m) {
    const ph = sock.phong; if (!ph) return;
    if(!validVdEnvelope(ph,sock,m)||sock.ten!==ph.chu)return;
    if(this.hetGioVD(ph))return;
    const ids=new Set(ph.q.map(r=>r[0]));
    for (const r of (Array.isArray(m.q)?m.q.slice(0,ph.q.length):[])){
      if(!Array.isArray(r)||!ids.has(r[0])||!Number.isSafeInteger(r[1])||!Number.isSafeInteger(r[2])||!Number.isInteger(r[3])||r[3]<-1||r[3]>=ph.tv.size)continue;
      ph.vt.set(r[0],{x:r[1],y:r[2],i:r[3]});
    }
    const out = [...ph.vt.entries()].map(([u, v]) => [u, v.x, v.y, v.i | 0]);
    for (const s2 of this.socks) if (s2.phong === ph && s2 !== sock) {
      try { sendVD(this,s2,JSON.stringify({ t: "vdh", q: out })); } catch {}
    }
  },

  hetGioVD(ph,now=Date.now()) {
    if(ph.ket)return true;
    const bd=Number(ph.bd),han=Number(ph.han),end=bd+han*1000;
    if(!Number.isFinite(bd)||bd<=0||!Number.isFinite(han)||han<=0||!Number.isFinite(end)||now>=end){
      ph.ket={hetGio:1};ph.ketLuc=Number.isFinite(end)&&end>0?end:now;this.phatVD(ph);return true;
    }
    return false;
  },

  haDotVD(ph,now=Date.now()) {
    if(ph.ket||now<Math.max(Number(ph.bd),Number(ph.sinh))||now>=Number(ph.bd)+Number(ph.han)*1000)return false;
    if(!ph.q.length||!ph.q.every(r=>ph.hp.has(r[0])&&ph.hp.get(r[0])<=0))return false;
    ph.giet=Math.min(ph.tong,(ph.giet|0)+1);
    if(ph.dot>=ph.tong){ph.ket={xong:1};ph.ketLuc=now;ph.veSau=30;return true;}
    ph.dot+=1;this.taoDotVD(ph);return true;
  },

  tickVD(ph) {
    if (!ph.tv.size) { if (ph.dangChay) clearInterval(ph.dangChay); ph.dangChay=null; return; }
    if (ph.ket) {
      if (Date.now() - (ph.ketLuc || 0) > 60000) { if (ph.dangChay) clearInterval(ph.dangChay); ph.dangChay=null; if(this.phongVD.get(ph.khoa)===ph)this.phongVD.delete(ph.khoa); }
      return;
    }
    const now=Date.now();if(this.hetGioVD(ph,now))return;
    this.haDotVD(ph,now);
    this.chieuBoss(ph,now);
    this.phatVD(ph);
  },

  // vị trí gần đúng của người chơi trong phòng: điểm cuối quỹ đạo client gửi kèm nhịp (s.tr = [[ms, x, y, …], …])
  viTriNguoiVD(ten) {
    const v = this.nguoi.get(ten), tr = v && v.s && Array.isArray(v.s.tr) ? v.s.tr[v.s.tr.length - 1] : null;
    return tr && Number.isFinite(tr[1]) && Number.isFinite(tr[2]) ? [tr[1], tr[2]] : null;
  },

  // boss Nộ (đám 11) và Lương Mi Nhi (đám 12) ra chiêu vùng theo chu kỳ
  chieuBoss(ph,bay=Date.now()) {
    if(this.hetGioVD(ph,bay)||bay<Number(ph.bd))return;
    if (bay < ph.sinh || ph.ket || (ph.dot !== 11 && ph.dot !== 12)) return;
    const song = ph.q.filter((r) => r[8] && (ph.hp.get(r[0]) || 0) > 0);
    const ngDs = [...ph.tv.keys()].map((t) => [t, this.viTriNguoiVD(t)]).filter((x) => x[1]);
    const out = [];
    for (const r of song) {
      const uid = r[0], he = r[3] | 0, dmax = r[10] || 5000;
      const chu = ph.vt.get(uid), boss = chu ? [chu.x, chu.y] : [r[6], r[7]];
      let sk;
      if (ph.dot === 11) sk = CHIEU_HE[he] || CHIEU_HE[0];
      else sk = CHIEU_CUOI[(ph.xoay | 0) % CHIEU_CUOI.length];
      const control = ph.optionControl?.get(uid);
      if (bay < (ph.cd.get(uid) || ph.sinh + 3000)) continue;
      if (bay < Math.max(control?.hurtUntil || 0, control?.stunUntil || 0)) {
        if (ph.optionProfile) for (const sock of this.socks) {
          if (sock.phong === ph && sock.tk === this.env.STAGING_COMBAT_QA_ACCOUNT)
            sendVD(this,sock,JSON.stringify({t:"vdQaBlocked", wave:ph.dot, uid, at:bay, ...control}));
        }
        continue;
      }
      ph.cd.set(uid, bay + sk.cd * 1000);
      if (ph.dot === 12) ph.xoay = (ph.xoay | 0) + 1;
      const no = ph.dot === 12 && bay - ph.sinh > CUOI_CUONG_NO_S * 1000 ? 1.5 : 1;
      const v = Math.round(dmax * sk.mul * no);
      const so = sk.so || 1;
      for (let i = 0; i < so; i++) {
        let tam = boss;
        if (sk.tam === "nguoi" && ngDs.length) tam = ngDs[Math.floor(Math.random() * ngDs.length)][1];
        out.push([sk.ten, Math.round(tam[0]), Math.round(tam[1]), sk.r, v, sk.tre, Math.min(27, sk.cg || 0), Math.min(54, sk.cm || 0), r[4]]);
      }
    }
    if (!out.length) return;
    const msg = JSON.stringify({ t: "vdc", c: out });
    for (const sock of this.socks) if (sock.phong === ph) { try { sendVD(this,sock,msg); } catch {} }
  },

  // HTTP "ra" hỏi kết quả phòng của mình để tính thưởng: { co, xong, giet, tong }
  ketQuaVD(b) {
    const member=this.vdMembers?.get(b.uid+':'+b.slot);
    if(!member || member.characterId!==b.characterId || member.run!==b.run) return {co:0};
    const ph=member.ph;
    if(ph.khoa!==b.phong) return {co:0};
    this.hetGioVD(ph);
    return { co: 1, xong: ph.ket && ph.ket.xong ? 1 : 0, giet: ph.giet | 0, tong: ph.tong | 0 };
  },
};
