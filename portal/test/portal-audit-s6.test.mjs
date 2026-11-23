import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../../backend/src/index.js';
import {ky,docCookie} from '../../backend/src/util.js';
const db=new DatabaseSync(':memory:');
for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql','portal/migrations/0005_cms_seo.sql','portal/migrations/0028_cms_revisions.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
for(const [id,admin] of [[1,1],[2,0]])db.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES (?,?,?,?,?)').run(id,'s6_user_'+id,'unused','unused',admin);
db.exec("INSERT INTO portal_roles(user_id,role) VALUES (2,'editor')");
const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
const media=new Map();
const MEDIA={async get(key){const body=media.get(key);return body?{body,httpEtag:'"m"',writeHttpMetadata(h){h.set('Content-Type','image/png');}}:null;}};
const env={REALM_COMPAT:'1',PORTAL_CMS_V2_ENABLED:'1',PORTAL_WIKI_ENABLED:'1',SESSION_KEY:'s6-test-only',MEDIA,DB:{prepare:statement,batch:async list=>{db.exec('BEGIN');try{const results=[];for(const s of list)results.push(await s.run());db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e;}}},ASSETS:{fetch:async()=>new Response('Not found',{status:404})}};
const cookies=new Map();for(const id of [1,2])cookies.set(id,docCookie(await ky(env,{u:id,t:Date.now()+3600000,v:0})).split(';')[0]);
async function call(path,{user=2,body,headers={}}={}){
  return worker.fetch(new Request('https://s6.test'+path,{method:body?'POST':'GET',headers:{...(user?{Cookie:cookies.get(user)}:{}),...(body?{'Content-Type':'application/json',Origin:'https://s6.test'}:{}),...headers},body:body?JSON.stringify(body):undefined}),env);
}
const draft=over=>({title:'Bài S6',slug:'bai-s6',type:'guide',status:'draft',content:'Nội dung',excerpt:'',published_at:'2026-11-10T00:00:00Z',expectedRevision:0,entityKeys:[],...over});

test('S6-1: slug có %-escape hỏng trả 404, không phải 503',async()=>{
  const logs=[],logger=console.error;console.error=(...a)=>logs.push(a);
  try{
    for(const path of ['/tin-tuc/%E0%A4%A/','/su-kien/%/','/huong-dan/%zz/']){
      const r=await call(path,{user:0});assert.equal(r.status,404,path);
    }
    assert.equal(logs.length,0);
  }finally{console.error=logger;}
});

test('S6-4: ẩn bài giữ nguyên nội dung đã đăng, không lấy bản nháp của editor',async()=>{
  db.prepare("INSERT INTO portal_posts(type,title,slug,content,status,published_at,author_id) VALUES('guide','Bài khác','slug-khac','x','published','2026-11-01 00:00:00',1)").run();
  const saved=await call('/api/portal/admin/posts',{user:1,body:draft()});assert.equal(saved.status,200);const id=(await saved.json()).id;
  const pub=await call('/api/portal/admin/restore',{user:1,body:{id,revision:1,expectedRevision:1,publish:true}});assert.equal(pub.status,200);
  const edit=await call('/api/portal/admin/posts',{user:2,body:draft({id,expectedRevision:2,title:'Nháp chưa duyệt',slug:'slug-khac',content:'Nháp chưa duyệt'})});
  assert.equal(edit.status,200);
  const hide=await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:3}});assert.equal(hide.status,200);
  const row=db.prepare('SELECT title,slug,content,status FROM portal_posts WHERE id=?').get(id);
  assert.deepEqual({...row},{title:'Bài S6',slug:'bai-s6',content:'Nội dung',status:'hidden'});
  assert.equal((await call('/huong-dan/bai-s6/',{user:0})).status,404);
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:3}})).status,409);
});

test('S6-5: API công khai chỉ trả các cột client dùng',async()=>{
  db.prepare("INSERT INTO portal_posts(type,title,slug,content,status,published_at,author_id,seo_title,og_image) VALUES('news','Tin','tin-s6','Thân bài dài','published','2026-11-02 00:00:00',1,'SEO','/og.png')").run();
  const r=await call('/api/portal/posts?type=news',{user:0});assert.equal(r.status,200);
  const {data}=await r.json();assert.ok(data.length>=1);
  for(const p of data)assert.deepEqual(Object.keys(p).sort(),['published_at','slug','title','type']);
});

test('S6-6: /media/ chặn khóa lạ nhưng vẫn phục vụ ảnh hợp lệ ở mọi prefix',async()=>{
  const ok=['posts/2026-11/0123456789abcdef.png','posts/2026-11/a.jpeg','Uploads/Old/Anh_1.JPG','banner-2.webp','legacy/2024/x.y.png'];
  const bad=['private/secret','private/secret.txt','posts/2026-11/0123456789abcdef.svg','posts/2026-11/x.gif','posts//x.png','.hidden/x.png','_x.png','posts/../secret.png','a..b.png','posts/x.png/'];
  for(const key of [...ok,...bad])media.set(key,new Uint8Array([1]));
  for(const key of ok)assert.equal((await call('/media/'+encodeURI(key),{user:0})).status,200,key);
  for(const key of bad)assert.equal((await call('/media/'+encodeURI(key).replaceAll('/','%2F'),{user:0})).status,404,key);
  assert.equal((await call('/media/posts//x.png',{user:0})).status,404);
  assert.equal((await call('/media/private/secret',{user:0})).status,404);
});

const keysOf=id=>db.prepare('SELECT entity_key k FROM portal_post_entities WHERE post_id=? ORDER BY 1').all(id).map(r=>r.k);
const KEYS=['medicine:potion:1','medicine:potion:2'];
const head=id=>db.prepare('SELECT revision FROM portal_post_state WHERE post_id=?').get(id).revision;
const snap=(id,revision)=>JSON.parse(db.prepare('SELECT snapshot FROM portal_post_revisions WHERE post_id=? AND revision=?').get(id,revision).snapshot);

test('S6-4b: ẩn bài nháp có liên kết wiki giữ entityKeys trong snapshot hidden',async()=>{
  const saved=await call('/api/portal/admin/posts',{user:1,body:draft({slug:'nhap-co-lien-ket',title:'Nháp liên kết',entityKeys:KEYS})});assert.equal(saved.status,200);const id=(await saved.json()).id;
  const hide=await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:1}});assert.equal(hide.status,200);
  assert.deepEqual(snap(id,2).entityKeys,KEYS);assert.equal(snap(id,2).status,'hidden');
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:1}})).status,409);
  const pub=await call('/api/portal/admin/restore',{user:1,body:{id,revision:2,expectedRevision:2,publish:true}});assert.equal(pub.status,200);
  assert.deepEqual(keysOf(id),KEYS);
});

test('S6-4c: ẩn bài đã đăng hai lần vẫn giữ entityKeys khi khôi phục',async()=>{
  const saved=await call('/api/portal/admin/posts',{user:1,body:draft({slug:'dang-roi-an-hai-lan',title:'Ẩn hai lần',entityKeys:KEYS})});const id=(await saved.json()).id;
  assert.equal((await call('/api/portal/admin/restore',{user:1,body:{id,revision:1,expectedRevision:1,publish:true}})).status,200);
  assert.deepEqual(keysOf(id),KEYS);
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:2}})).status,200);
  assert.deepEqual(keysOf(id),[]);assert.deepEqual(snap(id,3).entityKeys,KEYS);
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:2}})).status,409);
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:3}})).status,200);
  assert.equal(head(id),4);assert.deepEqual(snap(id,4).entityKeys,KEYS);
  assert.equal((await call('/api/portal/admin/restore',{user:1,body:{id,revision:4,expectedRevision:4,publish:true}})).status,200);
  assert.deepEqual(keysOf(id),KEYS);
});

test('S6-4d: ẩn lặp sau khi editor sửa nháp liên kết khác vẫn giữ keys của bản ẩn',async()=>{
  const saved=await call('/api/portal/admin/posts',{user:1,body:draft({slug:'an-roi-sua-nhap',title:'Ẩn rồi sửa',entityKeys:KEYS})});const id=(await saved.json()).id;
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:1}})).status,200);
  assert.equal((await call('/api/portal/admin/posts',{user:2,body:draft({id,slug:'an-roi-sua-nhap',title:'Nháp mới',expectedRevision:2,entityKeys:[KEYS[0]]})})).status,200);
  assert.equal((await call('/api/portal/admin/hide',{user:1,body:{id,expectedRevision:3}})).status,200);
  assert.deepEqual(snap(id,4).entityKeys,KEYS);
  assert.equal(db.prepare('SELECT title FROM portal_posts WHERE id=?').get(id).title,'Ẩn rồi sửa');
});

test('S6-8: dọn bảng rate limit theo xác suất, không DELETE mỗi lượt',async()=>{
  const random=Math.random,login=()=>call('/api/dang-nhap',{user:0,body:{ten:'khong_co',mk:'x'},headers:{'CF-Connecting-IP':'192.0.2.77'}});
  try{
    db.prepare("INSERT INTO portal_rate_limits(key,count,expires_at) VALUES('stale:1',1,1)").run();
    Math.random=()=>0.99;await login();assert.equal(db.prepare("SELECT COUNT(*) n FROM portal_rate_limits WHERE key='stale:1'").get().n,1);
    Math.random=()=>0;await login();assert.equal(db.prepare("SELECT COUNT(*) n FROM portal_rate_limits WHERE key='stale:1'").get().n,0);
  }finally{Math.random=random;}
});
