import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {strictDB} from './economy-test-db.mjs';
import {reconcileWallets} from '../src/wallet-reconciliation.js';

const migration=()=>readFileSync(new URL('../staging-migrations/0020_wallet_journal.sql',import.meta.url),'utf8');
function fixture(){
  const db=strictDB();db.sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'fixture','x','x')").run();
  db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').run(JSON.stringify({gold:100,xu:0}));
  db.sqlite.exec(migration());return db;
}
test('wallet journal baselines existing balances and records inserts/updates/deletes atomically',()=>{
  const db=fixture();try {
    const change=(id,gold,xu=0)=>db.sqlite.prepare('UPDATE characters SET data=? WHERE id=?').run(JSON.stringify({gold,xu}),id);
    change(1,120);change(1,120); // unchanged wallet does not add noise
    db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(2,1,1,?)').run(JSON.stringify({gold:30,xu:2}));
    db.sqlite.prepare('DELETE FROM characters WHERE id=2').run();
    const rows=db.sqlite.prepare('SELECT * FROM wallet_journal ORDER BY id').all();
    assert.equal(rows.filter(r=>r.kind==='baseline').length,2);
    assert.equal(rows.filter(r=>r.kind==='update').length,1);
    assert.equal(rows.reduce((n,r)=>n+(r.currency==='gold'?r.delta:0),0),120);
    assert.equal(rows.reduce((n,r)=>n+(r.currency==='xu'?r.delta:0),0),0);
    assert.equal(rows.find(r=>r.kind==='update').source,'unclassified');
    assert.equal(rows.find(r=>r.kind==='update').before_balance,100);
    assert.equal(rows.find(r=>r.kind==='update').after_balance,120);
    assert.throws(()=>db.sqlite.exec('UPDATE wallet_journal SET delta=0'),/journal-immutable/);
    assert.throws(()=>db.sqlite.exec('DELETE FROM wallet_journal'),/journal-immutable/);
    db.sqlite.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON wallet_journal BEGIN SELECT RAISE(ABORT,'audit-failure'); END;");
    assert.throws(()=>change(1,999),/audit-failure/);
    assert.equal(JSON.parse(db.sqlite.prepare('SELECT data FROM characters WHERE id=1').get().data).gold,120);
  } finally {db.sqlite.close();}
});
test('transfers are not new server money; invalid balances cannot escape the journal',()=>{
  const db=fixture();try {
    db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(2,1,1,?)').run(JSON.stringify({gold:0,xu:0}));
    const total=()=>db.sqlite.prepare("SELECT SUM(delta) n FROM wallet_journal WHERE currency='gold'").get().n;
    db.sqlite.exec("BEGIN; UPDATE characters SET data=json_set(data,'$.gold',50) WHERE id=1; UPDATE characters SET data=json_set(data,'$.gold',45) WHERE id=2; COMMIT;");
    assert.equal(total(),95); // 50 transfer with 5 fee, net sink is5
    for(const gold of [-1,1.5,'10',Number.MAX_SAFE_INTEGER+1]) {
      assert.throws(()=>db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify({gold,xu:0})),/wallet-balance/);
      assert.equal(total(),95);
    }
  } finally {db.sqlite.close();}
});

test('reconciliation reports exact totals beyond JS safe aggregate and keeps attribution incomplete',async()=>{
  const db=fixture();try {
    for(const [id,slot] of [[1,0],[2,1]]) {
      db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data')
        .run(id,1,slot,JSON.stringify({gold:Number.MAX_SAFE_INTEGER,xu:0}));
    }
    const report=await reconcileWallets(db);
    assert.equal(report.sourceAttribution,'incomplete');assert.ok(report.unclassifiedMovements>0);
    assert.equal(report.currencies[0].current,'18014398509481982');
    assert.deepEqual(report.currencies.map(r=>r.drift),['0','0']);
    db.sqlite.exec('DROP TRIGGER wallet_journal_update');
    db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.gold',9007199254740990) WHERE id=1");
    assert.equal((await reconcileWallets(db)).currencies[0].drift,'-1');
  }finally{db.sqlite.close();}
});

test('report observes one snapshot while a valid wallet mutation arrives',async()=>{
  const db=fixture();try {
    const prepare=db.prepare;let reads=0;
    db.prepare=sql=>{
      const statement=prepare(sql);return {...statement,all:async()=>{
        const result=await statement.all();reads++;
        if(reads===1)db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.gold',125) WHERE id=1");
        return result;
      }};
    };
    const report=await reconcileWallets(db);
    assert.deepEqual(report.currencies.map(r=>r.drift),['0','0']);assert.equal(reads,1);
  }finally{db.sqlite.close();}
});
