import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
if(!process.env.AUDIT_TOOL_MODULES)throw Error('Set AUDIT_TOOL_MODULES');
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_online.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild'),root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/test/online-write-entry.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,workers:[{name:'online-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'online-native-local'}}]}));
const call=async(uid,zone=319)=>{const res=await mf.dispatchFetch('https://online-native.test/write',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,zone})});return {status:res.status,data:await res.json()};};
try{
  const db=await mf.getD1Database('DB');
  if(process.env.ONLINE_WARMUP==='1'){await call(1000);await (await mf.dispatchFetch('https://online-native.test/profile')).json();}
  const first=await Promise.all(Array.from({length:40},(_,i)=>call(i+1)));assert.ok(first.every((r,i)=>r.status===200&&r.data.uid===i+1));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM online WHERE user_id<=40').first()).n,40);
  const profile=await (await mf.dispatchFetch('https://online-native.test/profile')).json(),writes=profile.filter(row=>row.operation==='batch'&&row.sql.startsWith('INSERT INTO online'));
  assert.equal(writes.reduce((sum,row)=>sum+row.count*row.sql.split('\n').length,0),40);
  assert.ok(writes.reduce((sum,row)=>sum+row.count,0)<40);assert.ok(writes.every(row=>row.sql.split('\n').length<=16));
  console.log('PASS native 40 concurrent requests retain their acknowledgements and batch all online rows',JSON.stringify(writes.map(row=>({jobs:row.sql.split('\n').length,calls:row.count}))));
  await db.prepare("CREATE TRIGGER online_fixture_fail BEFORE INSERT ON online WHEN NEW.user_id>=41 BEGIN SELECT RAISE(ABORT,'online fixture unavailable'); END").run();
  const failed=await Promise.all(Array.from({length:16},(_,i)=>call(i+41)));assert.ok(failed.every((r,i)=>r.status===200&&r.data.uid===i+41));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM online WHERE user_id BETWEEN 41 AND 56').first()).n,0);
  await db.prepare('DROP TRIGGER online_fixture_fail').run();
  const retry=await Promise.all(Array.from({length:16},(_,i)=>call(i+41,37)));assert.ok(retry.every((r,i)=>r.status===200&&r.data.uid===i+41));
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM online WHERE user_id BETWEEN 41 AND 56 AND zone=37').first()).n,16);
  console.log('PASS native failed online batches do not suppress immediate retry for the same UIDs');
  console.log('COMPONENT_BUNDLE',createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{await mf.dispose();}
