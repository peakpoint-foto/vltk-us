import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {awardWeeklyProgress,weeklyStatus,weeklyPveRuns} from '../src/weekly-progress.js';
const runtimePath=process.env.AUDIT_MINIFLARE||(process.env.AUDIT_TOOL_MODULES?process.env.AUDIT_TOOL_MODULES+'/miniflare/dist/src/index.js':'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js');
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'weekly-local',modules:true,script:'export default {fetch(){return new Response("local");}}',d1Databases:{CTC:'weekly-ctc-local',PHLT:'weekly-phlt-local'},compatibilityDate:'2026-11-01'}));
try {
  for(const REALM_ID of ['ctc','phlt']) {
    const DB=await runtime.getD1Database(REALM_ID.toUpperCase());
    await DB.exec('CREATE TABLE characters(id INTEGER PRIMARY KEY,user_id INTEGER,slot INTEGER,data TEXT,ver INTEGER DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL);');
    const sql=readFileSync(new URL('../staging-migrations/0021_weekly_progress.sql',import.meta.url),'utf8');
    await DB.batch(sql.split(';').map(s=>s.trim()).filter(Boolean).map(s=>DB.prepare(s)));
    for(const slot of [0,1])await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,1,?,?)').bind(slot+1,slot,JSON.stringify({gold:118,xu:0,viTri:{z:53},taskPc:{1065:100}})).run();
    const c={env:{DB,REALM_ID},nd:{id:1},now:()=>Date.parse('2026-11-14T05:00:00Z')};
    const intent=(runId,slot=0)=>({runId,slot,characterId:slot+1,source:'verified-npc-objective'});
    const same=await Promise.all(Array.from({length:8},()=>awardWeeklyProgress(c,intent('same'))));
    assert.equal(same.filter(r=>!r.replayed).length,1);
    await DB.prepare('UPDATE weekly_totals SET marks=10').run();
    const race=await Promise.allSettled([awardWeeklyProgress(c,intent('last0')),awardWeeklyProgress(c,intent('last1',1))]);
    assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal((await weeklyStatus(c.env,1,c.now())).total,12);
    await DB.prepare('UPDATE weekly_totals SET marks=0').run();
    await DB.prepare('UPDATE weekly_sources SET marks=0').run();
    await DB.prepare("CREATE TRIGGER fail_weekly BEFORE INSERT ON weekly_receipts BEGIN SELECT RAISE(ABORT,'weekly-fixture-failure'); END").run();
    const before=(await DB.prepare('SELECT data FROM characters ORDER BY id').all()).results;
    await assert.rejects(()=>awardWeeklyProgress(c,intent('fail')),/weekly-fixture-failure/);
    assert.deepEqual((await DB.prepare('SELECT data FROM characters ORDER BY id').all()).results,before);
    assert.equal((await weeklyStatus(c.env,1,c.now())).total,0);
    await DB.prepare('INSERT INTO weekly_kills VALUES(?,1,?,100,0)').bind(REALM_ID,'2026-11-09').run();
    await assert.rejects(()=>awardWeeklyProgress(c,{...intent('kill-fail'),source:'verified-kill-objective'}),/weekly-fixture-failure/);
    assert.equal((await DB.prepare('SELECT spent FROM weekly_kills').first()).spent,0);
    await DB.prepare('DROP TRIGGER fail_weekly').run();
    await DB.prepare('INSERT INTO weekly_sources(realm_id,user_id,week,source,marks) VALUES(?,1,?, ?,6)').bind(REALM_ID,'2026-11-02','verified-kill-objective').run();
    for(const name of ['0022_pve_runs.sql','0023_weekly_pve.sql']){
      const migration=readFileSync(new URL('../staging-migrations/'+name,import.meta.url),'utf8');
      await DB.batch(migration.split(';').map(s=>s.trim()).filter(Boolean).map(s=>DB.prepare(s)));
    }
    assert.equal((await DB.prepare('SELECT COUNT(*) n FROM weekly_receipts').first()).n,2,'existing receipts survive migration');
    assert.equal((await DB.prepare("SELECT marks FROM weekly_sources WHERE week='2026-11-02'").first()).marks,6,'nonzero source marks survive migration');
    const now=c.now(),state={runId:'native-pve',phase:'finished',wave:28,total:28,kills:617,seq:70,finishedAt:now-1000,actor:{uid:1,slot:0,characterId:1}};
    await DB.prepare("INSERT INTO pve_runs(realm_id,run_id,user_id,slot,character_id,activity,request_id,intent_hash,policy_version,cap,day,status,data,result,created_at,settled_at) VALUES(?,'native-pve',1,0,1,'va','native-entry','fixture',1,1,'2026-11-14','settled',?,?,?,?)")
      .bind(REALM_ID,JSON.stringify(state),JSON.stringify({completed:true,kills:617}),now-60000,now).run();
    const pve={...intent('pve-native-pve'),pveRunId:'native-pve',source:'verified-pve-run'};
    assert.equal((await weeklyPveRuns(c.env,1,now)).length,1);
    await DB.prepare("CREATE TRIGGER fail_pve_weekly BEFORE INSERT ON weekly_receipts BEGIN SELECT RAISE(ABORT,'pve-receipt-failure'); END").run();
    await assert.rejects(()=>awardWeeklyProgress(c,pve),/pve-receipt-failure/);
    assert.equal((await weeklyStatus(c.env,1,now)).pveMarks,0);assert.equal((await DB.prepare('SELECT ver FROM pve_runs').first()).ver,0);
    await DB.prepare('DROP TRIGGER fail_pve_weekly').run();
    const claims=await Promise.all(Array.from({length:8},()=>awardWeeklyProgress(c,pve)));
    assert.equal(claims.filter(r=>!r.replayed).length,1);assert.equal((await weeklyStatus(c.env,1,now)).pveMarks,2);
    assert.equal((await weeklyPveRuns(c.env,1,now)).length,0);
    console.log(`PASS ${REALM_ID} native D1 PvE migration preserves receipts, claim8 duplicate once and receipt failure rolls back proof+marks`);
    console.log(`PASS ${REALM_ID} local workerd weekly duplicate/race and receipt failure material+marks rollback (proof counters remain fixture-only)`);
  }
}finally{await runtime.dispose();}
