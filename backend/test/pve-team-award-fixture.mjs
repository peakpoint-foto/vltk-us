import LEAD from '../src/data/native-lead-exp.json';
import {state as selfState,TABLE as SELF,handlers as selfHandlers,KINDS as SELF_KINDS} from './pve-self-award-fixture.mjs';
export const TABLE={...SELF,lead:LEAD};
export const KINDS=[...SELF_KINDS,'leadSync'];
export function player(id){const p=selfState();p.id=id;p.npcIndex=10+id;p.partnerPool[0].id=100+id;p.partnerPool[0].npc.id=20+id;delete p.rngSeed;delete p.teamEnabled;
 Object.assign(p,{teamFlag:1,teamId:0,subworld:0,regionIndex:0,mapX:0,mapY:0,offX:0,offY:0,leadership:{level:1,experience:90}});return p;}
export const state=()=>({rngSeed:1,controlWord:0x37f,players:[player(1),player(2)],teams:[{id:0,captain:1,members:[2,-1,-1,-1,-1,-1,-1],memberCount:1}],worlds:[{id:0,regionCount:1,cellWidth:32,cellHeight:32,regions:[{originX:0,originY:0}]}]});
export function handlers(callback=()=>{}){const h=selfHandlers(callback);h.leadSync=async event=>{await callback(event);};return h;}
