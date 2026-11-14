// Săn Nhím (san-nhim.json) — MÁY CHỦ giữ đợt săn + máu + thưởng (11/11/2026).
// Trước đây backend không gửi `snh`, nên sự kiện không tồn tại (client chờ mãi) và `nst` bị bỏ qua.
//
// Dữ liệu: assets/data/san-nhim.json → cho{"37"|"53"} = [x, y, tpl, …] (positions trong bản đồ).
// Số liệu web chọn (GH.sn): 6 con/đợt ở bãi 37, cấp 60, đợt 30 phút, nghỉ 60 phút, mỗi ngày bắt 3 con,
// thưởng EXP = 1/40 nhu cầu cấp. Sát thương cắt theo chỉ số đã lưu (satThuongPvp × GH.btg.tranBoi).
import CHO from "../san-nhim.json";
import EXP_TABLE from "../exp-table.json";
import { GH, canhBao } from "../gioihan.js";
import { satThuongPvp } from "../pvp.js";
import { mauQuai } from "../mobhp.js";
import {queueRoomReward} from '../room-rewards.js';
import {takeRoomRewardNotice,ROOM_REWARD_LIMITS} from '../room-reward-budget.js';
import {validSnQuota} from './sn-quota.js';
import {takeCombatCredit} from './combat-budget.js';

const need = (lvl) => Number(EXP_TABLE[Math.min(Math.max(1, lvl) - 1, EXP_TABLE.length - 1)]) || 1e9;
const permits=new WeakMap();
function target(ph,sock,m){
  if(!sock||sock.closed||sock.zone!==37)return;
  const per=satThuongPvp(sock,"",1);if(!Number.isFinite(per)||per<=0)return;
  const khai=Math.max(0,Math.min(5_000_000,Number(m.d)||0));if(!(khai>0))return;
  const s=SAN_NHIM.mo(ph),it=s.ds.get(Number(m.u)|0),khoa=sock.tk||sock.ten;
  if(s.ket||!it||it.ai||(!it.nhan.has(khoa)&&it.nhan.size>=ROOM_REWARD_LIMITS.accounts))return;
  return {s,it,khoa,per,khai};
}
const identity=sock=>[sock.uid,sock.o,sock.characterId,sock.tk||sock.ten];

export const SAN_NHIM = {
  bai: 37,

  lay(ph) {
    if (!ph.snh) ph.snh = { u: 0, v: 0, ket: 1, dem: 0, toiDa: GH.sn.toiDa, het: 0, ds: new Map(), seq: 0 };
    if (ph.snh.dem == null) ph.snh.dem = 0;
    return ph.snh;
  },

  // mở đợt mới khi hết đợt / hết giờ nghỉ
  mo(ph) {
    const s = this.lay(ph), now = Date.now();
    if (!s.ket && now < s.het) return s;
    if (s.ket && now < (s.het || 0)) return s;
    s.u += 1; s.v = 0; s.ket = 0; s.dem = 0; s.seq = 0;
    s.het = now + GH.sn.phut * 60000;
    s.ds.clear();
    const diem = ((CHO.cho || {})[String(this.bai)] || []).slice(0, GH.sn.soCon);
    for (const d of diem) {
      const x = Number(d[0]) || 0, y = Number(d[1]) || 0;
      // MẪU QUÁI: client chỉ có mẫu Nhím số 12 trong monsters.json; id trong san-nhim.json (242, 240, 243…)
      // là id vật thể của bản đồ, KHÔNG có trong bảng quái client nên client không sinh được con nào.
      const tpl = Number(GH.sn.tpl) || 12;
      const mauMax = Math.max(1, mauQuai(tpl, 0, GH.sn.cap));
      s.ds.set(++s.seq, { u: s.seq, bai: this.bai, x, y, he: 0, mau: mauMax, mauMax, nhan: new Map(), ai: "" });
    }
    return s;
  },

  bao(ph, ten, quota) {
    const s = this.lay(ph), actors = [...s.ds.values()];
    return {
      u: s.u, v: ++s.v, ket: s.ket ? 1 : 0, dem: quota.dem, toiDa: quota.toiDa, ngay:quota.ngay, quotaDangDoiSoat:quota.doiSoat?1:0, het: s.het,
      so: actors.length, con: actors.filter(m => !m.ai && m.mau > 0).length,
      ten: "Nhím béo phì", tpl: Number(GH.sn.tpl) || 12, lv: GH.sn.cap,
      ds: actors.map((m) => [m.u, m.bai, m.x, m.y, m.he, Math.max(0, Math.round(m.mau)), m.mauMax, m.nhan.get(ten) || 0, m.ai || 0]),
    };
  },

  admit(ph,sock,m){
    if(!Number.isSafeInteger(sock?.characterId)||sock.characterId<=0)return;
    const hit=target(ph,sock,m);if(!hit||!takeCombatCredit(ph,sock,`sn:${hit.s.u}:${hit.it.u}`))return;
    const permit=Object.freeze({});
    permits.set(permit,{ph,owner:identity(sock),wave:hit.s.u,id:hit.it.u,damage:hit.khai});
    return permit;
  },

  dam(ph, sock, m, quota, permit) {
    const paid=permit&&permits.get(permit);if(permit)permits.delete(permit);
    if (!sock||sock.closed||sock.zone !== this.bai) return;
    if(!validSnQuota(quota,sock)||quota.doiSoat||quota.dem>=quota.toiDa)return;
    const hit=target(ph,sock,m);if(!hit)return;
    const {s,it,khoa,per,khai}=hit;
    // khoá theo TÀI KHOẢN (WS có X-Tk) để khớp `ten` của nhịp (nd.ten) — trước đây ghi theo tên nhân vật
    // nên thưởng nằm dưới khoá khác và không bao giờ tới nhịp (EXP không tăng).
    if(permit){
      if(!paid||paid.ph!==ph||paid.wave!==s.u||paid.id!==it.u||paid.damage!==khai||paid.owner.some((value,i)=>value!==identity(sock)[i]))return;
    }else if(!takeCombatCredit(ph,sock,`sn:${s.u}:${it.u}`))return;
    const toiDa = per * GH.btg.tranBoi;
    const nhan = Math.min(khai, toiDa);
    if (khai > toiDa) canhBao(ph.env, sock.ten, "sn-dmg", `khai ${Math.round(khai)} > ${Math.round(toiDa)}`);
    if(it.mau<=nhan) {
      const dem=quota.dem+1,kn=Math.max(1,Math.round(need(Math.max(1,Number(sock.lvl)||1))/GH.sn.expChia));
      if(!queueRoomReward(ph,'snCho',khoa,sock,'snThuong',this.bai,kn,[`Bắt được Nhím béo phì (con thứ ${dem}/${quota.toiDa} hôm nay) — +${kn} điểm kinh nghiệm.`],{dem,toiDa:quota.toiDa,ngay:quota.ngay,bai:this.bai,tenBai:'Săn Nhím'}))return;
      quota.dem=dem;
    }
    it.mau = Math.max(0, it.mau - nhan);
    it.nhan.set(khoa, (it.nhan.get(khoa) || 0) + nhan);
    if (it.mau <= 0) {
      it.ai = sock.ten;
      s.dem = (s.dem || 0) + 1;
      // hết số con/đợt -> đóng đợt, nghỉ
      if ([...s.ds.values()].every((x) => x.ai)) { s.ket = 1; s.het = Date.now() + GH.sn.nghiPhut * 60000; }
    }
  },

  // gọi mỗi nhịp của người chơi trong bãi: mở đợt, trả `snh` + thưởng chờ
  tick(ph, ten, zone, lvl, quota) {
    if ((Number(zone) | 0) !== this.bai) return null;
    if(!quota)throw Error('sn-quota-required');
    this.mo(ph);
    const out = { snh: this.bao(ph, ten, quota) };
    const cho = takeRoomRewardNotice(ph,'snCho',ten);
    if (cho) {
      out.snThuong = [{ kn: cho.kn, len: 0, mon: [], bai: this.bai, tenBai: "Săn Nhím", dem: quota.dem, toiDa: quota.toiDa, tin: cho.tin }];
    }
    return out;
  },
};
