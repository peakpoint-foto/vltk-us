import SOURCE from './private-farm-source.json';
import BOSSES from './private-boss-source.json';
import DROPS from './drops-source.json';
import {sinhQuaiNguon,capHeQuaiHopLe} from './native-spawns.js';
import {mauQuai,quaiDaBiet} from './mobhp.js';
const positive=n=>Number.isSafeInteger(n)&&n>0;
function checkedRandom(random){return()=>{const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw Error('invalid-private-spawn-rng');return r;};}
export function pickPrivateTemplate(zone,random=Math.random){
 const rows=SOURCE.maps[zone]?.normal;if(!rows?.length)throw Error('unsupported-private-farm');
 let ticket=Math.floor(checkedRandom(random)()*rows.reduce((n,r)=>n+r[1],0));
 for(const[tpl,count]of rows){if(ticket<count)return tpl;ticket-=count;}
 throw Error('invalid-private-roster');
}
// Trusted server construction only. Shape/domain checks are NOT proof that a
// client-presented actor exists; transport must look up the saved UUID/owner.
export function createPrivateSpawn(owner,zone,actorSlot,generation,random=Math.random){
 const policy=SOURCE.maps[zone];
 if(!policy||!positive(owner?.uid)||!positive(owner?.characterId)||!Number.isInteger(owner.slot)||owner.slot<0||owner.slot>2||!Number.isInteger(actorSlot)||actorSlot<0||actorSlot>=policy.capacity||!positive(generation))throw Error('invalid-private-spawn-owner-or-slot');
 const rng=checkedRandom(random),tpl=pickPrivateTemplate(zone,rng),native=sinhQuaiNguon(zone,tpl,rng);
 if(!native||capHeQuaiHopLe(zone,tpl,native.level,native.series)!==true||!quaiDaBiet(tpl))throw Error('invalid-private-spawn-source');
 const ta=policy.golden.rate>0&&Math.floor(rng()*1000000)<policy.golden.rate?1:0;
 const hpMax=Math.max(1,Math.trunc(mauQuai(tpl,native.series,native.level)*(ta?policy.golden.lifePercent/100:1)));
 if(!positive(hpMax)||hpMax>0x7fffffff)throw Error('invalid-private-source-health');
 const drop=ta?DROPS.elites[zone]:DROPS.maps[zone][tpl];
 if(!drop||!DROPS.tables[drop.file])throw Error('missing-private-drop-source');
 return Object.freeze({v:1,id:crypto.randomUUID(),uid:owner.uid,slot:owner.slot,characterId:owner.characterId,zone,actorSlot,generation,tpl,lvl:native.level,se:native.series,ta,goldenType:ta?policy.golden.type:0,hpMax,hp:hpMax,dropFile:drop.file,treasure:drop.rolls,sourceKey:SOURCE.sha256+':'+policy.key});
}

// Separate earned web encounter: the server chooses role and victim identity,
// even where its template is also an ordinary map monster.
export function createPrivateBoss(owner,zone,generation,random=Math.random){
 const p=BOSSES.maps[zone];
 if(!p||!positive(owner?.uid)||!positive(owner?.characterId)||!Number.isInteger(owner.slot)||owner.slot<0||owner.slot>2||!positive(generation)||typeof random!=='function')throw Error('invalid-private-boss-context');
 const native=p.mode==='native'?sinhQuaiNguon(zone,p.tpl,checkedRandom(random)):{level:p.level,series:p.series};
 if(!native||!Number.isInteger(native.level)||native.level<1||native.level>200||!Number.isInteger(native.series)||native.series<0||native.series>4||p.mode==='native'&&capHeQuaiHopLe(zone,p.tpl,native.level,native.series)!==true||!quaiDaBiet(p.tpl))throw Error('invalid-private-boss-source');
 const hpMax=Math.trunc(mauQuai(p.tpl,native.series,native.level)*p.hpMultiplier),drop=DROPS.maps[zone]?.[p.tpl];
 if(!positive(hpMax)||hpMax>0x7fffffff||!drop||!DROPS.tables[drop.file]||drop.file!==p.file||drop.rolls!==p.rolls)throw Error('invalid-private-boss-binding');
 return Object.freeze({v:2,boss:1,id:crypto.randomUUID(),uid:owner.uid,slot:owner.slot,characterId:owner.characterId,zone,actorSlot:p.slot,generation,tpl:p.tpl,lvl:native.level,se:native.series,ta:0,goldenType:0,hpMax,hp:hpMax,dropFile:drop.file,treasure:drop.rolls,sourceKey:BOSSES.sha256+':'+p.key});
}
