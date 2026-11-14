import { tradeSchema } from './trade-schema.js';
export function tradePayload(g, uid, slot, enabled = false) {
  if (!g) return { mo: enabled, p: null, xin: [] };
  const side = prefix => ({ ten:g[prefix+'_ten'], khoa:!!g[prefix+'_khoa'], xn:!!g[prefix+'_xn'], tien:g[prefix+'_tien'], ds:JSON.parse(g[prefix+'_do']||'[]') });
  const a=side('a'),b=side('b'),mine=g.a_user===uid?'a':'b',own=mine==='a'?a:b,other=mine==='a'?b:a;
  const entries=ds=>ds.map(it=>({u:it.u,x:it.x??0,y:it.y??0,it}));
  const pending=mine==='b'&&g.b_slot==null;
  return {id:g.id,rev:g.rev,a,b,mo:true,xin:pending?[{id:g.id,rev:g.rev,tu:a.ten}]:[],
    p:!pending&&g[mine+'_slot']===slot?{id:g.id,rev:g.rev,ten:other.ten,khoa:own.khoa,xn:own.xn,tien:own.tien,ds:entries(own.ds),doi:{...other,ds:entries(other.ds)}}:null};
}
export async function tradeSnapshot(env,uid,slot) {
  const raw=env.DB._ver?env.DB.raw:env.DB;
  await tradeSchema(raw);
  // Character assets and trade state must describe the same database snapshot.
  const row=await raw.prepare('SELECT c.data, c.id AS character_id, c.ver AS character_ver, g.* FROM characters c LEFT JOIN giao_dich g ON (g.a_user = c.user_id OR g.b_user = c.user_id) WHERE c.user_id = ? AND c.slot = ? ORDER BY g.id DESC LIMIT 1').bind(uid,slot).first();
  const hero=row?JSON.parse(row.data):null;
  return {hero,gd:tradePayload(row?.id?row:null,uid,slot,!!hero?.srv?.tradeOpen),characterId:row?.character_id??null,characterVersion:row?.character_ver??null};
}
