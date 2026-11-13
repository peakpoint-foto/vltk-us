// Keep legacy history intact; duplicate owners require reconciliation.
import {chanNT} from './nguyentu.js';
const ready=new WeakMap();
export function activitySchema(db){
  let pending=ready.get(db);
  if(!pending){pending=(async()=>{
    await db.prepare('CREATE TABLE IF NOT EXISTS phu_quy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,luot INTEGER NOT NULL DEFAULT 0,thang INTEGER NOT NULL DEFAULT 0,thua INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot))').run();
    await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS phu_quy_owner ON phu_quy(user_id,slot)').run();
    await db.prepare('CREATE TABLE IF NOT EXISTS viem_de(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,cap INTEGER,ket INTEGER,kn INTEGER,luc TEXT)').run();
    await db.prepare('CREATE INDEX IF NOT EXISTS viem_de_daily ON viem_de(user_id,slot,ngay)').run();
  })();ready.set(db,pending);pending.catch(()=>ready.delete(db));}
  return pending;
}
export function activityOwner(c,row,slot){
  const key=c.nd.id+':'+slot, intent=c.characterIntent;
  if(intent?.has(key)&&intent.get(key)!==row.id) return false;
  intent?.set(key,row.id);
  return true;
}
export function activityWrite(raw,uid,slot,hero,row){
  return [raw.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now'), ver = ver + 1 WHERE user_id = ? AND slot = ? AND id = ? AND ver = ?")
    .bind(JSON.stringify(hero),uid,slot,row.id,row.ver),chanNT(raw)];
}
