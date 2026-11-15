import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {strictDB} from './economy-test-db.mjs';

const load=()=>import('../src/economy.js');
const NOW=Date.parse('2026-11-14T05:00:00Z');
const initialGold=1_000_000_000;
function fixture({realm='ctc',schema=true}={}) {
  const db=strictDB();
  db.sqlite.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,tao_luc TEXT NOT NULL);
    CREATE TABLE characters(id INTEGER PRIMARY KEY,user_id INTEGER,slot INTEGER,data TEXT NOT NULL,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot));
    CREATE TABLE chan_nt(x INTEGER NOT NULL);
    INSERT INTO users VALUES(1,'2026-11-01 00:00:00');`);
  if(schema) db.sqlite.exec(readFileSync(new URL('../staging-migrations/0018_two_realms_economy.sql',import.meta.url),'utf8'));
  for(let slot=0;slot<2;slot++) db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,?,?)').run(slot+1,1,slot,JSON.stringify({name:'Actor'+slot,gold:initialGold,xu:0,bag:[]}));
  const c={env:{REALM_ID:realm,DB:db},nd:{id:1},now:()=>NOW};
  const intent=(id='req-one',slot=0,n=1)=>({receiptId:id,uid:1,slot,characterId:slot+1,kind:'exchange',policyVersion:1,period:'2026-11-09',goldDelta:-5_000_000*n,xuDelta:n,quotaDelta:n});
  const hero=(slot=0)=>JSON.parse(db.sqlite.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=?').get(slot).data);
  const count=table=>Number(db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n);
  return {db,c,intent,hero,count};
}

test('exchange updates wallet, account quota, receipt and both ledger legs atomically',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    const r=await settleEconomy(f.c,f.intent());
    assert.equal(r.gold,995_000_000);assert.equal(r.xu,1);assert.equal(r.replayed,false);
    assert.equal(f.hero().gold,r.gold);assert.equal(f.count('economy_receipts'),1);assert.equal(f.count('economy_ledger'),2);
    assert.equal(f.db.sqlite.prepare('SELECT used FROM economy_quota').get().used,1);
  } finally {f.db.sqlite.close();}
});
test('replay and 12 duplicate concurrent requests mint only once',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    const out=await Promise.all(Array.from({length:12},()=>settleEconomy(f.c,f.intent())));
    assert.equal(out.filter(r=>!r.replayed).length,1);assert.equal(f.hero().xu,1);assert.equal(f.count('economy_receipts'),1);
    const r=await settleEconomy({...f.c,now:()=>NOW+8*86400000},f.intent());
    assert.equal(r.replayed,true);assert.equal(f.hero().xu,1);
    const noPeriod={...f.intent()};delete noPeriod.period;
    assert.equal((await settleEconomy({...f.c,now:()=>NOW+8*86400000},noPeriod)).replayed,true);
  } finally {f.db.sqlite.close();}
});
test('same receipt with changed amount is a conflict, not another debit',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    await settleEconomy(f.c,f.intent());
    await assert.rejects(settleEconomy(f.c,f.intent('req-one',0,2)),/receipt-conflict/);
    assert.equal(f.hero().xu,1);assert.equal(f.hero().gold,995_000_000);
  } finally {f.db.sqlite.close();}
});
test('two slots race for one remaining account-wide allowance',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    f.db.sqlite.exec("INSERT INTO economy_quota VALUES('ctc',1,'2026-11-09','exchange',69)");
    const out=await Promise.allSettled([settleEconomy(f.c,f.intent('slot-zero')),settleEconomy(f.c,f.intent('slot-one',1))]);
    assert.equal(out.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(f.hero(0).xu+f.hero(1).xu,1);assert.equal(f.db.sqlite.prepare('SELECT used FROM economy_quota').get().used,70);
  } finally {f.db.sqlite.close();}
});
test('failure at every batch boundary rolls back assets and all economy rows',async()=>{
  const {settleEconomy}=await load();
  for(let boundary=0;boundary<8;boundary++) {
    const f=fixture();try {
      f.db.failAfter=boundary;
      await assert.rejects(settleEconomy(f.c,f.intent()),/injected-batch-failure/);
      assert.equal(f.hero().gold,initialGold);assert.equal(f.hero().xu,0);
      for(const table of ['economy_receipts','economy_ledger','economy_quota']) assert.equal(f.count(table),0);
    } finally {f.db.sqlite.close();}
  }
});
test('a concurrent game write is retained on CAS retry',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    f.db.beforeBatch=()=>f.db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.gold',1000000007),ver=ver+1 WHERE id=1");
    const r=await settleEconomy(f.c,f.intent());
    assert.equal(r.gold,995_000_007);assert.equal(f.hero().gold,r.gold);assert.equal(f.hero().xu,1);
  } finally {f.db.sqlite.close();}
});
test('PHLT denies exchange with no wallet or accounting side effects',async()=>{
  const {settleEconomy}=await load(),f=fixture({realm:'phlt'});
  try {
    await assert.rejects(settleEconomy(f.c,f.intent()),/mint-forbidden/);
    assert.equal(f.hero().gold,initialGold);assert.equal(f.count('economy_receipts'),0);
  } finally {f.db.sqlite.close();}
});
test('young accounts and insufficient money cannot consume quota',async()=>{
  const {settleEconomy}=await load();
  for(const state of ['young','poor']) {const f=fixture();try {
    if(state==='young') f.db.sqlite.exec("UPDATE users SET tao_luc='2026-11-14 04:00:00'");
    else f.db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.gold',1) WHERE id=1");
    await assert.rejects(settleEconomy(f.c,f.intent()),new RegExp(state==='young'?'account-age':'insufficient-gold'));
    assert.equal(f.count('economy_quota'),0);assert.equal(f.count('economy_receipts'),0);
  }finally{f.db.sqlite.close();}}
});
test('ownership, period, deltas and safe integer checks are server controlled',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    for(const patch of [{uid:2},{slot:3},{characterId:999},{goldDelta:-1},{quotaDelta:0},{xuDelta:-1},{xuDelta:1.5},{xuDelta:Number.MAX_SAFE_INTEGER},{period:'2026-11-02'},{policyVersion:2},{receiptId:'x'.repeat(129)}]) {
      await assert.rejects(settleEconomy(f.c,{...f.intent(),...patch}));
    }
    assert.equal(f.hero().gold,initialGold);assert.equal(f.count('economy_receipts'),0);
  } finally {f.db.sqlite.close();}
});
test('receipt cannot be rebound to a replacement character in the same slot',async()=>{
  const {settleEconomy}=await load(),f=fixture();
  try {
    await settleEconomy(f.c,f.intent());
    f.db.sqlite.exec('UPDATE characters SET id=99 WHERE id=1');
    await assert.rejects(settleEconomy(f.c,f.intent()),/character-changed/);
    await assert.rejects(settleEconomy(f.c,{...f.intent(),characterId:99}),/receipt-conflict/);
    assert.equal(f.hero().xu,1);
  } finally {f.db.sqlite.close();}
});
test('missing schema fails closed instead of silently creating accounting tables',async()=>{
  const {settleEconomy}=await load(),f=fixture({schema:false});
  try {await assert.rejects(settleEconomy(f.c,f.intent()),/no such table/);assert.equal(f.hero().gold,initialGold);}
  finally {f.db.sqlite.close();}
});
test('donation claims without a verified payment adapter are not mint authority',async()=>{
  const {settleEconomy}=await load(),f=fixture({realm:'phlt'});
  try {await assert.rejects(settleEconomy(f.c,{...f.intent(),kind:'donation',verified:true}),/source-unavailable/);assert.equal(f.hero().xu,0);}
  finally {f.db.sqlite.close();}
});
