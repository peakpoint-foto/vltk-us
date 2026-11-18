// jiaoyutasknpc Uworld1000_luck2 + tianshanyulu.lua:441,lvl1,+10,
//64800frames/18FPS. AddSkillState mode1 lưu thời gian còn lại khi offline.
import { ONL } from "./thongke.js";
import { soKich, coTacDung } from "../../src/game/itemdb.js";
import VD from "./vat-dung.json";
export const NPC_LUCK = { id: 441, level: 1, value: 10, frames: 64800, seconds: 3600 };
export function npcLuck(hero, advance = 0) {
  const state = hero.npcStates?.[NPC_LUCK.id];
  const online = (Number(hero.srv?.totalOnlineSeconds) || 0) + Math.max(0, Math.min(ONL.giayNhipToiDa, Number(advance) || 0));
  return state?.level === NPC_LUCK.level && Number.isFinite(state.untilOnline) && online < state.untilOnline ? NPC_LUCK.value : 0;
}
export function grantNpcLuck(hero) {
  hero.npcStates = { ...(hero.npcStates || {}), [NPC_LUCK.id]: { level: NPC_LUCK.level,
    value: NPC_LUCK.value, untilOnline: (Number(hero.srv?.totalOnlineSeconds) || 0) + NPC_LUCK.seconds } };
}
export function clearNpcLuck(hero) {
  if (hero.npcStates) delete hero.npcStates[NPC_LUCK.id];
}
export const npcStateView = (hero) => ({ npcStates: hero.npcStates || {}, npcOnlineSeconds: Number(hero.srv?.totalOnlineSeconds) || 0 });
export function dropLuck(hero, advance = 0) {
  let luck = npcLuck(hero, advance);
  // Thiên Sơn Bảo Lộ (+10) / Quế Hoa Tửu (+20): trạng thái vật phẩm (K1), hạn ở hero.srv.buffHet
  const nowMs = Date.now(), het = hero.srv && typeof hero.srv.buffHet === "object" && hero.srv.buffHet ? hero.srv.buffHet : {};
  let mayMan = 0;
  for (const [id, t] of Object.entries(het)) { const T = VD.buff[id]; if (T && Number(T.mayMan) > 0 && Number(t) > nowMs) mayMan = Math.max(mayMan, Number(T.mayMan)); }
  luck += mayMan;
  for (const [slot, it] of Object.entries(hero.equip || {})) {
    if (!it || it.ben === 0) continue;
    const active = soKich(hero, slot, it);
    for (const [index, [key, value]] of (it.d || []).entries()) {
      if (key === "lucky_v" && coTacDung(index, active) && Number.isFinite(value)) luck += value;
    }
  }
  return Math.max(0, Math.trunc(luck));
}
