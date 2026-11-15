// Quái Cảnh (mcv) — MÔ HÌNH TỐI THIỂU (11/11/2026). Không có dữ liệu gốc trong repo, nên dựng theo
// chỉ dẫn: mẫu quái từ boss-tg.json, toạ độ từ san-nhim.json (bãi 53), máu = mob-hp × GH.qc.heSoMau.
// Client chỉ nhận trạng thái `mcv` và gửi sát thương; thưởng EXP do máy chủ tự cộng (client không có UI thưởng).
import CHO from "../san-nhim.json";
import { GH, canhBao } from "../gioihan.js";
import { satThuongPvp } from "../pvp.js";
import { mauQuai } from "../mobhp.js";
import {queueRoomReward} from '../room-rewards.js';
import {periodKeyVN} from '../realm-policy.js';
import {sealRoomRewardSnapshot,takeRoomRewardNotice,ROOM_REWARD_LIMITS} from '../room-reward-budget.js';
import {takeCombatCredit} from './combat-budget.js';

const BAI = 53;
// mẫu quái thường (boss-tg chỉ dùng làm tên/phái); 588 = Bôn Lôi ở Lâm Du Quan
const TPL = { tpl: 588, he: 0 };

export const QUAI_CANH = {
  lay(ph) {
    if (!ph.mcv) ph.mcv = { u: 0, v: 0, ds: new Map(), seq: 0, het: 0 };
    return ph.mcv;
  },
  // Legacy D1 import/export only. Live mutations commit through qcEvent.
  async nap(ph) {
      if(ph.mcvImported)return;
      const DB = ph.env && ph.env.DB;
      if (!DB) throw Error('mcv-legacy-db');
      const row = await DB.prepare("SELECT data FROM mcv WHERE zone = ?").bind(BAI).first();
      if (!row) return;
      if(typeof row.data!=='string'||!row.data)throw Error('mcv-legacy-shape');
      const v = JSON.parse(row.data);
      if(!v||typeof v!=='object'||!Array.isArray(v.ds)||(v.cho!==undefined&&!Array.isArray(v.cho)))throw Error('mcv-legacy-shape');
      if(v.ds.length>GH.mcv.soCon||(v.cho?.length||0)>ROOM_REWARD_LIMITS.accounts)throw Error('mcv-legacy-budget');
      for(const key of ['u','v','seq','het'])if(v[key]!==undefined&&(!Number.isSafeInteger(v[key])||v[key]<0))throw Error('mcv-legacy-meta');
      const ids=new Set();
      for(const m of v.ds){
        if(!m||!Number.isSafeInteger(m.u)||m.u<=0||ids.has(m.u)||m.bai!==BAI||!Number.isFinite(m.x)||!Number.isFinite(m.y)||!Number.isFinite(m.mau)||!Number.isFinite(m.mauMax)||m.mauMax<=0||m.mau<0||m.mau>m.mauMax||(m.hoi!==0&&m.hoi!==1)||(m.mau===0)!==(m.hoi===1)||!Array.isArray(m.nhan)||m.nhan.length>ROOM_REWARD_LIMITS.accounts)throw Error('mcv-legacy-mob');
        ids.add(m.u);
        const contributors=new Set();
        for(const pair of m.nhan){if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!pair[0]||pair[0].length>64||contributors.has(pair[0])||!Number.isFinite(pair[1])||pair[1]<0)throw Error('mcv-legacy-contribution');contributors.add(pair[0]);}
      }
      const accounts=new Set();for(const pair of v.cho||[]){
        if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!pair[0]||pair[0].length>64||accounts.has(pair[0])||!pair[1]||typeof pair[1]!=='object'||Array.isArray(pair[1]))throw Error('mcv-legacy-reward');accounts.add(pair[0]);
        const grants=pair[1]._grants;
        if(grants!==undefined&&(!Array.isArray(grants)||grants.length>ROOM_REWARD_LIMITS.pending))throw Error('mcv-legacy-budget');
        for(const g of grants||[])if(!g||g.account!==pair[0]||!Number.isSafeInteger(g.uid)||g.uid<=0||!Number.isInteger(g.slot)||g.slot<0||g.slot>2||!Number.isSafeInteger(g.characterId)||g.characterId<=0)throw Error('mcv-legacy-owner');
      }
      const state = { u: v.u || 0, v: v.v || 0, seq: v.seq || 0, het: v.het || 0,
        ds: new Map((v.ds || []).map((m) => [m.u, { ...m, nhan: new Map(m.nhan || []) }])) };
      const pending=Array.isArray(v.cho)?new Map(v.cho):new Map();
      ph.mcv=state;ph.mcvCho=pending;
      sealRoomRewardSnapshot(ph,'mcvCho');
  },
  async luu(ph) {
      const DB = ph.env && ph.env.DB;
      if (!DB) throw Error('mcv-legacy-db');
      const s = this.lay(ph);
      sealRoomRewardSnapshot(ph,'mcvCho');
      const data = JSON.stringify({ u: s.u, v: s.v, seq: s.seq, het: s.het,
        ds: [...s.ds.values()].map((m) => ({ ...m, nhan: [...m.nhan] })),
        cho: ph.mcvCho ? [...ph.mcvCho] : [] });
      await DB.prepare("INSERT INTO mcv (zone, data, sua_luc) VALUES (?, ?, datetime('now')) ON CONFLICT(zone) DO UPDATE SET data = excluded.data, sua_luc = datetime('now')").bind(BAI, data).run();
  },
  mo(ph) {
    const s = this.lay(ph), now = Date.now();
    if (s.ds.size && now < s.het) return s;
    if (ph.env) canhBao(ph.env, "mcv", "mcv-mo", `u=${s.u + 1} so=${s.ds.size} het=${s.het ? (now < s.het ? 1 : 0) : -1}`);
    s.u += 1; s.v = 0; s.seq = 0; s.ds.clear();
    s.het = now + GH.mcv.phut * 60000;
    const hp = Math.max(1, mauQuai(TPL.tpl, TPL.he, GH.mcv.cap)) * (GH.qc.heSoMau || 10);
    for (const d of ((CHO.cho || {})[String(BAI)] || []).slice(0, GH.mcv.soCon)) {
      s.ds.set(++s.seq, { u: s.seq, bai: BAI, x: Number(d[0]) | 0, y: Number(d[1]) | 0, mau: hp, mauMax: hp, nhan: new Map(), hoi: 0 });
    }
    return s;
  },
  bao(ph, ten) {
    const s = this.lay(ph);
    return {
      bai: BAI, ket: 0,
      v: ++s.v, ten: "Quái cảnh", tpl: TPL.tpl, lv: GH.mcv.cap, thay: 600,
      ds: [...s.ds.values()].map((m) => [m.u, m.bai, m.x, m.y, Math.max(0, Math.round(m.mau)), m.mauMax, m.nhan.get(ten) || 0, m.hoi, 0]),
    };
  },
  async dam(ph, sock, m) {
    if(!sock||sock.closed||(sock.zone|0)!==BAI) return;
    this.mo(ph);   // bảo đảm có đợt quái cảnh (WS có thể tới trước nhịp đầu)
    const s = this.lay(ph), it = s.ds.get(Number(m.u) | 0);
    const khoa = sock.tk || sock.ten;   // khoá theo TÀI KHOẢN (WS có X-Tk), khớp với nhịp (nd.ten)
    if (!it || it.hoi) return;
    if(!it.nhan.has(khoa)&&it.nhan.size>=ROOM_REWARD_LIMITS.accounts)return;
    const khai = Math.max(0, Math.min(5_000_000, Number(m.d) || 0));
    if (!(khai > 0)) return;
    const per = satThuongPvp(sock, "", 1);
    if(!Number.isFinite(per)||per<=0)return;
    if(!takeCombatCredit(ph,sock,`mcv:${s.u}:${it.u}`))return;
    const toiDa = per * GH.btg.tranBoi;
    const nhan = Math.min(khai, toiDa);
    if (khai > toiDa) canhBao(ph.env, sock.ten, "mcv-dmg", `khai ${Math.round(khai)} > ${Math.round(toiDa)}`);
    if(it.mau<=nhan&&!queueRoomReward(ph,'mcvCho',khoa,sock,'mcvKq',BAI,Math.max(1,Math.round(mauQuai(TPL.tpl,TPL.he,GH.mcv.cap)/GH.mcv.expChia)),[],{},{kills:1,week:periodKeyVN(Date.now()).week}))return;
    it.mau = Math.max(0, it.mau - nhan);
    it.nhan.set(khoa, (it.nhan.get(khoa) || 0) + nhan);
    if (it.mau <= 0) {
      it.hoi = 1;
    }
  },
  async tick(ph, ten, zone) {
    if ((Number(zone) | 0) !== BAI) return null;
    this.mo(ph);
    const out = { mcv: this.bao(ph, ten) };
    const cho = takeRoomRewardNotice(ph,'mcvCho',ten);
    if (cho) out.mcvKq = cho;
    return out;
  },
};
