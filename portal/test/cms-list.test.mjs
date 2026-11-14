import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {listPostPage,listRevisionPage} from '../src/cms-list.js';
const db=new DatabaseSync(':memory:');for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0014_cms_revisions.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'paging_fixture','unused','unused')");
const insert=db.prepare("INSERT INTO portal_posts(id,type,title,slug,content,status,author_id) VALUES(?,'guide',?,?,'Text','draft',1)");
for(let i=1;i<=230;i++)insert.run(i,'Bài '+i,'bai-'+i);
const revision=db.prepare('INSERT INTO portal_post_revisions(post_id,revision,snapshot,actor_id,token) VALUES(1,?,?,1,?)');
for(let i=1;i<=125;i++)revision.run(i,JSON.stringify({title:'Revision '+i,status:'draft'}),'token-'+i);
const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)})});
const env={DB:{prepare:statement}};
test('browse beyond old 200 article limit without duplicate IDs',async()=>{
  const ids=[];for(let page=1;page<=10;page++){const result=await listPostPage(env,{page});assert.equal(result.pagination.total,230);ids.push(...result.items.map(r=>r.id));}
  assert.equal(ids.length,230);assert.equal(new Set(ids).size,230);
});
test('history exposes revisions older than 100 through pages',async()=>{
  const versions=[];for(let page=1;page<=7;page++){const result=await listRevisionPage(env,1,{page});versions.push(...result.items.map(r=>r.revision));}
  assert.equal(versions.length,125);assert.deepEqual(versions,[...Array(125)].map((_,i)=>125-i));
});
test('query input is bounded and SQL wildcard characters remain literal',async()=>{
  assert.equal((await listPostPage(env,{q:'%'})).pagination.total,0);
  assert.equal((await listPostPage(env,{q:'bai-230'})).pagination.total,1);
  for(const options of [{page:0},{page:1.5},{q:'x'.repeat(121)}])await assert.rejects(()=>listPostPage(env,options),e=>e.status===400);
});
