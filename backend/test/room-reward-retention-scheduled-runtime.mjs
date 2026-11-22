// Invoke the actual bundled scheduled handler against persistent local D1.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_audit.cjs'));
const {Miniflare}=require('miniflare'),{build}=require('esbuild');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'vltk-retention-scheduled-'));
const built=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,metafile:true,format:'esm',platform:'browser',target:'es2022'});
for(const name of ['room-reward-retention.js','room-reward-retention-job.js'])assert.ok(Object.keys(built.metafile.inputs).some(path=>path.replaceAll('\\','/').endsWith('backend/src/'+name)));
console.log('BUNDLE',JSON.stringify({bytes:built.outputFiles[0].contents.length,sha256:createHash('sha256').update(built.outputFiles[0].contents).digest('hex')}));
const cron='*/10 * * * *',producer='combat:'+'c'.repeat(64),old=Date.now()-8*86400000;
const options={cf:false,resourcePersistencePath:temp,workers:[...['disabled','enabled'].map(name=>({name,modules:true,script:built.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'retention-scheduled-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{REALM_COMPAT:'1',ROOM_REWARD_RETENTION_ENABLED:name==='enabled'?'1':'0'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}))]};
const create=()=>new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
let mf=create(),db,enabled,seq=0;
const count=async table=>(await db.prepare('SELECT COUNT(*) n FROM '+table).first()).n;
const state=()=>db.prepare('SELECT * FROM room_reward_retention_job').first();
const fire=worker=>worker.scheduled({cron,scheduledTime:Date.now()});
async function seed(n){
 const statements=[];for(let i=0;i<n;i++){const next=++seq,id='s'+String(next).padStart(6,'0');statements.push(db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,1,319,10,?,1)').bind(id,'{"kind":"qcKq"}'),db.prepare('INSERT INTO room_reward_positions(receipt_id,producer,sequence,published_at) VALUES(?,?,?,?)').bind(id,producer,next,old));}
 await db.batch(statements);await db.prepare('INSERT INTO room_reward_checkpoints(producer,sequence,updated_at) VALUES(?,?,?) ON CONFLICT(producer) DO UPDATE SET sequence=excluded.sequence').bind(producer,seq,Date.now()).run();
}
try{
 db=await mf.getD1Database('DB','enabled');const schema=new DatabaseSync(':memory:');
 try{schema.exec(readFileSync(join(root,'backend/schema.sql'),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 await db.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'scheduled','fixture','fixture')").run();await db.prepare("INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{\"lvl\":75,\"exp\":0}')").run();
 await seed(600);const disabled=await mf.getWorker('disabled');enabled=await mf.getWorker('enabled');
 assert.equal((await fire(disabled)).outcome,'ok');assert.equal(await count('room_reward_retention_job'),0);assert.equal(await count('room_rewards'),600);
 assert.equal((await enabled.scheduled({cron:'0 0 * * *',scheduledTime:Date.now()})).outcome,'ok');assert.equal(await count('room_reward_retention_job'),0);
 assert.equal((await fire(enabled)).outcome,'ok');assert.equal(await count('room_rewards'),100);assert.equal((await state()).cursor_id,'s000500');assert.equal((await state()).last_scanned,500);assert.equal((await state()).lease_token,null);
 console.log('PASS actual scheduled handler honors disabled and unknown-cron gates and the 500-position budget');
 await mf.dispose();mf=create();db=await mf.getD1Database('DB','enabled');enabled=await mf.getWorker('enabled');
 assert.equal((await fire(enabled)).outcome,'ok');assert.equal(await count('room_rewards'),0);assert.equal((await state()).total_deleted,600);assert.equal((await state()).cursor_id,null);assert.equal((await state()).runs,2);
 console.log('PASS a cold Worker resumes its persisted cursor and completes the previous cycle');
 await seed(150);await db.prepare("CREATE TRIGGER fail_retention_cursor BEFORE UPDATE OF cursor_at ON room_reward_retention_job BEGIN SELECT RAISE(ABORT,'cursor injected failure'); END").run();
 const failure=await fire(enabled);assert.equal(failure.outcome,'exception');assert.equal(await count('room_rewards'),50);assert.equal((await state()).last_error,'retention-run-failed');assert.equal((await state()).failures,1);assert.equal((await state()).total_deleted,600);assert.equal((await state()).lease_token,null);
 await db.prepare('DROP TRIGGER fail_retention_cursor').run();assert.equal((await fire(enabled)).outcome,'ok');assert.equal(await count('room_rewards'),0);assert.equal((await state()).total_deleted,650);assert.equal((await state()).last_error,null);
 console.log('PASS scheduled failure after deletion surfaces and recovers without inventing deletion totals');
 await seed(1);await db.prepare("CREATE TRIGGER fail_retention_acquire BEFORE INSERT ON room_reward_retention_job BEGIN SELECT RAISE(ABORT,'acquire injected outage'); END").run();
 assert.equal((await fire(enabled)).outcome,'exception');assert.equal(await count('room_rewards'),1);assert.equal((await state()).lease_token,null);await db.prepare('DROP TRIGGER fail_retention_acquire').run();assert.equal((await fire(enabled)).outcome,'ok');assert.equal(await count('room_rewards'),0);
 console.log('PASS an acquisition outage does not strand a lease and the next scheduled event recovers');
 await seed(1);const runs=(await state()).runs;await db.prepare("UPDATE room_reward_retention_job SET lease_token='held-local-test',lease_until=?").bind(Date.now()+120000).run();
 const overlap=await Promise.all([fire(enabled),fire(enabled)]);assert.ok(overlap.every(r=>r.outcome==='ok'));assert.equal((await state()).runs,runs);assert.equal(await count('room_rewards'),1);assert.equal((await state()).lease_token,'held-local-test');
 await db.prepare('UPDATE room_reward_retention_job SET lease_until=?').bind(Date.now()-1).run();assert.equal((await fire(enabled)).outcome,'ok');assert.equal(await count('room_rewards'),0);assert.equal((await state()).lease_token,null);
 assert.equal(JSON.parse((await db.prepare('SELECT data FROM characters WHERE id=1').first()).data).exp,0);assert.equal((await db.prepare('SELECT sequence FROM room_reward_checkpoints WHERE producer=?').bind(producer).first()).sequence,seq);
 console.log('PASS real D1 lease exclusion and expired takeover preserve source checkpoints and character EXP');
}finally{
 await mf.dispose();const path=resolve(temp);if(dirname(path)!==resolve(tmpdir())||!basename(path).startsWith('vltk-retention-scheduled-'))throw Error('unsafe scheduled cleanup');rmSync(path,{recursive:true,force:true});
}
