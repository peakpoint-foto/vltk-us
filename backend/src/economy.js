import {realmPolicy, assertMintAllowed, periodKeyVN} from './realm-policy.js';
import {activityWrite} from './activity-schema.js';
import {chayNT, chanNT, XungDot, SO_LAN_THU} from './nguyentu.js';

export class EconomyError extends Error {
  constructor(code) {super(code);this.name='EconomyError';this.code=code;}
}
const requireValue = (ok,code) => {if(!ok)throw new EconomyError(code);};
const positive = value => Number.isSafeInteger(value) && value>0;
const balance = value => Number.isSafeInteger(value) && value>=0;
async function hashIntent(value) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
function createdAt(value) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z?$/.test(value))return NaN;
  return Date.parse(value.replace(' ','T').replace(/Z?$/,'Z'));
}

// Internal service: handlers derive identity/price/period from the server. This
// is not a generic client-supplied delta endpoint. No live donation adapter yet.
export async function settleEconomy(c,intent) {
  const policy=realmPolicy(c.env);
  assertMintAllowed(policy,intent?.kind);
  requireValue(intent.kind==='exchange','source-unavailable');
  requireValue(positive(c.nd?.id)&&intent.uid===c.nd.id,'economy-owner');
  requireValue(Number.isInteger(intent.slot)&&intent.slot>=0&&intent.slot<3,'economy-slot');
  requireValue(positive(intent.characterId),'character-changed');
  requireValue(typeof intent.receiptId==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/.test(intent.receiptId),'economy-receipt-id');
  requireValue(intent.policyVersion===policy.version,'economy-policy-version');
  const amount=intent.xuDelta, cost=amount*policy.exchange.goldPerXu;
  requireValue(positive(amount)&&positive(cost)&&intent.goldDelta===-cost&&intent.quotaDelta===amount,'economy-amount');
  const now=c.now?c.now():Date.now(), currentPeriod=periodKeyVN(now).week;
  const raw=c.env.DB.raw??c.env.DB;
  const receipt=()=>raw.prepare('SELECT period,intent_hash,result FROM economy_receipts WHERE realm_id=? AND receipt_id=?')
    .bind(policy.realmId,intent.receiptId).first();
  for(let attempt=0;attempt<SO_LAN_THU;attempt++) {
    const row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(c.nd.id,intent.slot).first();
    requireValue(row?.id===intent.characterId,'character-changed');
    const previous=await receipt();
    const period=intent.period??previous?.period??currentPeriod;
    const canonical={realm:policy.realmId,uid:c.nd.id,slot:intent.slot,characterId:row.id,kind:'exchange',
      amount,cost,quotaDelta:amount,period,policyVersion:policy.version};
    const intentHash=await hashIntent(canonical);
    const replay=entry=>{
      requireValue(entry.intent_hash===intentHash,'receipt-conflict');
      return {...JSON.parse(entry.result),replayed:true};
    };
    if(previous)return replay(previous);
    requireValue(period===currentPeriod,'economy-period');
    const user=await raw.prepare('SELECT tao_luc FROM users WHERE id=?').bind(c.nd.id).first();
    const age=now-createdAt(user?.tao_luc);
    requireValue(Number.isFinite(age)&&age>=policy.exchange.minimumAccountAgeMs,'account-age');
    const hero=JSON.parse(row.data);
    requireValue(hero&&typeof hero==='object'&&!Array.isArray(hero),'economy-wallet');
    const gold=hero.gold??0,xu=hero.xu??0;
    requireValue(balance(gold)&&balance(xu)&&balance(xu+amount),'economy-wallet');
    requireValue(gold>=cost,'insufficient-gold');
    const quota=await raw.prepare('SELECT used FROM economy_quota WHERE realm_id=? AND user_id=? AND period=? AND kind=?')
      .bind(policy.realmId,c.nd.id,period,'exchange').first();
    requireValue((quota?.used??0)+amount<=policy.exchange.weeklyLimit,'quota-exhausted');
    hero.gold=gold-cost;hero.xu=xu+amount;
    const result={receiptId:intent.receiptId,gold:hero.gold,xu:hero.xu,replayed:false};
    const ledger=(leg,currency,delta,after)=>raw.prepare(
      'INSERT INTO economy_ledger(realm_id,receipt_id,leg,user_id,character_id,currency,delta,balance_after,reason,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(policy.realmId,intent.receiptId,leg,c.nd.id,row.id,currency,delta,after,'exchange',now);
    try {
      await chayNT(raw,[
        raw.prepare('INSERT INTO economy_quota(realm_id,user_id,period,kind,used) VALUES(?,?,?,?,0) ON CONFLICT DO NOTHING')
          .bind(policy.realmId,c.nd.id,period,'exchange'),
        raw.prepare('UPDATE economy_quota SET used=used+? WHERE realm_id=? AND user_id=? AND period=? AND kind=? AND used<=?')
          .bind(amount,policy.realmId,c.nd.id,period,'exchange',policy.exchange.weeklyLimit-amount),chanNT(raw),
        ...activityWrite(raw,c.nd.id,intent.slot,hero,row),
        raw.prepare('INSERT INTO economy_receipts(realm_id,receipt_id,user_id,character_id,period,policy_version,intent_hash,result,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
          .bind(policy.realmId,intent.receiptId,c.nd.id,row.id,period,policy.version,intentHash,JSON.stringify(result),now),
        ledger(0,'gold',-cost,hero.gold),ledger(1,'xu',amount,hero.xu),
      ]);
      c.env.DB._ver?.set(c.nd.id+':'+intent.slot,row.ver+1);
      return result;
    } catch(error) {
      // A competing identical request may have committed before this batch.
      const committed=await receipt();
      if(committed)return replay(committed);
      if(!(error instanceof XungDot))throw error;
    }
  }
  throw new XungDot();
}
