import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateGuideBundle,planGuideImport,applyGuideImport,createCMSClient,verifiedEntityKeys,readPublicState} from '../../tools/wiki/guide-import.mjs';

const original=JSON.parse(readFileSync(new URL('../docs/cam-nang-v2.json',import.meta.url)));
const options={entityKeys:new Set(['medicine:potion:1']),now:'2026-11-14T00:00:00Z'};
const bundle=()=>structuredClone(original);
test('import resolves verified entity links from the actual built catalog',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../../backend/src/wiki/catalog.generated.json',import.meta.url)));
  const keys=verifiedEntityKeys(catalog);assert.ok(keys.has('medicine:potion:1'));assert.equal(keys.has('medicine:potion:16'),false);validateGuideBundle(bundle(),{entityKeys:keys});
});
test('guest verification rejects redirects and outage pages instead of accepting matching failures',async()=>{
  for(const status of [301,302,403,500,503])await assert.rejects(readPublicState('https://public.test',['/sitemap.xml'],{fetcher:async()=>new Response('Unavailable',{status,headers:{Location:'/other'}})}),new RegExp(String(status)));
  let calls=0;const result=await readPublicState('https://public.test',['/sitemap.xml','/huong-dan/new/'],{fetcher:async(url,init)=>{assert.equal(init.redirect,'manual');assert.equal(init.headers,undefined);if(++calls===1)throw Error('reset');return new Response('Public',{status:url.endsWith('/new/')?404:200});}});
  assert.equal(calls,3);assert.equal(result[1].status,404);assert.match(result[0].sha256,/^[a-f0-9]{64}$/);
});
function fixture(rows=[]){
  const items=new Map(rows.map(row=>[row.id,structuredClone(row)])),writes=[];
  return {items,writes,find:async slug=>[...items.values()].find(row=>row.post.slug===slug)||null,
    read:async id=>structuredClone(items.get(id)),
    write:async body=>{writes.push(structuredClone(body));let row=items.get(body.id);if(row&&row.revision!==body.expectedRevision)throw new Error('CMS 409');
      const id=row?.id||100+items.size,revision=(row?.revision||0)+1;
      items.set(id,{id,revision,publicStatus:row?.publicStatus||'draft',post:structuredClone(body)});return {id,revision};}};
}
test('draft import preflights all eight guides and preserves existing public fields',async()=>{
  const old={id:2,revision:0,publicStatus:'published',post:{...original.guides[0],type:'guide',status:'published',image:'/media/old.webp',published_at:'2026-11-01 00:00:00',author_id:3,seo_title:'Original SEO'}};
  const client=fixture([old]),plan=await planGuideImport(bundle(),client,options);
  assert.equal(plan.length,8);assert.equal(client.writes.length,0);
  assert.equal(plan[0].action,'update');assert.equal(plan[0].body.id,2);assert.equal(plan[0].body.expectedRevision,0);
  assert.equal(plan[0].body.image,old.post.image);assert.equal(plan[0].body.published_at,'2026-11-01T00:00:00.000Z');assert.equal(plan[0].body.seo_title,'Original SEO');assert.equal(plan[0].body.author_id,undefined);
  assert.ok(plan.every(item=>item.body.status==='draft'));
  const result=await applyGuideImport(plan,client);assert.equal(result.length,8);assert.equal(client.items.get(2).publicStatus,'published');assert.equal(client.writes.length,8);
  const again=await planGuideImport(bundle(),client,options);assert.ok(again.every(item=>item.action==='skip'));
  await applyGuideImport(again,client);assert.equal(client.writes.length,8,'rerun must not add revisions');
});
test('manual drafts, wrong article types and invalid bundles stop before writes',async()=>{
  for(const change of [{status:'draft',type:'guide',content:'Someone is editing'}, {status:'published',type:'news'}]){
    const client=fixture([{id:8,revision:1,publicStatus:change.status,post:{...original.guides[7],...change}}]);
    await assert.rejects(planGuideImport(bundle(),client,options));assert.equal(client.writes.length,0);
  }
  for(const corrupt of [b=>b.guides.pop(),b=>b.guides[1].slug=b.guides[0].slug,b=>b.guides[0].status='published',b=>b.guides[0].entityKeys=['missing'],b=>b.guides[0].sources=['../secret'],b=>b.guides[0].content='',b=>b.guides[0].title='x'.repeat(181),b=>b.status='published']){
    const b=bundle();corrupt(b);assert.throws(()=>validateGuideBundle(b,options));
  }
});
test('import stops on concurrent edits and refuses a publish action',async()=>{
  const client=fixture(),plan=await planGuideImport(bundle(),client,options);plan[0].body.status='published';
  await assert.rejects(applyGuideImport(plan,client));assert.equal(client.writes.length,0);
  const old={id:1,revision:2,publicStatus:'published',post:{...original.guides[0],type:'guide',status:'published'}};
  const concurrent=fixture([old]),prepared=await planGuideImport(bundle(),concurrent,options);concurrent.items.get(1).revision=3;
  await assert.rejects(applyGuideImport(prepared,concurrent),/409/);assert.equal(concurrent.writes.length,1);
});
test('CMS client restricts origin, keeps cookies local and never retries mutations',async()=>{
  for(const origin of ['https://evil.example','http://vltk-web.khoa-vnd92.workers.dev','https://vltk-web.khoa-vnd92.workers.dev/path','https://x@vltk-web.khoa-vnd92.workers.dev','ftp://127.0.0.1','https://vltk-web.khoa-vnd92.workers.dev:8443'])assert.throws(()=>createCMSClient(origin,{username:'actor',password:'private'}));
  const adminClient=createCMSClient('http://127.0.0.1:8793',{username:'admin_fixture',password:'private'},{fetcher:async()=>Response.json({admin:true},{headers:{'Set-Cookie':'phien=fixture.signed; Secure'}})});
  await assert.rejects(adminClient.login(),/content editor/);
  let gets=0,posts=0;const calls=[];
  const fetcher=async(url,init)=>{calls.push({url,init});assert.equal(init.redirect,'error');
    if(url.endsWith('/api/dang-nhap'))return Response.json({ok:true},{headers:{'Set-Cookie':'phien=fixture.signed; HttpOnly; Secure'}});
    assert.equal(init.headers.Cookie,'phien=fixture.signed');
    if(init.method==='POST'){posts++;throw new Error('network failure with sensitive details');}
    if(++gets===1)throw new Error('ECONNRESET');
    return url.includes('id=')?Response.json({data:{id:3,revision:0,publicStatus:'published',post:{slug:'target',type:'guide'}}}):Response.json({data:[{id:3}],pagination:{page:1,pages:1}});
  };
  const client=createCMSClient('https://vltk-web-portal-staging.khoa-vnd92.workers.dev',{username:'actor',password:'private'},{fetcher});
  await client.login();assert.equal((await client.find('target')).id,3);assert.equal(gets,3);
  await assert.rejects(client.write({status:'draft'}),e=>!e.message.includes('sensitive')&&!e.message.includes('private'));assert.equal(posts,1);
  assert.ok(calls.every(c=>new URL(c.url).origin==='https://vltk-web-portal-staging.khoa-vnd92.workers.dev'));
});
test('client paginates candidates and rejects HTTP errors or ambiguous slugs',async()=>{
  let mode='pages';const fetcher=async(url)=>{
    if(url.endsWith('/api/dang-nhap'))return Response.json({ok:true},{headers:{'Set-Cookie':'phien=fixture.signed; Secure'}});
    if(mode==='http')return Response.json({loi:'Do not echo server body'},{status:403});
    if(url.includes('id='))return Response.json({data:{id:Number(new URL(url).searchParams.get('id')),revision:0,post:{slug:mode==='ambiguous'?'target':url.endsWith('id=1')?'other':'target'}}});
    const page=Number(new URL(url).searchParams.get('page'));
    return Response.json({data:page===1?[{id:1}]:[{id:2}],pagination:{page,pages:2}});
  };
  const client=createCMSClient('http://127.0.0.1:8793',{username:'actor',password:'private'},{fetcher});await client.login();assert.equal((await client.find('target')).id,2);
  mode='ambiguous';await assert.rejects(client.find('target'));
  mode='http';await assert.rejects(client.find('target'),e=>e.message.includes('403')&&!e.message.includes('Do not echo'));
});
test('real CMS API creates revisions while preserving the public article and author',async()=>{
  const {DatabaseSync}=await import('node:sqlite'),{default:worker}=await import('../../backend/src/index.js'),{ky}=await import('../../backend/src/util.js');
  const db=new DatabaseSync(':memory:');for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0014_cms_revisions.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
  db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(2,'content_actor','unused','unused'),(3,'original_author','unused','unused'); INSERT INTO portal_roles(user_id,role) VALUES(2,'editor'); INSERT INTO portal_posts(type,title,slug,content,status,author_id) VALUES('guide','Legacy title','bat-dau-choi','Legacy public content','published',3)");
  const old=db.prepare('SELECT * FROM portal_posts WHERE id=1').get();
  const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
  const env={PORTAL_CMS_V2_ENABLED:'1',SESSION_KEY:'content-test-only',DB:{prepare:statement,batch:async queries=>{db.exec('BEGIN');try{const r=[];for(const q of queries)r.push(await q.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}}};
  const signed=await ky(env,{u:2,t:Date.now()+60000,v:0});
  const client=createCMSClient('http://127.0.0.1:8793',{username:'content_actor',password:'fixture'}, {fetcher:async(url,init)=>url.endsWith('/api/dang-nhap')?Response.json({ok:true},{headers:{'Set-Cookie':'phien='+signed+'; Secure'}}):worker.fetch(new Request(url,init),env)});
  try{await client.login();const plan=await planGuideImport(bundle(),client,options);await applyGuideImport(plan,client);
    assert.deepEqual(db.prepare('SELECT * FROM portal_posts WHERE id=1').get(),old);assert.equal(db.prepare('SELECT COUNT(*) n FROM portal_post_revisions').get().n,9);
    assert.equal(db.prepare("SELECT COUNT(*) n FROM portal_posts WHERE status='published'").get().n,1);
    assert.ok((await planGuideImport(bundle(),client,options)).every(x=>x.action==='skip'));
    const baseline=JSON.parse(db.prepare('SELECT snapshot FROM portal_post_revisions WHERE post_id=1 AND revision=0').get().snapshot);assert.equal(baseline.content,'Legacy public content');
  }finally{db.close();}
});
