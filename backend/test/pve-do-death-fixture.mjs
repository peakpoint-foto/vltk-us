import {solo,TABLE,handlers as awardHandlers} from './pve-calc-award-fixture.mjs';
import {nativeContributionInit} from '../src/pve-native-contribution.js';
export {TABLE};
export const CALLBACKS=['deathRegisterProcessEvent','deathCancelTrade','deathSetLastNetOperationTime','deathCmdListClear','deathAutoCast','deathClearHideState','deathSetProcessAI','deathClearProcessAI','deathPunish','deathBroadcast','deathTeamAutoCaptain','deathLeaveTeam','deathWarScript','deathOnProcess','deathSystemInfo','deathRevive','deathPk10Script'];
export function npc(index,kind=0){return{index,nativeIndex:index,generation:1,kind,playerId:0,partner:null,action:0,regionIndex:0,life:0,mana:0,stamina:0,staminaMax:80,fightMode:1,deathFrame:6,frames:[9,3],height:4,processState:5,hideMode:0,currentRunSpeed:40,tempAddRunSpeed:10,maximumYin:100,maximumYan:100,maximumManaYin:50,maximumManaYan:60,contribution:nativeContributionInit(index)};}
export function state(){
 const s=solo();s.serverClock=777;
 for(const p of s.players){Object.assign(p,{...npc(p.npcIndex,1),id:p.id,playerId:p.id,life:p.life,mana:p.mana,stamina:p.stamina,staminaMax:p.staminaMax,lifeMax:p.lifeMax,manaMax:p.manaMax,deathType:0,pk10Punish:0,teamFigure:0});}
 Object.assign(s.victim,npc(100),{level:30,experience:1000,contribution:{npcIndex:100,entries:[{player:1,damage:50,ticks:1200},{player:2,damage:50,ticks:1200},{player:0,damage:0,ticks:0}]}});
 s.npcs=[...s.players,s.victim];return s;
}
export function playerVictim(){const s=state();s.victim=s.players[0];s.victim.contribution=nativeContributionInit(s.victim.index);return s;}
export const handlers=(fn=()=>{})=>({...awardHandlers(fn),...Object.fromEntries(CALLBACKS.map(kind=>[kind,async e=>fn(e)]))});
