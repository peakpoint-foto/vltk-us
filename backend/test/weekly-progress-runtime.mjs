import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {strictDB} from './economy-test-db.mjs';
const load=()=>import('../src/weekly-progress.js');
const NOW=Date.parse('2026-11-14T05:00:00Z');
function fixture(realm='ctc') {
  const db=strictDB();db.sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0021_weekly_progress.sql',import.meta.url),'utf8'));
  db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'fixture','x','x')").run();
  for(let slot=0;slot<3;slot++)db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,?,?)')
    .run(slot+1,1,slot,JSON.stringify({gold:118,xu:0,bag:[],lvl:1,viTri:{z:53},taskPc:{1065:100}}));
  const c={env:{DB:db,REALM_ID:realm},nd:{id:1},now:()=>NOW};
  const intent=(runId,source='verified-npc-objective',slot=0)=>({runId,source,slot,characterId:slot+1});
  const hero=(slot=0)=>JSON.parse(db.sqlite.prepare('SELECT data FROM characters WHERE id=?').get(slot+1).data);
  return {db,c,intent,hero};
}
test('four verified kill objectives and two deliveries reach12 marks; all slots share caps',async()=>{
  const {awardWeeklyProgress,weeklyStatus}=await load();
  for(const realm of ['ctc','phlt']) {const f=fixture(realm);try {
    f.db.sqlite.prepare('INSERT INTO weekly_kills VALUES(?,1,?,400,0)').run(realm,'2026-11-09');
    for(let i=0;i<4;i++)assert.equal((await awardWeeklyProgress(f.c,f.intent('kill'+i,'verified-kill-objective',i%3))).total,(i+1)*2);
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('kill5','verified-kill-objective')),/weekly-source-cap/);
    assert.equal((await awardWeeklyProgress(f.c,f.intent('npc1'))).total,10);
    assert.equal((await awardWeeklyProgress(f.c,f.intent('npc2','verified-npc-objective',1))).total,12);
    const before=f.hero();await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('npc3')),/weekly-total-cap/);
    assert.deepEqual(f.hero(),before);assert.equal((await weeklyStatus(f.c.env,1,NOW)).total,12);
    assert.equal(f.hero().taskPc[1065],95);assert.equal(f.hero(1).taskPc[1065],95);
    assert.equal(f.hero().gold,118);assert.equal(f.hero().xu,0);
  }finally{f.db.sqlite.close();}}
});
test('duplicates, insufficient proof/items and replacement identity cannot double-spend',async()=>{
  const {awardWeeklyProgress}=await load();const f=fixture();try {
    const results=await Promise.all(Array.from({length:8},()=>awardWeeklyProgress(f.c,f.intent('same'))));
    assert.equal(results.filter(r=>!r.replayed).length,1);assert.equal(f.hero().taskPc[1065],95);
    await assert.rejects(()=>awardWeeklyProgress(f.c,{...f.intent('same'),slot:1,characterId:2}),/weekly-receipt-conflict/);
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('fake-kill','verified-kill-objective')),/weekly-kills/);
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify({viTri:{z:53},taskPc:{1065:4},gold:118,xu:0}));
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('poor')),/weekly-items/);
    f.db.sqlite.prepare('DELETE FROM characters WHERE id=1').run();
    f.db.sqlite.prepare('INSERT INTO characters VALUES(99,1,0,?,datetime(\'now\'),0)').run(JSON.stringify({viTri:{z:53},taskPc:{1065:100}}));
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('same')),/weekly-character/);
  }finally{f.db.sqlite.close();}
});
test('failure at every batch boundary rolls back materials, marks and receipt',async()=>{
  const {awardWeeklyProgress}=await load();
  for(let boundary=0;boundary<9;boundary++) {const f=fixture();try {
    const before=f.hero();f.db.failAfter=boundary;
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('fail')),/injected-batch-failure/);
    assert.deepEqual(f.hero(),before);assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM weekly_receipts').get().n,0);
    assert.equal(f.db.sqlite.prepare('SELECT coalesce(SUM(marks),0) n FROM weekly_totals').get().n,0);
  }finally{f.db.sqlite.close();}}
  for(let boundary=0;boundary<11;boundary++) {const f=fixture();try {
    f.db.sqlite.prepare("INSERT INTO weekly_kills VALUES('ctc',1,'2026-11-09',100,0)").run();f.db.failAfter=boundary;
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('kill-fail','verified-kill-objective')),/injected-batch-failure/);
    assert.equal(f.db.sqlite.prepare('SELECT spent FROM weekly_kills').get().spent,0);
    assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM weekly_receipts').get().n,0);
    assert.equal(f.db.sqlite.prepare('SELECT coalesce(SUM(marks),0) n FROM weekly_totals').get().n,0);
  }finally{f.db.sqlite.close();}}
});

test('last total allowance races across slots; CAS retries preserve concurrent wallet writes',async()=>{
  const {awardWeeklyProgress}=await load();const f=fixture();try {
    f.db.sqlite.prepare("INSERT INTO weekly_totals VALUES('ctc',1,'2026-11-09',10)").run();
    const race=await Promise.allSettled([awardWeeklyProgress(f.c,f.intent('last0')),awardWeeklyProgress(f.c,f.intent('last1','verified-npc-objective',1))]);
    assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(f.hero().taskPc[1065]+f.hero(1).taskPc[1065],195);
  }finally{f.db.sqlite.close();}
  const g=fixture();try {
    g.db.beforeBatch=()=>g.db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.gold',999) WHERE id=1");
    await awardWeeklyProgress(g.c,g.intent('cas'));assert.equal(g.hero().gold,999);assert.equal(g.hero().taskPc[1065],95);
  }finally{g.db.sqlite.close();}
});

test('input validation and week rollover keep old receipts recoverable without a new spend',async()=>{
  const {awardWeeklyProgress,weeklyStatus}=await load();const f=fixture();try {
    for(const input of [null,{},f.intent('bad','unknown'),{...f.intent('bad'),slot:3},{...f.intent('bad'),runId:'x/y'},{...f.intent('bad'),characterId:0}])
      await assert.rejects(()=>awardWeeklyProgress(f.c,input),/weekly-input/);
    await awardWeeklyProgress(f.c,f.intent('old'));
    f.c.now=()=>NOW+7*86400000;
    const replay=await awardWeeklyProgress(f.c,f.intent('old'));assert.equal(replay.replayed,true);assert.equal(replay.week,'2026-11-09');
    assert.equal(f.hero().taskPc[1065],95);assert.equal((await weeklyStatus(f.c.env,1,f.c.now())).total,0);
    assert.equal((await awardWeeklyProgress(f.c,f.intent('new'))).total,2);
  }finally{f.db.sqlite.close();}
});

test('strictRunId: id tất định theo lần thứ n; lệch trạng thái bị từ chối trước mọi ghi, replay vẫn được phục vụ',async()=>{
  const {awardWeeklyProgress,weeklyStatus,weeklyRequestId}=await load();const f=fixture();try {
    const strict=(runId,source='verified-npc-objective',slot=0)=>({...f.intent(runId,source,slot),strictRunId:true});
    const week='2026-11-09',snapshot=()=>JSON.stringify([f.db.sqlite.prepare('SELECT * FROM weekly_receipts').all(),f.db.sqlite.prepare('SELECT * FROM weekly_totals').all(),f.db.sqlite.prepare('SELECT * FROM weekly_sources').all(),f.hero()]);
    const status0=await weeklyStatus(f.c.env,1,NOW);
    assert.deepEqual(status0.next,{claimKills:'w1-'+week+'-k-0',deliver:'w1-'+week+'-d-0'});
    assert.equal(weeklyRequestId(week,'verified-npc-objective',4),'w1-'+week+'-d-2');
    // UUID / id sai khi chưa có receipt: từ chối, không ghi gì.
    const before=snapshot();
    for(const bad of ['0b7e5c1a-uuid','w1-'+week+'-d-1','w1-2026-11-02-d-0','w1-'+week+'-k-0'])
      await assert.rejects(()=>awardWeeklyProgress(f.c,strict(bad)),/weekly-request-id/);
    assert.equal(snapshot(),before);
    // Lần thứ 0 thành công; gửi lại cùng id (kể cả sau khi n đã tăng) là replay, không trừ thêm.
    const first=await awardWeeklyProgress(f.c,strict(status0.next.deliver));assert.equal(first.replayed,false);
    assert.equal(f.hero().taskPc[1065],95);
    const afterFirst=snapshot();
    const replay=await awardWeeklyProgress(f.c,strict(status0.next.deliver));assert.equal(replay.replayed,true);assert.equal(snapshot(),afterFirst);
    // Trạng thái mới cấp id mới; id cũ khác nhân vật vẫn là xung đột receipt, không phải id sai.
    const status1=await weeklyStatus(f.c.env,1,NOW);assert.equal(status1.next.deliver,'w1-'+week+'-d-1');
    await assert.rejects(()=>awardWeeklyProgress(f.c,strict(status0.next.deliver,'verified-npc-objective',1)),/weekly-receipt-conflict/);
    assert.equal((await awardWeeklyProgress(f.c,strict(status1.next.deliver,'verified-npc-objective',1))).total,4);
    // Hai tab cùng id cùng lúc: đúng một lần ghi.
    const status2=await weeklyStatus(f.c.env,1,NOW),meat=f.hero().taskPc[1065]+f.hero(1).taskPc[1065];
    const race=await Promise.allSettled(Array.from({length:6},()=>awardWeeklyProgress(f.c,strict(status2.next.deliver))));
    assert.ok(race.every(r=>r.status==='fulfilled'),'mọi lời gọi cùng id phải thành công hoặc replay');
    assert.equal(race.filter(r=>!r.value.replayed).length,1);
    assert.equal(f.hero().taskPc[1065]+f.hero(1).taskPc[1065],meat-5);
    // Nguồn kill dùng bộ đếm riêng; pve không bị ép định dạng này.
    f.db.sqlite.prepare("INSERT INTO weekly_kills VALUES('ctc',1,?,400,0)").run(week);
    assert.equal((await awardWeeklyProgress(f.c,strict('w1-'+week+'-k-0','verified-kill-objective'))).total,status2.total+2+2);
    // Sang tuần mới: id tuần cũ không dùng lại được; replay receipt cũ vẫn được phục vụ.
    f.c.now=()=>NOW+7*86400000;
    await assert.rejects(()=>awardWeeklyProgress(f.c,strict('w1-'+week+'-d-3')),/weekly-request-id/);
    assert.equal((await awardWeeklyProgress(f.c,strict(status0.next.deliver))).replayed,true);
    const nextWeek=await weeklyStatus(f.c.env,1,f.c.now());assert.equal(nextWeek.next.deliver,'w1-2026-11-16-d-0');
    assert.equal((await awardWeeklyProgress(f.c,strict(nextWeek.next.deliver))).total,2);
  }finally{f.db.sqlite.close();}
});
