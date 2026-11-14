import SOURCE from './private-farm-source.json';
import QC from './quai-chung-config.json';
import BAI from './bai-cap.json';
import {capQuaiNguon} from './map-native-levels.js';
import {bossDangLam} from './satthu-luat.js';
import {XungDot} from './nguyentu.js';
const pools=new Map(Object.entries(SOURCE.maps).map(([zone,p])=>[Number(zone),new Set(p.normal.map(([tpl])=>tpl))]));
export const privateFarmEnrolled=hero=>!!hero.srv&&(Object.hasOwn(hero.srv,'privateFarmV2')||Object.hasOwn(hero.srv,'privateFarmBossV2'));
// Marker presence is sticky, including an unknown marker version: never silently
// restore legacy rewards for actors already managed by the authoritative model.
export function isolatePrivateLegacy(hero,env,zone){
 const pool=pools.get(zone);if(!pool||(env.PRIVATE_FARM_V2!=='1'&&!privateFarmEnrolled(hero)))return null;
 const srv=hero.srv||(hero.srv={});if(env.PRIVATE_FARM_V2==='1'){srv.privateFarmV2=1;srv.privateFarmBossV2=1;}
 // A different, unregistered template is not an escape into legacy rewards.
 // Only separate server-catalogued producers remain on the legacy path.
 const allowed=new Map(),boss=QC.zones[zone]?.boss,task=bossDangLam(hero);
 const native=Number.isSafeInteger(boss)?capQuaiNguon(zone,boss,NaN,1):null,range=BAI.bai[zone];
 const fixed=Array.isArray(range)&&range.length===2&&Number.isInteger(range[0])&&range[0]>=1&&range[0]<=200&&range[0]===range[1]?range[0]:null;
 // Dynamic/region records bind the native domain. Otherwise only a verified
 // fixed native map level is allowed; an unverified producer fails closed.
 if(!Object.hasOwn(srv,'privateFarmBossV2')&&Number.isSafeInteger(boss)&&!pool.has(boss)&&(Number.isInteger(native)||fixed!==null))allowed.set(boss,{kind:1,level:Number.isInteger(native)?null:fixed});
 if(task&&Number(task.bai)===zone&&!hero.satThu.xong&&!pool.has(Number(task.tpl)))allowed.set(Number(task.tpl),{kind:3,level:Number(task.lv)});
 if(srv.dmg&&typeof srv.dmg==='object')for(const tpl of Object.keys(srv.dmg))if(!allowed.has(Number(tpl)))delete srv.dmg[tpl];
 return allowed;
}
// This CAS must finish before issuing any private actor stream. JSON_SET retains
// every other server-owned field; conflicts retry from a new authenticated row.
export async function enrollPrivateFarm(db,owner,row,hero){
 if(hero.srv?.privateFarmV2===1&&hero.srv?.privateFarmBossV2===1)return;
 const result=await db.prepare("UPDATE characters SET data = json_set(data,'$.srv.privateFarmV2',1,'$.srv.privateFarmBossV2',1), sua_luc = datetime('now'), ver = ver + 1 WHERE user_id=? AND slot=? AND id=? AND ver=?")
  .bind(owner.uid,owner.slot,owner.characterId,Number(row.ver)||0).run();
 if(result.meta?.changes!==1)throw new XungDot();
}
