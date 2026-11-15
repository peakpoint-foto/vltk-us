import {json,loi,SO_O} from '../util.js';
import {activityOwner} from '../activity-schema.js';
import {ensurePveSchema} from '../pve-schema.js';
import {PveWorldError} from '../pve-world.js';
import {claimPveReceipts} from '../pve-claim.js';

// Claims the deaths this character already earned. Safe to call repeatedly: it
// only touches unclaimed receipts and the character CAS covers the credit.
export async function openPveClaim(c){
  if(c.env.PVE_ACTOR_PREVIEW!=='1')return loi(404,'Phiên hành động thử chưa được mở');
  const body=await c.request.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['o','cid'].includes(k)))return loi(400,'Yêu cầu nhận thưởng không hợp lệ');
  const slot=Number(body.o??0);
  if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
  const raw=c.env.DB.raw;
  await ensurePveSchema(raw);
  const row=await raw.prepare('SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?').bind(c.nd.id,slot).first();
  if(!row||(body.cid!==undefined&&Number(body.cid)!==row.id)||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  try{
    const result=await claimPveReceipts(c.env,c.nd.id,slot,{row});
    return json({claim:{count:result.claimed,kn:result.kn,ids:result.receipts},character:{cid:row.id,ver:result.ver},tui:{exp:result.hero.exp,lvl:result.hero.lvl}});
  }catch(e){if(e instanceof PveWorldError)return loi(e.status,e.message,e.code);throw e;}
}
