import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {strictDB} from './economy-test-db.mjs';
import {awardWeeklyProgress,weeklyStatus} from '../src/weekly-progress.js';
const NOW=Date.parse('2026-11-14T05:00:00Z');
function fixture(realm='ctc'){
  const db=strictDB();
  for(const path of ['../schema.sql','../staging-migrations/0021_weekly_progress.sql','../staging-migrations/0022_pve_runs.sql'])db.sqlite.exec(readFileSync(new URL(path,import.meta.url),'utf8'));
  const migration=new URL('../staging-migrations/0023_weekly_pve.sql',import.meta.url);
  // Let RED exercise the missing producer rather than fail on a missing file.
  try{db.sqlite.exec(readFileSync(migration,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
  db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'fixture','x','x')").run();
  for(let slot=0;slot<3;slot++)db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,1,?,?)').run(slot+1,slot,JSON.stringify({gold:118,xu:0,viTri:{z:53}}));
  const c={env:{DB:db,REALM_ID:realm},nd:{id:1},now:()=>NOW};
  const add=(id,patch={})=>{
    const state={phase:'finished',runId:id,total:28,wave:28,kills:617,seq:70,finishedAt:NOW-1000,actor:{uid:1,slot:0,characterId:1},...patch.state};
    const result={completed:true,kills:617,...patch.result};
    db.sqlite.prepare("INSERT INTO pve_runs(realm_id,run_id,user_id,slot,character_id,activity,request_id,intent_hash,policy_version,cap,day,status,data,result,created_at,settled_at) VALUES(?,?,?,0,1,'va',?,'fixture',1,1,'2026-11-14',?,?,?, ?,?)")
      .run(realm,id,patch.uid??1,'entry-'+id,patch.status??'settled',JSON.stringify(state),JSON.stringify(result),NOW-60000,NOW);
  };
  const intent=id=>({slot:0,characterId:1,runId:'pve-'+id,pveRunId:id,source:'verified-pve-run'});
  return {db,c,add,intent};
}
test('one verified completed solo run earns2 marks once across retries and a week rollover in both realms',async()=>{
  for(const realm of ['ctc','phlt']){const f=fixture(realm);try{
    f.add('finished');const before=f.db.sqlite.prepare('SELECT data FROM characters').all();
    const results=await Promise.all(Array.from({length:8},()=>awardWeeklyProgress(f.c,f.intent('finished'))));
    assert.equal(results.filter(r=>!r.replayed).length,1);assert.equal(results[0].total,2);
    assert.equal((await weeklyStatus(f.c.env,1,NOW)).pveMarks,2);
    assert.deepEqual(f.db.sqlite.prepare('SELECT data FROM characters').all(),before,'marks issue no currency, items or stats');
    await assert.rejects(()=>awardWeeklyProgress(f.c,{...f.intent('finished'),runId:'another-request'}),/weekly-pve-id/);
    f.c.now=()=>NOW+7*86400000;
    assert.equal((await awardWeeklyProgress(f.c,f.intent('finished'))).week,'2026-11-09');
    assert.equal((await weeklyStatus(f.c.env,1,f.c.now())).total,0);
  }finally{f.db.sqlite.close();}}
});
test('client completion, active, abandoned, partial, AFK, foreign and previous-week runs are not proof',async()=>{
  const f=fixture();try{
    const bad=[{status:'active'},{state:{phase:'abandoned'}},{result:{completed:false}},{state:{kills:0}},{state:{kills:616}},
      {state:{seq:0}},{uid:2},{state:{finishedAt:NOW-7*86400000}},{state:{finishedAt:NOW+1}},
      {state:{actor:{uid:1,slot:1,characterId:2}}}];
    for(let i=0;i<bad.length;i++){
      const id='bad'+i;f.add(id,bad[i]);
      await assert.rejects(()=>awardWeeklyProgress(f.c,{...f.intent(id),completed:true,kills:617}),/weekly-pve-proof/);
    }
    assert.equal((await weeklyStatus(f.c.env,1,NOW)).total,0);
    f.add('real');await assert.rejects(()=>awardWeeklyProgress(f.c,{...f.intent('real'),slot:1,characterId:2}),/weekly-pve-proof/);
    f.db.sqlite.prepare('DELETE FROM characters WHERE id=1').run();
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('real')),/weekly-character/);
  }finally{f.db.sqlite.close();}
});
test('PvE shares the8 source and12 total account caps with other objectives',async()=>{
  const f=fixture();try{
    for(let i=0;i<5;i++)f.add('run'+i);
    for(let i=0;i<4;i++)await awardWeeklyProgress(f.c,f.intent('run'+i));
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('run4')),/weekly-source-cap/);
    f.db.sqlite.prepare('UPDATE weekly_totals SET marks=12').run();
    f.db.sqlite.prepare('UPDATE weekly_sources SET marks=6').run();
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('run4')),/weekly-total-cap/);
  }finally{f.db.sqlite.close();}
});
test('duplicate committed between receipt and cap reads recovers saved success at the last allowance',async()=>{
  for(const cap of ['total','source']){const f=fixture();try{
    f.add('last');
    f.db.sqlite.prepare("INSERT INTO weekly_totals VALUES('ctc',1,'2026-11-09',?)").run(cap==='total'?10:6);
    f.db.sqlite.prepare("INSERT INTO weekly_sources VALUES('ctc',1,'2026-11-09','verified-pve-run',6)").run();
    const prepare=f.db.prepare.bind(f.db);let committed=false;
    f.db.prepare=sql=>{
      const statement=prepare(sql);if(!sql.startsWith('SELECT\n    coalesce'))return statement;
      return {...statement,bind:(...args)=>{
        const bound=statement.bind(...args);return {...bound,first:async()=>{
          if(!committed){committed=true;await awardWeeklyProgress(f.c,f.intent('last'));}
          return bound.first();
        }};
      }};
    };
    const replay=await awardWeeklyProgress(f.c,f.intent('last'));assert.equal(replay.replayed,true);
    assert.equal(replay.total,cap==='total'?12:8);assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM weekly_receipts').get().n,1);
  }finally{f.db.sqlite.close();}}
});
test('every PvE claim write boundary rolls back marks and receipt; proof races cannot grant twice',async()=>{
  for(let boundary=0;boundary<11;boundary++){
    const f=fixture();try{
      f.add('rollback');f.db.failAfter=boundary;
      await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('rollback')),/injected-batch-failure/);
      assert.equal((await weeklyStatus(f.c.env,1,NOW)).total,0);
      assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM weekly_receipts').get().n,0);
    }finally{f.db.sqlite.close();}
  }
  const f=fixture();try{
    f.add('raced');f.db.beforeBatch=()=>f.db.sqlite.prepare("UPDATE pve_runs SET data=json_set(data,'$.phase','abandoned'),ver=ver+1").run();
    await assert.rejects(()=>awardWeeklyProgress(f.c,f.intent('raced')),/weekly-pve-proof/);
    assert.equal((await weeklyStatus(f.c.env,1,NOW)).total,0);
  }finally{f.db.sqlite.close();}
});
