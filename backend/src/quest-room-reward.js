import TIEU from './tieu-ky-nhi.json';

export const TIEU_KY_NHI_REWARD='tieuKyNhi';
export const isQuestRoomReward=grant=>grant.kind===TIEU_KY_NHI_REWARD&&grant.zone===TIEU.map&&grant.kn===0;
export const validRoomRewardExp=grant=>Number.isSafeInteger(grant.kn)&&
  (grant.kind===TIEU_KY_NHI_REWARD?isQuestRoomReward(grant):grant.kind==='qcLoot'?grant.kn===0&&Number.isInteger(grant.zone)&&grant.zone>=0&&grant.zone<100000:grant.kn>0);

// Called only for a persisted server death receipt, never for client kill data.
// The source callback changes the task and displays a message; it creates no item.
export function applyQuestRoomReward(hero,grant) {
  if(!isQuestRoomReward(grant))throw Error('invalid-room-quest-reward');
  if(Number(hero.taskPc?.[TIEU.task])!==TIEU.before)return null;
  hero.taskPc={...hero.taskPc,[TIEU.task]:TIEU.after};
  return [TIEU.message];
}
