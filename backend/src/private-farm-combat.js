// Inactive web combat model. The caller must supply the current authenticated D1 hero.
// Native skill/mana/range/AI and cross-mode budget admission remain activation gates.
import SOURCE from './private-farm-source.json';
import QC from './quai-chung-config.json';
import DROPS from './drops-source.json';
import {tinhChiso} from './chiso.js';
import {dropLuck} from './npc-luck.js';
import {canLenCap} from './thuong.js';
import {GH,killCanThiet} from './gioihan.js';
import {BA_LANG,laBaLang,heSoExpBaLang} from './ba-lang.js';
import {makeQcLoot,inspectQcLoot,QC_LOOT_STATE} from './qc-loot.js';
import {PRIVATE_COMBAT} from './private-combat-limits.js';
export {PRIVATE_COMBAT} from './private-combat-limits.js';
export const PRIVATE_DEATH_KIND='pveDeath';
export const PRIVATE_BUDGET_KEY='pve:v2:budget',PRIVATE_DEATH_PREFIX='pve:v2:death:';
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const keys=(o,list)=>object(o)&&Object.keys(o).sort().join(',')===[...list].sort().join(',');
const int=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export const privateUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
export function validFarmBudgetTarget(id){
 if(privateUuid(id))return true;
 const match=typeof id==='string'&&/^qc:([1-9]\d*):([1-9]\d*)$/.exec(id);
 return !!match&&int(Number(match[1]),1,99999)&&!!QC.zones[match[1]]&&int(Number(match[2]),1,0x7fffffff);
}
const bytes=o=>new TextEncoder().encode(JSON.stringify(o)).byteLength;
const character=o=>({uid:o.uid,slot:o.slot,characterId:o.characterId});
const sameCharacter=(a,b)=>a?.uid===b?.uid&&a?.slot===b?.slot&&a?.characterId===b?.characterId;
const ownerShape=o=>keys(o,['uid','slot','characterId','zone'])&&int(o.uid,1)&&int(o.slot,0,2)&&int(o.characterId,1)&&int(o.zone,1);
const ownerValid=o=>ownerShape(o)&&!!SOURCE.maps[o.zone];
const victimFields=['id','actorSlot','generation','tpl','lvl','se','ta','dropFile','treasure','sourceKey'];
export const privateVictim=spawn=>({...Object.fromEntries(victimFields.map(k=>[k,spawn[k]])),...(spawn.boss===1?{boss:1}:{})});
export const freshPrivateBudget=owner=>({v:2,owner:character(owner),last:0,tokens:PRIVATE_COMBAT.burst,targets:[],pending:[]});
// 'malformed' is certain whatever the data release. 'catalog' = structurally sound but it names data this
// deployment does not hold (map, actor slot capacity, loot item) or a schema version above ours: a newer
// deployment may have written it, so it is no proof of damage. Quarantine only on 'malformed'.
export function inspectPrivateDeath(g){
 if(object(g)&&int(g.v,3))return QC_LOOT_STATE.catalog;
 const v=g?.victim,boss=g?.v===2;
 if(!keys(g,['v','id','owner','victim','at','kn','loot'])||![1,2].includes(g.v)||!privateUuid(g.id)||!ownerShape(g.owner)||!int(g.at,1)||!int(g.kn,1)||!keys(v,boss?[...victimFields,'boss']:victimFields)||!privateUuid(v.id)||!(boss?v.boss===1&&v.ta===0&&int(v.actorSlot,0):int(v.actorSlot,0))||!int(v.generation,1)||!int(v.tpl,1,100000)||!int(v.lvl,1,200)||!int(v.se,0,4)||![0,1].includes(v.ta)||typeof v.dropFile!=='string'||!/^\\settings\\droprate\\.+\.ini$/i.test(v.dropFile)||v.dropFile.length>512||!int(v.treasure,0,24)||typeof v.sourceKey!=='string'||!v.sourceKey.length||v.sourceKey.length>256||g.loot?.tpl!==v.tpl||g.loot.lv!==v.lvl||g.loot.se!==v.se||bytes(g)>PRIVATE_COMBAT.grantBytes)return QC_LOOT_STATE.malformed;
 const loot=inspectQcLoot(g.loot).state;
 if(loot===QC_LOOT_STATE.malformed)return loot;
 const capacity=SOURCE.maps[g.owner.zone]?.capacity;
 return loot===QC_LOOT_STATE.ok&&capacity!==undefined&&(boss?v.actorSlot===capacity:v.actorSlot<capacity)?QC_LOOT_STATE.ok:QC_LOOT_STATE.catalog;
}
export const validPrivateDeath=g=>inspectPrivateDeath(g)===QC_LOOT_STATE.ok;
export function validatePrivateLedger(budget,deaths,owner){
 const p=PRIVATE_COMBAT;
 if(!keys(budget,['v','owner','last','tokens','targets','pending'])||![1,2].includes(budget.v)||!keys(budget.owner,['uid','slot','characterId'])||!sameCharacter(budget.owner,owner))throw Error('private-owner-mismatch');
 if(!int(budget.last,0)||!Number.isFinite(budget.tokens)||budget.tokens<0||budget.tokens>p.burst||!Array.isArray(budget.targets)||budget.targets.length>p.targets||budget.targets.some(t=>!Array.isArray(t)||t.length!==3||!validFarmBudgetTarget(t[0])||!int(t[1],0)||t[1]>budget.last||!Number.isFinite(t[2])||t[2]<0||t[2]>p.targetBurst)||new Set(budget.targets.map(t=>t[0])).size!==budget.targets.length||!Array.isArray(budget.pending)||budget.pending.length>p.pending||budget.pending.some(id=>!privateUuid(id))||new Set(budget.pending).size!==budget.pending.length)throw Error('private-budget-invalid');
 if(!Array.isArray(deaths)||deaths.length!==budget.pending.length||deaths.some(g=>!validPrivateDeath(g)||!sameCharacter(g.owner,owner))||new Set(deaths.map(g=>g.id)).size!==deaths.length||budget.pending.some(id=>!deaths.some(g=>g.id===id))||bytes(deaths)>p.totalBytes)throw Error('private-death-index-invalid');
 const victims=deaths.map(g=>g.owner.zone+':'+g.victim.actorSlot+':'+g.victim.generation),ids=deaths.map(g=>g.victim.id);
 if(new Set(victims).size!==victims.length||new Set(ids).size!==ids.length)throw Error('private-death-duplicate');
}
export function spendPrivateHit(budget,id,wall){
 const p=PRIVATE_COMBAT,now=Math.max(wall,budget.last);
 budget.tokens=Math.min(p.burst,budget.tokens+(now-budget.last)/1000*p.rate);budget.last=now;
 budget.targets=budget.targets.filter(t=>now-t[1]<p.pruneMs);
 let target=budget.targets.find(t=>t[0]===id);
 if(!target){if(budget.targets.length>=p.targets)return false;target=[id,now,p.targetBurst];budget.targets.push(target);}
 target[2]=Math.min(p.targetBurst,target[2]+(now-target[1])/1000*p.targetRate);target[1]=now;
 if(budget.tokens<1||target[2]<1)return false;
 budget.tokens--;target[2]--;return true;
}
export function privateCombatContext(authority,owner){
 const h=authority?.hero;
 if(!keys(authority,['owner','hero','now'])||!ownerValid(authority.owner)||!sameCharacter(authority.owner,owner)||authority.owner.zone!==owner.zone||!int(authority.now,1)||!object(h)||!int(h.lvl,1,200)||h.srv?.chet||(h.srv?.mau?.hp!==undefined&&(!Number.isFinite(h.srv.mau.hp)||h.srv.mau.hp<=0)))throw Error('private-combat-context');
 const dmg=tinhChiso(h).dmg,average=(dmg[0]+dmg[1])/2;
 if(!dmg.every(Number.isFinite)||!Number.isFinite(average)||average<0||average>5000000)throw Error('private-combat-stats');
 return{hero:h,now:authority.now,average,luck:Math.min(255,dropLuck(h))};
}
export function privateHitDamage(context,skill){
 if(skill!==0&&(!int(context.hero.skills?.[skill],1,1000)))throw Error('private-unlearned-skill');
 return Math.max(1,Math.min(5000000,Math.round(context.average*(skill?GH.pvp.heSoChieu:GH.pvp.heSoThuong))));
}
export function checkPrivateDeathSource(spawn){
 const link=spawn.ta?DROPS.elites[spawn.zone]:DROPS.maps[spawn.zone]?.[spawn.tpl];
 if(!link||!DROPS.tables[link.file]||link.file!==spawn.dropFile||link.rolls!==spawn.treasure)throw Error('private-death-source-mismatch');
}
export function makePrivateDeath(owner,row,context,seed){
 checkPrivateDeathSource(row.spawn);
 const victim=privateVictim(row.spawn),bl=!victim.boss&&!victim.ta&&laBaLang(row.spawn.zone,row.spawn.tpl),lvl=Math.min(bl?BA_LANG.capChuan:victim.lvl,context.hero.lvl+GH.nhip.vuotCapQuai),kn=Math.max(1,Math.round(canLenCap(lvl)/killCanThiet(lvl)*(victim.boss?6:victim.ta?2:1)*(bl?heSoExpBaLang(context.hero.lvl):1)));
 const loot=makeQcLoot({...row.spawn,x:row.x,y:row.y},owner.zone,context.luck,seed);
 const grant={v:row.spawn.boss?2:1,id:crypto.randomUUID(),owner:{...owner},victim,at:context.now,kn,loot};
 if(!validPrivateDeath(grant))throw Error('private-death-invalid');
 return grant;
}
