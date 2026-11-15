import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {strictDB} from './economy-test-db.mjs';

const load=()=>import('../src/supporter.js');
function fixture(realm='ctc') {
  const db=strictDB();
  db.sqlite.exec('CREATE TABLE characters(id INTEGER PRIMARY KEY,user_id INTEGER,slot INTEGER,data TEXT,ver INTEGER DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL);');
  for(const path of ['0018_two_realms_economy.sql','0019_supporter_entitlements.sql'])
    db.sqlite.exec(readFileSync(new URL('../staging-migrations/'+path,import.meta.url),'utf8'));
  for(let slot=0;slot<2;slot++)db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,?,?)').run(slot+1,1,slot,JSON.stringify({gold:1000,xu:500,bag:[],lvl:50}));
  const c={env:{REALM_ID:realm,DB:db},nd:{id:1}};
  const intent=(requestId='one',slot=0)=>({requestId,slot,characterId:slot+1,sku:'supporter-badge-v1'});
  const hero=(slot=0)=>JSON.parse(db.sqlite.prepare('SELECT data FROM characters WHERE id=?').get(slot+1).data);
  return {db,c,intent,hero};
}
test('badge consumes exactly 100 xu and creates an account entitlement, never a combat item',async()=>{
  const {purchaseSupporter}=await load();
  for(const realm of ['ctc','phlt']) {const f=fixture(realm);try {
    const before=f.hero(),r=await purchaseSupporter(f.c,f.intent());
    assert.equal(r.owned,true);assert.equal(f.hero().xu,400);
    assert.deepEqual({...f.hero(),xu:before.xu},before);
    assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM supporter_entitlements').get().n,1);
    assert.equal(f.db.sqlite.prepare('SELECT delta FROM economy_ledger').get().delta,-100);
  }finally{f.db.sqlite.close();}}
});
test('duplicate purchase and two slots racing never charge twice',async()=>{
  const {purchaseSupporter}=await load(),f=fixture();try {
    const duplicate=await Promise.all(Array.from({length:8},()=>purchaseSupporter(f.c,f.intent())));
    assert.equal(duplicate.filter(r=>!r.replayed).length,1);assert.equal(f.hero().xu,400);
    await assert.rejects(purchaseSupporter(f.c,f.intent('different',1)),/supporter-owned/);
    assert.equal(f.hero(1).xu,500);
  }finally{f.db.sqlite.close();}
  const g=fixture();try {
    const out=await Promise.allSettled([purchaseSupporter(g.c,g.intent('a')),purchaseSupporter(g.c,g.intent('b',1))]);
    assert.equal(out.filter(x=>x.status==='fulfilled').length,1);assert.equal(g.hero().xu+g.hero(1).xu,900);
  }finally{g.db.sqlite.close();}
});
test('failed ledger writes roll back badge, balance and receipt',async()=>{
  const {purchaseSupporter}=await load();
  for(let boundary=0;boundary<5;boundary++){const f=fixture();try {
    f.db.failAfter=boundary;
    await assert.rejects(purchaseSupporter(f.c,f.intent()),/injected-batch-failure/);
    assert.equal(f.hero().xu,500);
    for(const table of ['supporter_entitlements','economy_receipts','economy_ledger'])
      assert.equal(f.db.sqlite.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n,0);
  }finally{f.db.sqlite.close();}}
});
test('insufficient funds, unknown SKU and changed character are refused',async()=>{
  const {purchaseSupporter}=await load(),f=fixture();try {
    await assert.rejects(purchaseSupporter(f.c,{...f.intent(),sku:'stat-boost'}),/supporter-input/);
    await assert.rejects(purchaseSupporter(f.c,{...f.intent(),characterId:99}),/character-changed/);
    f.db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.xu',99) WHERE id=1");
    await assert.rejects(purchaseSupporter(f.c,f.intent()),/insufficient-xu/);
    assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM supporter_entitlements').get().n,0);
  }finally{f.db.sqlite.close();}
});
