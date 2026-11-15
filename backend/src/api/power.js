import {json,loi} from '../util.js';
import {realmPolicy,RealmPolicyError} from '../realm-policy.js';
import {characterPower,itemPower,POWER_VERSION} from '../gear-power.js';

export async function power(c){
  let policy;
  try{policy=realmPolicy(c.env);}catch(error){
    if(error instanceof RealmPolicyError)return loi(503,'Phiên bản chưa được cấu hình.',error.code);
    throw error;
  }
  const db=c.env.DB.raw??c.env.DB;
  // One snapshot of the realm database. Rank all characters by actual gear;
  // preselecting the top50 by level would hide strong lower-level characters.
  const rows=(await db.prepare('SELECT id,user_id,slot,data FROM characters ORDER BY id').all()).results;
  const ranked=rows.map(row=>{
    const hero=JSON.parse(row.data),score=characterPower(hero);
    return {id:row.id,uid:row.user_id,slot:row.slot,hero,score,
      name:String(hero.name||'').slice(0,64),lvl:Math.max(1,Math.min(200,Number(hero.lvl)||1)),fac:Number.isInteger(hero.fac)?hero.fac:null};
  }).sort((a,b)=>b.score.total-a.score.total||a.id-b.id);
  const own=ranked.flatMap((row,index)=>{
    if(row.uid!==c.nd.id||!Number.isInteger(row.slot)||row.slot<0||row.slot>2)return [];
    const gear=[...Object.entries(row.hero.equip||{}).map(([slot,item])=>({slot,item})),
      ...(Array.isArray(row.hero.bag)?row.hero.bag:[]).map(item=>({slot:null,item}))];
    return [{id:row.id,slot:row.slot,name:row.name,lvl:row.lvl,power:row.score.total,rank:index+1,
      equipped:row.score.equipped,items:gear.flatMap(({slot,item})=>{
        const score=itemPower(item);return score.level?[{itemId:item.u,key:item.k,slot,...score}]:[];
      })}];
  }).sort((a,b)=>a.slot-b.slot);
  return json({realm:policy.realmId,version:POWER_VERSION,computedAt:Date.now(),characters:own,
    leaderboard:ranked.slice(0,50).map((row,index)=>({rank:index+1,name:row.name,lvl:row.lvl,fac:row.fac,power:row.score.total}))},200,{'Cache-Control':'no-store'});
}
