// Trạng thái NPC do máy chủ giữ; mốc online được cập nhật theo response nhịp.
export function npcLuckView(hero) {
  const state = hero?.npcStates?.[441];
  const online = Number(hero?.npcOnlineSeconds ?? hero?.srv?.totalOnlineSeconds) || 0;
  const remaining = Math.max(0, Math.ceil((Number(state?.untilOnline) || 0) - online));
  return state?.level === 1 && remaining > 0 ? { remaining, value: Number(state.value) || 0 } : null;
}
