import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {saveRevision,readEditable,listRevisions,restoreRevision,setEditorRole} from '../src/cms-revisions.js';
import {contentRole,canPublish} from '../src/cms-policy.js';
const sqlite=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0028_cms_revisions.sql'])sqlite.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
for(const [id,admin] of [[1,1],[2,0],[3,0]])sqlite.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES (?,?,?,?,?)').run(id,'cms_user_'+id,'unused','unused',admin);
const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>sqlite.prepare(sql).get(...args)||null,all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})});
let batchQueue=Promise.resolve();
const env={DB:{prepare:statement,batch:statements=>{
  const task=batchQueue.then(async()=>{sqlite.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}});
  batchQueue=task.catch(()=>{});return task;
}}};
const admin={id:1,admin:1},editor={id:2,admin:0},player={id:3,admin:0};
const post=()=>({title:'A guide',slug:'cms-guide',type:'guide',status:'draft',content:'Initial content',excerpt:'Short description',image:'',seo_title:'',seo_description:'',og_image:'',published_at:'2026-11-10 00:00:00',entityKeys:['medicine:potion:1']});
let id;
test('editor role does not grant game admin and only admin may assign roles',async()=>{
  await assert.rejects(()=>setEditorRole(env,editor,3,'editor'),e=>e.status===403);
  await setEditorRole(env,admin,2,'editor');assert.equal(await contentRole(env,editor),'editor');
  assert.equal(await contentRole(env,player),'player');assert.equal(canPublish(editor),false);
  assert.equal(sqlite.prepare('SELECT admin FROM users WHERE id=2').get().admin,0);
});
test('editor creates draft, cannot publish and stale edit is rejected',async()=>{
  await assert.rejects(()=>saveRevision(env,player,{post:post(),expectedRevision:0}),e=>e.status===403);
  const created=await saveRevision(env,editor,{post:post(),expectedRevision:0});id=created.id;
  assert.equal(created.revision,1);
  await assert.rejects(()=>saveRevision(env,editor,{id,expectedRevision:1,post:{...post(),status:'published'}}),e=>e.status===403);
  const saved=await saveRevision(env,editor,{id,expectedRevision:1,post:{...post(),title:'Editor changed'}});assert.equal(saved.revision,2);
  await assert.rejects(()=>saveRevision(env,editor,{id,expectedRevision:1,post:post()}),e=>e.status===409);
  assert.equal((await listRevisions(env,id)).length,2);
});
test('publish is atomic, draft edits never change public article, restore creates new draft',async()=>{
  const published=await restoreRevision(env,admin,{id,revision:2,expectedRevision:2,publish:true});assert.equal(published.revision,3);
  assert.equal(sqlite.prepare('SELECT title,status FROM portal_posts WHERE id=?').get(id).status,'published');
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM portal_post_entities WHERE post_id=?').get(id).n,1);
  await saveRevision(env,editor,{id,expectedRevision:3,post:{...post(),title:'Private new draft'}});
  assert.equal(sqlite.prepare('SELECT title FROM portal_posts WHERE id=?').get(id).title,'Editor changed');
  assert.equal((await readEditable(env,id)).post.title,'Private new draft');
  const restored=await restoreRevision(env,editor,{id,revision:1,expectedRevision:4});assert.equal(restored.revision,5);
  assert.equal((await readEditable(env,id)).post.title,'A guide');
  assert.equal(sqlite.prepare('SELECT title FROM portal_posts WHERE id=?').get(id).title,'Editor changed');
});
test('transaction failure rolls back snapshot, public projection and audit together',async()=>{
  const before=sqlite.prepare('SELECT COUNT(*) AS n FROM portal_audit').get().n;
  sqlite.exec("CREATE TRIGGER fail_cms_audit BEFORE INSERT ON portal_audit WHEN NEW.action='post.revision' BEGIN SELECT RAISE(ABORT,'injected failure'); END");
  try{await assert.rejects(()=>saveRevision(env,admin,{id,expectedRevision:5,post:{...post(),title:'Must not leak',status:'published',entityKeys:[]}}),/injected failure/);}
  finally{sqlite.exec('DROP TRIGGER fail_cms_audit');}
  assert.equal((await listRevisions(env,id)).length,5);
  assert.equal((await readEditable(env,id)).revision,5);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM portal_post_entities WHERE post_id=?').get(id).n,1);
  assert.equal(sqlite.prepare('SELECT title FROM portal_posts WHERE id=?').get(id).title,'Editor changed');
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM portal_audit').get().n,before);
});
test('unknown entity, missing version and role revocation fail closed',async()=>{
  await assert.rejects(()=>saveRevision(env,admin,{id,post:post()}),e=>e.status===400);
  await assert.rejects(()=>saveRevision(env,admin,{id,expectedRevision:5,post:{...post(),entityKeys:['private:unknown']}}),e=>e.status===400);
  await setEditorRole(env,admin,2,'none');
  await assert.rejects(()=>saveRevision(env,editor,{id,expectedRevision:5,post:post()}),e=>e.status===403);
});
test('first edit of a legacy article preserves original content and history is immutable',async()=>{
  sqlite.prepare("INSERT INTO portal_posts(id,type,title,slug,content,status,author_id) VALUES (200,'guide','Legacy original','legacy-cms','Original text','published',1)").run();
  await saveRevision(env,admin,{id:200,expectedRevision:0,post:{...post(),slug:'legacy-cms',title:'New public text',status:'published'}});
  const history=await listRevisions(env,200);assert.deepEqual(history.map(r=>r.revision),[1,0]);
  assert.equal(history[1].title,'Legacy original');
  await restoreRevision(env,admin,{id:200,revision:0,expectedRevision:1});
  assert.equal((await readEditable(env,200)).post.title,'Legacy original');
  assert.throws(()=>sqlite.exec("UPDATE portal_post_revisions SET snapshot='{}' WHERE post_id=200"),/immutable/);
});
test('two writers with the same revision produce one success and one conflict',async()=>{
  await setEditorRole(env,admin,2,'editor');
  const fresh=await saveRevision(env,admin,{expectedRevision:0,post:{...post(),slug:'concurrent-guide'}});
  const attempts=await Promise.allSettled([
    saveRevision(env,admin,{id:fresh.id,expectedRevision:1,post:{...post(),slug:'concurrent-guide',title:'Writer one'}}),
    saveRevision(env,editor,{id:fresh.id,expectedRevision:1,post:{...post(),slug:'concurrent-guide',title:'Writer two'}})
  ]);
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(attempts.find(r=>r.status==='rejected').reason.status,409);
  assert.equal((await readEditable(env,fresh.id)).revision,2);assert.equal((await listRevisions(env,fresh.id)).length,2);
});
