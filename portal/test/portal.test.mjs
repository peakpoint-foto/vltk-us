import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../../backend/src/index.js';

// Use an actual SQLite schema without schema-healing so missing migrations fail.
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../../backend/schema.sql',import.meta.url),'utf8'));
sqlite.exec(readFileSync(new URL('../migrations/0001_portal.sql',import.meta.url),'utf8'));
sqlite.exec(readFileSync(new URL('../migrations/0005_cms_seo.sql',import.meta.url),'utf8'));
function statement(sql,args=[]) {
  return {
    bind:(...values)=>statement(sql,values),
    first:async()=>sqlite.prepare(sql).get(...args)||null,
    all:async()=>({results:sqlite.prepare(sql).all(...args)}),
    run:async()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}}),
  };
}
const DB={prepare:statement,batch:async statements=>{
  sqlite.exec('BEGIN');
  try { const results=[];for(const query of statements)results.push(await query.run());sqlite.exec('COMMIT');return results; }
  catch(e){sqlite.exec('ROLLBACK');throw e;}
}};
const mediaStore = new Map();
const MEDIA = {
  put: async (key, value, options) => { mediaStore.set(key, { value, options }); },
  get: async key => {
    const item = mediaStore.get(key);
    if (!item) return null;
    return {
      body: new Response(item.value).body,
      httpEtag: '"test"',
      writeHttpMetadata: headers => headers.set('Content-Type', item.options?.httpMetadata?.contentType || 'application/octet-stream'),
    };
  },
};
const env={DB,SESSION_KEY:'test-only-secret-not-a-production-key',SESSION_TTL:'604800',LOGIN_FAIL_MAX:'3',MEDIA,ASSETS:{fetch:async()=>new Response('<html><head></head><body>Võ Lâm Idle</body></html>',{headers:{'Content-Type':'text/html'}})}};
const origin='https://portal.test';
async function call(path,{body,cookie,method,from=origin}={}) {
  return worker.fetch(new Request(origin+path,{method:method||(body?'POST':'GET'),headers:{...(body?{'Content-Type':'application/json',Origin:from}:{}),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined}),env);
}
let passed=0;
async function check(name,run){await run();passed++;console.log('PASS',name);}
let playerCookie,adminCookie,postId;
await check('SSR homepage and brand',async()=>{const r=await call('/');assert.equal(r.status,200);assert.match(await r.text(),/Huyền Thiết/);});
await check('play route keeps root asset base',async()=>{const r=await call('/play/');assert.equal(r.status,200);assert.match(await r.text(),/<base href="\/">/);});
await check('source files cannot be requested',async()=>assert.equal((await call('/portal/src/server.js')).status,404));
await check('asset-first visual pack is available', async () => {
  const paths = [
    '/portal/public/reference/hero-v3.png', '/portal/public/reference/hero-mobile-v3.png',
    '/portal/public/reference/hero-logo-v3.png', '/portal/public/reference/hero-mobile-v3.png',
    ...['button-primary','button-secondary','tab-normal','tab-active','action-frame','news-frame','header-frame','section-heading'].map(n => `/portal/public/reference/ui-${n}-v4.png`),
    '/portal/public/reference/ui-character-circle-v4.webp',
    '/portal/public/reference/button-primary-v3.svg', '/portal/public/reference/button-secondary-v3.svg', '/portal/public/reference/tab-inactive-v3.svg',
    ...['kim','moc','thuy','hoa','tho'].map(e => `/portal/public/reference/element-${e}-v3.webp`),    ...['kim','moc','thuy','hoa','tho'].map(e => `/portal/public/reference/element-effect-${e}.webp`),
    ...['action-frame','action-top','btn1-frame','btn2-frame','btn2-top','btn2-bot','head-frame','head-top','head-bot','news-frame','news-top','news-bot','tabA-frame','tabA-top','tabN-frame'].map(n => `/portal/public/reference/ns/${n}.webp`),
    '/portal/public/reference/ns/meta.json',
  ];
  const first = new URL('..' + paths[0].slice('/portal'.length), import.meta.url);
  if (!existsSync(first)) { console.log('SKIP asset pack (media ngoài git)'); return; }
  for (const path of paths) { assert.ok(existsSync(new URL('..' + path.slice('/portal'.length), import.meta.url)), path); assert.equal((await call(path)).status, 200, path); }
  assert.doesNotMatch(readFileSync(new URL('../public/reference.css', import.meta.url), 'utf8'), /(?:linear|radial|repeating)-gradient/);
  assert.match(readFileSync(new URL('../public/asset-overrides.css', import.meta.url), 'utf8'), /border-image-slice/);
  assert.doesNotMatch(readFileSync(new URL('../public/asset-overrides.css', import.meta.url), 'utf8'), /background-size\s*:\s*100%\s+100%/);
});
await check('homepage references all 22 available character portraits', async () => {
  if (!existsSync(new URL('../public/characters', import.meta.url))) { console.log('SKIP portraits (media ngoài git)'); return; }
  const html = await (await call('/')).text();
  const portraits = [...new Set(html.match(/\/portal\/public\/characters\/skill-effects\/[a-z0-9-]+\.webp/g))];
  assert.equal(portraits.length, 22);
  for (const path of portraits) {
    assert.ok(existsSync(new URL('..' + path.slice('/portal'.length), import.meta.url)), path);
    assert.equal((await call(path)).status, 200, path);
  }
  assert.equal((await call('/portal/public/reference/character-circle-v2.svg')).status, 200);
  assert.equal((await call('/portal/public/characters/skill-effects/private.js')).status, 404);
});
await check('cross-origin registration rejected',async()=>assert.equal((await call('/api/dang-ky',{body:{ten:'intruder',mk:'password123'},from:'https://other.test'})).status,403));
await check('register returns HttpOnly Secure game cookie',async()=>{
  const r=await call('/api/dang-ky',{body:{ten:'player_test',mk:'initial-password123'}});assert.equal(r.status,200);const c=r.headers.get('set-cookie');assert.match(c,/HttpOnly/);assert.match(c,/Secure/);playerCookie=c.split(';')[0];
});
await check('shared game identity works',async()=>{const r=await call('/api/toi',{cookie:playerCookie});assert.equal(r.status,200);assert.equal((await r.json()).ten,'player_test');});
await check('ordinary user blocked from CMS',async()=>{assert.equal((await call('/admin/',{cookie:playerCookie})).status,403);assert.equal((await call('/api/portal/admin/posts',{cookie:playerCookie,body:{title:'abuse'}})).status,403);});
await check('CMS authenticated admin access',async()=>{
  const r=await call('/api/dang-ky',{body:{ten:'editor_test',mk:'initial-password123'}});adminCookie=r.headers.get('set-cookie').split(';')[0];sqlite.exec("UPDATE users SET admin=1 WHERE ten='editor_test'");assert.equal((await call('/admin/',{cookie:adminCookie})).status,200);
});
await check('tải ảnh lên kho và phục vụ lại qua /media/',async()=>{
  const png=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0));
  const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),'a.png');
  const r=await worker.fetch(new Request(origin+'/api/portal/admin/upload',{method:'POST',headers:{Origin:origin,Cookie:adminCookie},body:form}),env);
  assert.equal(r.status,200);
  const {url}=await r.json();
  assert.match(url,/^\/media\/posts\/\d{4}-\d{2}\/[a-f0-9]{16}\.png$/);
  const served=await worker.fetch(new Request(origin+url),env);
  assert.equal(served.status,200);
  assert.equal(served.headers.get('content-type'),'image/png');
  assert.match(served.headers.get('cache-control')||'',/immutable/);
});
await check('chỉ quản trị mới được tải ảnh',async()=>{
  const form=new FormData();form.append('file',new Blob([new Uint8Array([0xff,0xd8,0xff,0x00])],{type:'image/jpeg'}),'a.jpg');
  const r=await worker.fetch(new Request(origin+'/api/portal/admin/upload',{method:'POST',headers:{Origin:origin,Cookie:playerCookie},body:form}),env);
  assert.equal(r.status,403);
});
await check('tệp giả dạng ảnh bị từ chối',async()=>{
  const form=new FormData();form.append('file',new Blob([new TextEncoder().encode('<svg onload=alert(1)>')],{type:'image/png'}),'x.png');
  const r=await worker.fetch(new Request(origin+'/api/portal/admin/upload',{method:'POST',headers:{Origin:origin,Cookie:adminCookie},body:form}),env);
  assert.equal(r.status,415);
});
const post={type:'news',title:'Bài kiểm tra <script>alert(1)</script>',slug:'bai-kiem-tra',excerpt:'Tin mới',content:'## Tiêu đề\n\n<script>alert(1)</script>',image:'',status:'draft',published_at:new Date(Date.now()-60000).toISOString()};await check('draft hidden from public',async()=>{
  const r=await call('/api/portal/admin/posts',{cookie:adminCookie,body:post});assert.equal(r.status,200);postId=(await r.json()).id;assert.equal((await call('/tin-tuc/bai-kiem-tra/')).status,404);
});
await check('xem trước bản nháp chỉ dành cho quản trị',async()=>{
  assert.equal((await call('/admin/preview/'+postId)).status,303);
  assert.equal((await call('/admin/preview/'+postId,{cookie:playerCookie})).status,403);
  const r=await call('/admin/preview/'+postId,{cookie:adminCookie});
  assert.equal(r.status,200);
  const html=await r.text();
  assert.match(html,/XEM TRƯỚC/);
  assert.match(html,/content="noindex"/);
  assert.match(html,/bài kiểm tra/i);
});
await check('trường SEO ghi đè thẻ meta bài viết',async()=>{
  const body={...post,id:postId,status:'published',seo_title:'Tiêu đề SEO riêng',seo_description:'Mô tả SEO riêng',og_image:'/portal/public/og-cover.jpg'};
  assert.equal((await call('/api/portal/admin/posts',{cookie:adminCookie,body})).status,200);
  const html=await (await call('/tin-tuc/bai-kiem-tra/')).text();
  assert.match(html,/<title>Tiêu đề SEO riêng \|/);
  assert.match(html,/og:description" content="Mô tả SEO riêng"/);
  assert.match(html,/og:image" content="https:\/\/portal\.test\/portal\/public\/og-cover\.jpg"/);
  assert.match(html,/article:published_time/);
});
await check('published article SSR escapes scripts',async()=>{
  assert.equal((await call('/api/portal/admin/posts',{cookie:adminCookie,body:{...post,id:postId,status:'published'}})).status,200);
  const r=await call('/tin-tuc/bai-kiem-tra/');assert.equal(r.status,200);const text=await r.text();assert.ok(text.includes('&lt;script&gt;'));assert.ok(!text.includes('<script>alert(1)</script>'));
});
await check('future article remains unpublished',async()=>{
  const future={...post,slug:'lich-dang',status:'published',published_at:new Date(Date.now()+86400000).toISOString()};assert.equal((await call('/api/portal/admin/posts',{cookie:adminCookie,body:future})).status,200);assert.equal((await call('/tin-tuc/lich-dang/')).status,404);
});
await check('settings reject javascript URLs',async()=>assert.equal((await call('/api/portal/admin/settings',{cookie:adminCookie,body:{hero:'javascript:alert(1)'}})).status,400));
await check('password change revokes prior game session',async()=>{
  const r=await call('/api/portal/password',{cookie:playerCookie,body:{current:'initial-password123',password:'changed-password456'}});assert.equal(r.status,200);assert.equal((await call('/api/toi',{cookie:playerCookie})).status,401);const next=r.headers.get('set-cookie').split(';')[0];assert.equal((await call('/api/toi',{cookie:next})).status,200);playerCookie=next;
});
await check('new password logs in, old password fails',async()=>{
  assert.equal((await call('/api/dang-nhap',{body:{ten:'player_test',mk:'initial-password123'}})).status,401);
  const r=await call('/api/dang-nhap',{body:{ten:'player_test',mk:'changed-password456'}});assert.equal(r.status,200);assert.equal((await call('/api/toi',{cookie:r.headers.get('set-cookie').split(';')[0]})).status,200);
});
await check('tìm không dấu vẫn ra bài (khớp slug)',async()=>{
  const html=await (await call('/tin-tuc/?q=bai%20kiem%20tra')).text();
  assert.match(html,/bai-kiem-tra/);
});
await check('ký tự đại diện của LIKE không lọt vào tìm kiếm',async()=>{
  const html=await (await call('/tin-tuc/?q=%25')).text();
  assert.match(html,/Các thông báo mới sẽ được cập nhật/);
});
await check('nhập sai nhiều lần bị chặn theo tài khoản',async()=>{
  sqlite.prepare("DELETE FROM portal_rate_limits WHERE key LIKE 'loginfail:%'").run();
  for(let i=0;i<3;i++) assert.equal((await call('/api/dang-nhap',{body:{ten:'player_test',mk:'sai-mat-khau'}})).status,401);
  assert.equal((await call('/api/dang-nhap',{body:{ten:'player_test',mk:'changed-password456'}})).status,429);
  sqlite.prepare("DELETE FROM portal_rate_limits WHERE key LIKE 'loginfail:%'").run();
});
await check('account lock blocks portal and login',async()=>{
  sqlite.prepare("INSERT INTO khoa_tk(user_id,ly_do) SELECT id,'test' FROM users WHERE ten='player_test'").run();assert.equal((await call('/tai-khoan/',{cookie:playerCookie})).status,303);assert.equal((await call('/api/dang-nhap',{body:{ten:'player_test',mk:'changed-password456'}})).status,403);
});
await check('admin unlock uses existing account and invalidates sessions',async()=>{
  assert.equal((await call('/api/portal/admin/users',{cookie:adminCookie,body:{username:'player_test',action:'unlock'}})).status,200);
  assert.equal((await call('/api/toi',{cookie:playerCookie})).status,401);
  assert.equal((await call('/api/dang-nhap',{body:{ten:'player_test',mk:'changed-password456'}})).status,200);
  assert.equal((await call('/api/portal/admin/users',{cookie:adminCookie,body:{username:'editor_test',action:'lock'}})).status,409);
});
await check('hide removes article from sitemap',async()=>{
  assert.equal((await call('/api/portal/admin/hide',{cookie:adminCookie,body:{id:postId}})).status,200);assert.equal((await call('/tin-tuc/bai-kiem-tra/')).status,404);assert.ok(!(await (await call('/sitemap.xml')).text()).includes('bai-kiem-tra'));
});
console.log(`${passed} checks passed`);
sqlite.close();
