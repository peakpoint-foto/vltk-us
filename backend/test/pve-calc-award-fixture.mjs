import {state as teamState,player,TABLE,handlers} from './pve-team-award-fixture.mjs';
export {player,TABLE,handlers};
export function state(){const s=teamState();s.maxNpc=2000;s.inactivePlayers=[];for(const w of s.worlds)for(const r of w.regions)r.regionId=0;
 s.victim={index:100,generation:1,level:30,experience:1000,maximumYin:100,maximumYan:100,subworld:0,regionIndex:0,mapX:0,mapY:0,offX:0,offY:0,contribution:{npcIndex:100,entries:[{player:1,damage:50,ticks:1200},{player:2,damage:50,ticks:1200},{player:0,damage:0,ticks:0}]}};return s;}
export function solo(){const s=state();for(const p of s.players){p.teamFlag=0;p.experience=0n;p.nextLevelExp=1000000n;p.skills[1].experience=0;p.partnerController.callOut=0;}return s;}
