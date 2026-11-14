// Quái chung (đánh chung cả bãi) — LỚP 1 (11/11/2026): chủ bãi vẫn sinh quái trên máy mình rồi báo
// `qcSinh {ds}`; MÁY CHỦ giữ danh sách + máu, nhận sát thương `qcd`, tự trừ máu và chia EXP theo %
// sát thương (`qcKq`). Chưa chuyển AI/vị trí về máy chủ (client vẫn di chuyển quái).
//
// Giao thức client đã có (quaichung.js):
//   qcVao {s}          -> xin đủ trạng thái
//   qcSinh {ds}        -> ds = [[tpl, lvl, series, hpMax, x, y, boss, ta], …]
//   qcBo {u}           -> bỏ quái
//   qcd {d: [[u, dmg]], …} -> sát thương từng người
//   nhận: {t:"qc", p:{bai, gio, sv, q:[[u,tpl,lvl,se,hpMax,x,y,boss,ta],…], hp:[[u,hp],…]}}
//         {t:"qcKq", kn, tin} khi hạ được quái
import {reserveQcCombat} from '../qc-combat-authority.js';
const RESERVED=Symbol('server-combat-reservation');
import EXP_TABLE from "../exp-table.json";
import NPC_SERIES from "../npc-series.json";
import BAI_CAP from "../bai-cap.json";
import {capQuaiNguon,chonCapQuaiNguon,capQuaiRegion} from '../map-native-levels.js';
import {nativeSpawnKey,sinhQuaiNguon,capHeQuaiHopLe} from '../native-spawns.js';
import { GH, canhBao } from "../gioihan.js";
import { satThuongPvp } from "../pvp.js";
import { mauQuai } from "../mobhp.js";
import {queueRoomRewards} from '../room-rewards.js';
import {ROOM_REWARD_LIMITS} from '../room-reward-budget.js';
import PROFILES from '../quai-chung-config.json';
import {rollNativeElite} from '../native-elite-spawns.js';
import {initEliteSlots,freeEliteSlot,releaseEliteSlot} from './qc-elite-slots.js';
import {sendQc} from './qc-storage.js';
import {hasQcLootTable,canQueueQcLoot,makeQcLoot,newQcLootGrant,readQcLoot} from '../qc-loot.js';

const need = (lvl) => Number(EXP_TABLE[Math.min(Math.max(1, lvl) - 1, EXP_TABLE.length - 1)]) || 1e9;
const rewardOwner=s=>({uid:s.uid,o:s.o,lvl:s.lvl,characterId:s.characterId,...(Number.isInteger(s.lootLuck)&&s.lootLuck>=0&&s.lootLuck<=255?{luck:s.lootLuck,luckVersion:s.lootVersion||0}:{})});

// Combat credit belongs to a character, never to a transport connection.
function choDon(ph, q, sock, u) {
  if (!Number.isInteger(sock.uid) || sock.uid <= 0 || !Number.isInteger(sock.o ?? 0) || (sock.o ?? 0) < 0 || (sock.o ?? 0) > 2) return false;
  const P = GH.qc, key = sock.uid + ':' + (sock.o ?? 0), wall = Date.now();
  const actors = ph.qcDon || (ph.qcDon = new Map());
  let actor = actors.get(key);
  if (!actor) {
    for (const [k, v] of actors) if (wall - v.t >= P.nganSachMs) actors.delete(k);
    // Do not evict live budgets: a reconnect/rotation must not mint a new burst.
    if (actors.size >= P.nguoiToiDa) return false;
    actor = { t: wall, tok: P.donTongBung, targets: new Map() };
    actors.set(key, actor);
  }
  const now = Math.max(wall, actor.t);
  actor.tok = Math.min(P.donTongBung, actor.tok + (now - actor.t) / 1000 * P.donTongGiay);
  actor.t = now;
  let target = actor.targets.get(u);
  if (!target) {
    for (const id of actor.targets.keys()) if (!q.mobs.has(id)) actor.targets.delete(id);
    if (actor.targets.size >= P.toiDa) return false;
    target = { t: now, tok: P.donMucBung };
    actor.targets.set(u, target);
  }
  target.tok = Math.min(P.donMucBung, target.tok + (now - target.t) / 1000 * P.donMucGiay);
  target.t = now;
  if (actor.tok < 1 || target.tok < 1) return false;
  actor.tok--; target.tok--;
  return true;
}

export const QUAI_CHUNG = {
  lay(ph, zone) {
    let q = ph.qc && ph.qc.get(zone);
    if (!q) { q = { seq: 0, mobs: new Map(), t: Date.now() }; (ph.qc || (ph.qc = new Map())).set(zone, q); }
    const profile = PROFILES.zones[zone], cap = BAI_CAP.bai[zone];
    const regionLevels=capQuaiRegion(zone);
    const stamp = `${NPC_SERIES.sha256}:${cap ? cap.join(",") : "web"}:${JSON.stringify(regionLevels)}:${nativeSpawnKey(zone)}`;
    if (profile && q.nativeSpawnStamp !== stamp) {
      const allowed = new Set([...profile.normal, profile.boss]); let removed = false;
      for (const [id, mob] of q.mobs) {
        if (!allowed.has(mob.tpl)) continue;
        const series = NPC_SERIES.values[mob.tpl];
        const nativeValid=capHeQuaiHopLe(zone,mob.tpl,mob.lvl,mob.se);
        const badSeries = nativeValid!==null ? !nativeValid : !Number.isInteger(series) || (series >= 0 ? mob.se !== series : !Number.isInteger(mob.se) || mob.se < 0 || mob.se > 4);
        const nativeLevel=capQuaiNguon(zone,mob.tpl,mob.lvl,mob.boss?1:0);
        const badLevel = nativeLevel!==null ? mob.lvl!==nativeLevel : cap && (!Number.isInteger(mob.lvl) || mob.lvl < cap[0] || mob.lvl > cap[1]);
        if (!badSeries && !badLevel) continue;
        q.mobs.delete(id); removed = true;
        // Quái cũ bị dọn không phải một lần hạ thủ lĩnh; giữ quyền sinh lại.
        if (mob.boss && mob.tpl === profile.boss) q.bossCredit = (q.bossCredit || 0) + profile.bossEvery;
      }
      if (removed) q.seq++;
      q.nativeSpawnStamp = stamp;
    }
    initEliteSlots(q);
    return q;
  },

  // trạng thái gửi client (đủ danh sách; số quái ít nên không cần bản vá)
  trangThai(q, zone) {
    const now = Date.now();
    return {
      bai: zone, gio: now, sv: q.seq, chu: q.chu || "",
      // `cap` = số quái chủ bãi phải duy trì. Thiếu trường này thì client tính `thieu = min(4, cap - số đang có)`
      // = NaN ⇒ KHÔNG BAO GIỜ sinh quái (lỗi 11/11: quái chung bật được nhưng 0 con).
      cap: Number(GH.qc.cap) || 8,
      q: [...q.mobs.values()].map((m) => [m.u, m.tpl, m.lvl, m.se, m.hpMax, m.x, m.y, m.boss ? 1 : 0, m.ta ? 1 : 0]),
      hp: [...q.mobs.values()].map((m) => [m.u, Math.max(0, Math.round(m.hp))]),
    };
  },

  gui(ph, zone) {
    const q = this.lay(ph, zone), p = this.trangThai(q, zone);
    for (const s of ph.socks) {
      if ((s.zone | 0) !== (zone | 0) || !s.ws) continue;
      try { sendQc(ph,s,JSON.stringify({ t: "qc", p })); } catch { /* kết nối đã đóng */ }
    }
  },

  vao(ph, sock, zone) {
    if(!sock||sock.closed||!sock.ten||(sock.zone|0)!==(zone|0))return;
    const q = this.lay(ph, zone);
    // CHỦ BÃI: client chỉ sinh quái khi `p.chu === tên nhân vật` (quaichung.js laChu). Trước đây server
    // không có trường này ⇒ không ai là chủ bãi ⇒ bãi chung luôn 0 quái.
    if (!q.chu) q.chu = sock.ten || "";
    try { sendQc(ph,sock,JSON.stringify({ t: "qc", p: this.trangThai(q, zone) })); } catch { /* đóng */ }
  },
  roi(ph, sock, zone) {
    const q = ph.qc && ph.qc.get(zone);
    if (q && sock.ten && q.chu === sock.ten) q.chu = "";
  },

  laChu(ph, zone, sock) {
    const q = ph.qc && ph.qc.get(zone);
    return !!sock && !sock.closed && !!sock.ten && (sock.zone | 0) === (zone | 0) && q?.chu === sock.ten;
  },

  sinh(ph, zone, ds, sock) {
    if (!this.laChu(ph, zone, sock)) return;
    const q = this.lay(ph, zone);
    const profile = PROFILES.zones[zone];
    if (!profile || !Array.isArray(ds)) return;
    const cap = BAI_CAP.bai[zone] || [profile.level, profile.level];
    for (const r of ds.slice(0, 12)) {
      if (!Array.isArray(r) || q.mobs.size >= (GH.qc.toiDa || 60)) continue;
      const tpl = Number(r[0]);
      const x = Number(r[4]), y = Number(r[5]);
      if (!Number.isInteger(tpl) || !Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1000000 || Math.abs(y) > 1000000) continue;
      const templateSeries = NPC_SERIES.values[tpl];
      if (!Number.isInteger(templateSeries) || templateSeries < -1 || templateSeries > 4) continue;

      const boss = r[6] ? 1 : 0;
      // The client cannot request an elite; the server rolls once per durable slot.
      if (r[7]) continue;
      if (boss) {
        if (tpl !== profile.boss || (q.bossCredit || 0) < profile.bossEvery || [...q.mobs.values()].some(m => m.boss)) continue;
      } else if (!profile.normal.includes(tpl) || [...q.mobs.values()].filter(m => !m.boss).length >= (GH.qc.cap || 8)) continue;
      const native=sinhQuaiNguon(zone,tpl),lvl=native?.level??chonCapQuaiNguon(zone,tpl)??(cap[0]===cap[1]?cap[0]:cap[0]+Math.floor(Math.random()*(cap[1]-cap[0]+1)));
      const se = native?.series ?? (templateSeries < 0 ? Math.floor(Math.random() * 5) : templateSeries);
      const baseHp=mauQuai(tpl,se,lvl);
      if(!Number.isFinite(baseHp)||baseHp<=0)continue;
      const eliteSlot=boss?-1:freeEliteSlot(q);
      if(!boss&&eliteSlot<0)continue;
      const ta=boss?0:q.eliteSlots[eliteSlot]??rollNativeElite(zone);
      // Client level, HP and reward flags never define server difficulty.
      const goc = Math.max(1, baseHp) * (GH.qc.heSoMau || 10) * (boss ? 6 : ta ? 2 : 1);
      const hpMax = Math.max(1, Math.min(5_000_000, goc));
      if (boss) q.bossCredit -= profile.bossEvery;
      else q.eliteSlots[eliteSlot]=ta;
      q.mobs.set(++q.seq, { u: q.seq, tpl, lvl, se, hpMax, hp: hpMax,
        x: Number(r[4]) | 0, y: Number(r[5]) | 0, boss, ta, ...(!boss?{eliteSlot}:{}), dmg: new Map() });
    }
    this.gui(ph, zone);
  },

  bo(ph, zone, ds, sock) {
    if (!this.laChu(ph, zone, sock)) return;
    const q = this.lay(ph, zone);
    if (!Array.isArray(ds)) return;
    for (const u of ds.slice(0, 60)){const id=Number(u)|0;if(!q.mobs.get(id)?.ta)q.mobs.delete(id);}
    this.gui(ph, zone);
  },

  async damReserved(ph,sock,zone,m){
    if(!sock||sock.closed||!sock.ten||sock.zone!==zone||!Array.isArray(m?.d))return;
    const identity={uid:sock.uid,o:sock.o,characterId:sock.characterId,zone:sock.zone},q=this.lay(ph,zone),targets=[],seen=new Set(),account=sock.tk||sock.ten;
    for(const r of m.d.slice(0,80)){
      if(!Array.isArray(r))continue;const u=Number(r[0])|0,it=q.mobs.get(u),owner=it?.rewardOwners?.get(account);
      if(u<=0||seen.has(u)||!it||it.hp<=0||!(Number(r[1])>0)||owner&&(owner.o!==sock.o||owner.uid&&owner.uid!==sock.uid||owner.characterId&&owner.characterId!==sock.characterId)||!it.dmg.has(account)&&it.dmg.size>=ROOM_REWARD_LIMITS.accounts)continue;
      seen.add(u);targets.push(u);if(targets.length>=64)break;
    }
    if(!targets.length)return;
    const reservation=await reserveQcCombat(ph,sock,zone,targets);
    if(!reservation||sock.closed||Object.keys(identity).some(k=>sock[k]!==identity[k]))return;
    sock.lootLuck=reservation.luck;sock.lootVersion=reservation.version;sock.lvl=reservation.level;
    return this.dam(ph,sock,zone,m,{[RESERVED]:true,allowed:new Set(reservation.accepted),damage:reservation.damage});
  },
  dam(ph, sock, zone, m, reservation) {
    if (!sock || sock.closed || !sock.ten || (sock.zone | 0) !== (zone | 0) || !Array.isArray(m?.d)) return;
    if(ph.env?.PRIVATE_FARM_V2==='1'&&!reservation?.[RESERVED])return this.damReserved(ph,sock,zone,m);
    const q = this.lay(ph, zone);
    const toiDa = reservation?.[RESERVED]?reservation.damage:satThuongPvp(sock, "", 0);
    if (!Number.isFinite(toiDa) || toiDa <= 0) return;
    let chet = [];
    const seen = new Set();
    for (const r of m.d.slice(0, 80)) {
      if (!Array.isArray(r)) continue;
      const u = Number(r[0]) | 0, khai = Math.max(0, Math.min(5_000_000, Number(r[1]) || 0));
      if (seen.has(u)) continue;
      seen.add(u);
      const it = q.mobs.get(u);
      if (!it || it.hp <= 0 || !(khai > 0)) continue;
      const account=sock.tk||sock.ten,owner=it.rewardOwners?.get(account);
      if(owner&&(owner.o!==sock.o||(owner.uid&&owner.uid!==sock.uid)||(owner.characterId&&owner.characterId!==sock.characterId))) continue;
      if(!it.dmg.has(account)&&it.dmg.size>=ROOM_REWARD_LIMITS.accounts)continue;
      if (reservation?.[RESERVED]?!reservation.allowed.has(u):!choDon(ph,q,sock,u))continue;
      // SÁT THƯƠNG DO MÁY CHỦ TÍNH (như PvP/Phong Hỏa/Tống Kim): số client khai chỉ để cảnh báo,
      // không dùng để trừ máu — trước đây `min(khai, toiDa)` nên client khai 1 là chỉ mất 1 máu.
      if (khai > toiDa * GH.pvp.lechBoDon) canhBao(ph.env, sock.ten, "qc-dmg", `khai ${Math.round(khai)} > ${Math.round(toiDa)}`);
      const nhan = Math.min(it.hp, toiDa);
      if(nhan>=it.hp) {
        const projected={...it,dmg:new Map(it.dmg),rewardOwners:new Map(it.rewardOwners||[])};
        projected.dmg.set(account,(projected.dmg.get(account)||0)+nhan);
        projected.rewardOwners.set(account,rewardOwner(sock));
        if(!this.thuong(ph,sock,zone,projected))continue;
      }
      it.hp = Math.max(0, it.hp - nhan);
      // khoá theo TÀI KHOẢN (WS có X-Tk) để khớp `ten` của nhịp (nd.ten) — trước đây ghi theo tên nhân vật
      // nên `qcCho` nằm dưới khoá khác và EXP không bao giờ tới người chơi.
      const khoa = sock.tk || sock.ten;
      (it.rewardOwners||(it.rewardOwners=new Map())).set(khoa,rewardOwner(sock));
      it.dmg.set(khoa, (it.dmg.get(khoa) || 0) + nhan);
      if (it.hp <= 0) chet.push(it);
    }
    for (const it of chet) {
      releaseEliteSlot(q,it);
      q.mobs.delete(it.u);
      if (!it.boss) q.bossCredit = (q.bossCredit || 0) + 1;
    }
    if ((m.d || []).length) this.gui(ph, zone);
  },

  // chia EXP theo % sát thương; người hạ nhận thêm 10% — thưởng đi kèm NHỊP (client đọc j.qcKq)
  thuong(ph, sock, zone, it) {
    const tong = [...it.dmg.values()].reduce((a, v) => a + v, 0) || 1;
    const ds = [...it.dmg.entries()].sort((x, y) => y[1] - x[1]);
    // One draw per committed death, never one draw per EXP contributor.
    const winner=ds[0]?.[0],owner=it.rewardOwners?.get(winner);
    let luck=owner?.luck,luckVersion=owner?.luckVersion||0;
    for(const s of ph.socks)if((s.tk||s.ten)===winner&&s.uid===owner?.uid&&s.o===owner?.o&&s.characterId===owner?.characterId&&!s.closed&&Number.isInteger(s.lootLuck)&&(s.lootVersion||0)>=luckVersion){luck=s.lootLuck;luckVersion=s.lootVersion||0;}
    const lootEligible=hasQcLootTable(zone,it.tpl)&&Number.isSafeInteger(owner?.uid)&&owner.uid>0&&Number.isSafeInteger(owner?.characterId)&&owner.characterId>0&&Number.isInteger(owner?.o)&&owner.o>=0&&owner.o<=2&&Number.isInteger(luck)&&luck>=0&&luck<=255;
    // Reserve the worst-case per-death row BEFORE any draw or EXP mutation.
    if(lootEligible&&!canQueueQcLoot(ph))return false;
    const awards=[];
    for (const [ten, d] of ds) {
      const owner=it.rewardOwners?.get(ten);
      const s = [...ph.socks].find((x) => (x.tk || x.ten) === ten && (x.zone | 0) === (zone | 0) && (!owner||(x.o===owner.o&&(!owner.characterId||x.characterId===owner.characterId))));
      const lv = Math.max(1, Number(s?.lvl||owner?.lvl) || 1);
      const pct = d / tong, kn = Math.max(1, Math.round((need(lv) / 1200) * (it.boss ? 6 : it.ta ? 2 : 1) * (0.5 + pct)));
      awards.push({account:ten,owner:it.rewardOwners?.get(ten)||s,kind:'qcKq',zone,kn,tin:[`Quái chung: +${kn} điểm kinh nghiệm (${Math.round(pct * 100)}% sát thương).`]});
    }
    if(!queueRoomRewards(ph,'qcCho',awards))return false;
    if(lootEligible){
      const seed=crypto.getRandomValues(new Uint32Array(1))[0],metadata=makeQcLoot(it,zone,luck,seed);
      if(metadata){const result=readQcLoot(metadata);if(result.money||result.items.length){const grant=newQcLootGrant(winner,owner,zone,metadata);(ph.qcDrops||(ph.qcDrops=new Map())).set(grant.id,grant);}}
    }
    return true;
  },
};
