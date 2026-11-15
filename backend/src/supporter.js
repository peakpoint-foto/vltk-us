import {realmPolicy,periodKeyVN} from './realm-policy.js';
import {EconomyError} from './economy.js';
import {activityWrite} from './activity-schema.js';
import {chayNT,XungDot,SO_LAN_THU} from './nguyentu.js';

export const SUPPORTER=Object.freeze({sku:'supporter-badge-v1',cost:100});
const check=(ok,code)=>{if(!ok)throw new EconomyError(code);};
export async function purchaseSupporter(c,intent) {
  const policy=realmPolicy(c.env),uid=c.nd?.id;
  check(Number.isSafeInteger(uid)&&uid>0&&intent?.sku===SUPPORTER.sku
    &&Number.isInteger(intent.slot)&&intent.slot>=0&&intent.slot<3
    &&Number.isSafeInteger(intent.characterId)&&intent.characterId>0
    &&typeof intent.requestId==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(intent.requestId),'supporter-input');
  const raw=c.env.DB.raw??c.env.DB,receiptId=`supporter:${uid}:${intent.requestId}`;
  const now=c.now?c.now():Date.now(),period=periodKeyVN(now).week;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([
    policy.realmId,uid,intent.slot,intent.characterId,SUPPORTER.sku,SUPPORTER.cost,policy.version,
  ])));
  const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  const receipt=()=>raw.prepare('SELECT intent_hash,result FROM economy_receipts WHERE realm_id=? AND receipt_id=?').bind(policy.realmId,receiptId).first();
  const owned=()=>raw.prepare('SELECT 1 AS owned FROM supporter_entitlements WHERE realm_id=? AND user_id=? AND sku=?').bind(policy.realmId,uid,SUPPORTER.sku).first();
  const replay=entry=>{check(entry.intent_hash===hash,'receipt-conflict');return {...JSON.parse(entry.result),replayed:true};};
  for(let attempt=0;attempt<SO_LAN_THU;attempt++) {
    const row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(uid,intent.slot).first();
    check(row?.id===intent.characterId,'character-changed');
    const previous=await receipt();if(previous)return replay(previous);
    check(!(await owned()),'supporter-owned');
    const hero=JSON.parse(row.data);
    check(hero&&typeof hero==='object'&&!Array.isArray(hero),'economy-wallet');
    check(Number.isSafeInteger(hero.xu)&&hero.xu>=0,'economy-wallet');
    check(hero.xu>=SUPPORTER.cost,'insufficient-xu');
    hero.xu-=SUPPORTER.cost;
    const result={receiptId,owned:true,sku:SUPPORTER.sku,xu:hero.xu,replayed:false};
    try {
      await chayNT(raw,[
        ...activityWrite(raw,uid,intent.slot,hero,row),
        raw.prepare('INSERT INTO economy_receipts(realm_id,receipt_id,user_id,character_id,period,policy_version,intent_hash,result,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
          .bind(policy.realmId,receiptId,uid,row.id,period,policy.version,hash,JSON.stringify(result),now),
        raw.prepare('INSERT INTO supporter_entitlements(realm_id,user_id,sku,receipt_id,created_at) VALUES(?,?,?,?,?)')
          .bind(policy.realmId,uid,SUPPORTER.sku,receiptId,now),
        raw.prepare('INSERT INTO economy_ledger(realm_id,receipt_id,leg,user_id,character_id,currency,delta,balance_after,reason,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
          .bind(policy.realmId,receiptId,0,uid,row.id,'xu',-SUPPORTER.cost,hero.xu,'cosmetic-purchase',now),
      ]);
      c.env.DB._ver?.set(uid+':'+intent.slot,row.ver+1);
      return result;
    } catch(error) {
      const committed=await receipt();if(committed)return replay(committed);
      if(await owned())throw new EconomyError('supporter-owned');
      if(!(error instanceof XungDot))throw error;
    }
  }
  throw new XungDot();
}
