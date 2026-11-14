// Phong Hoa financial receipts and canonical D1 room commit boundary.
import {chayNT,chanNT,XungDot,SO_LAN_THU} from './nguyentu.js';
import {zoneNhanVat} from './zone.js';
const ready=new WeakMap();
export async function phSchema(db){
 let pending=ready.get(db);
 if(!pending){pending=db.batch([
  db.prepare("CREATE TABLE IF NOT EXISTS phong_tt(khoa TEXT PRIMARY KEY,data TEXT NOT NULL,sua_luc TEXT)"),
  db.prepare("CREATE TABLE IF NOT EXISTS ph_admission(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER NOT NULL,token TEXT NOT NULL UNIQUE,ngay TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(user_id,slot,character_id))"),
  db.prepare("CREATE TABLE IF NOT EXISTS ph_rewards(seq INTEGER PRIMARY KEY AUTOINCREMENT,run TEXT NOT NULL,actor INTEGER NOT NULL,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,character_id INTEGER NOT NULL,token TEXT NOT NULL,ngay TEXT NOT NULL,diem INTEGER NOT NULL,giet INTEGER NOT NULL,exp INTEGER NOT NULL,claimed INTEGER NOT NULL DEFAULT 0,UNIQUE(run,actor))"),
  db.prepare("CREATE INDEX IF NOT EXISTS ph_rewards_owner ON ph_rewards(user_id,slot,character_id,claimed,seq)"),
 ]).catch(error=>{ready.delete(db);throw error;});ready.set(db,pending);}
 await pending;
}
export function phUnpack(data){
 const value=JSON.parse(data);
 if(!value||!Array.isArray(value.ds)||!Array.isArray(value.nguoi))throw Error('ph-room-snapshot-invalid');
 return {...value,ds:new Map(value.ds.map(m=>[m.u,m])),nguoi:new Map(value.nguoi)};
}
const pack=s=>s?JSON.stringify({...s,ds:[...s.ds.values()],nguoi:[...s.nguoi]}):null;
export function phEvent(ph,action){
 const work=(ph.phQueue||Promise.resolve()).catch(()=>{}).then(async()=>{
  const db=ph.env.DB;await phSchema(db);
  for(let attempt=0;attempt<SO_LAN_THU;attempt++){
   const row=await db.prepare("SELECT data FROM phong_tt WHERE khoa = 'ph'").first();
   ph.phRoom=row?phUnpack(row.data):null;
   if(ph.phRoom&&(ph.phRoom.moneyV!==1||typeof ph.phRoom.run!=='string'||!ph.phRoom.run))throw Error('ph-legacy-room-reconciliation');
   ph.phVisible=structuredClone(ph.phRoom);
   try{
    const commands=[],result=await action(commands),data=pack(ph.phRoom);
    if(data=== (row?.data??null)&&!commands.length)return result;
    if(data===null)throw Error('ph-room-snapshot-missing');
    const write=row?db.prepare("UPDATE phong_tt SET data = ?, sua_luc = datetime('now') WHERE khoa = 'ph' AND data = ?").bind(data,row.data)
     :db.prepare("INSERT INTO phong_tt(khoa,data,sua_luc) VALUES('ph',?,datetime('now')) ON CONFLICT(khoa) DO NOTHING").bind(data);
    await chayNT(db,[...commands,write,chanNT(db)]);
    ph.phVisible=structuredClone(ph.phRoom);
    return result;
   }catch(error){
    // A rejected response may have committed; always reload before the next action.
    ph.phRoom=null;
    if(!(error instanceof XungDot)||attempt===SO_LAN_THU-1)throw error;
   }
  }
 });ph.phQueue=work;return work;
}
export const phOwnerKey=o=>o.uid+':'+o.o+':'+o.characterId;
export async function phReadOwner(db,sock){
 if(sock.closed||!Number.isSafeInteger(sock.uid)||sock.uid<=0||!Number.isInteger(sock.o)||sock.o<0||sock.o>2||!Number.isSafeInteger(sock.characterId)||sock.characterId<=0)return null;
 const row=await db.prepare('SELECT c.id, c.data, c.ver, u.ten FROM characters c JOIN users u ON u.id = c.user_id WHERE c.user_id = ? AND c.slot = ?').bind(sock.uid,sock.o).first();
 if(!row||row.id!==sock.characterId||sock.tk&&sock.tk!==row.ten)return null;
 let hero;try{hero=JSON.parse(row.data);}catch{return null;}
 if(zoneNhanVat(hero)!==580||!hero.ph)return null;
 const admission=await db.prepare('SELECT token FROM ph_admission WHERE user_id = ? AND slot = ? AND character_id = ? AND active = 1').bind(sock.uid,sock.o,row.id).first();
 if(!admission||hero.ph.token!==admission.token)return null;
 return {uid:sock.uid,o:sock.o,characterId:row.id,token:admission.token,ver:row.ver,ten:String(hero.name||row.ten),tk:row.ten};
}
export function phOwnerGuard(db,o){
 return db.prepare('INSERT INTO chan_nt(x) SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM characters c JOIN ph_admission a ON a.user_id=c.user_id AND a.slot=c.slot AND a.character_id=c.id WHERE c.user_id=? AND c.slot=? AND c.id=? AND c.ver=? AND a.token=? AND a.active=1)').bind(o.uid,o.o,o.characterId,o.ver,o.token);
}
export const phPending=(db,uid,slot,cid)=>db.prepare('SELECT COALESCE(SUM(diem),0) AS diem, COALESCE(SUM(giet),0) AS giet, COALESCE(SUM(exp),0) AS exp, COUNT(*) AS n, COALESCE(MAX(seq),0) AS through FROM ph_rewards WHERE user_id = ? AND slot = ? AND character_id = ? AND claimed = 0').bind(uid,slot,cid).first();
