// Supplemental E72 proof: production HTTP/auth and disk-persisted D1 across workerd restarts.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
const root=fileURLToPath(new URL('../../',import.meta.url));
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'),'_datau_durability.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const storage=resolve(root,'.audit-state');await mkdir(storage,{recursive:true});
const temp=await mkdtemp(join(storage,'e72-durability-'));
const start=()=>new Miniflare(convertV4MiniflareOptions({resourcePersistencePath:temp,workers:[{name:'datau-durability',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-11-01',d1Databases:{DB:'datau-durability-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-datau-durability-fixture'},serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}]}));
let mf=start(),db,cookie='',passed=0;
const pass=name=>{passed++;console.log('PASS '+name);};
const call=async(path,body,status=200)=>{
 const r=await mf.dispatchFetch('https://datau-durability.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
 assert.equal(r.status,status,await r.clone().text());return {json:await r.json(),cookie:r.headers.get('set-cookie')};
};
const request=async(body,status=200)=>(await call('/api/da-tau',{o:0,...body},status)).json;
const packet=(body,op)=>({...body,cid:op.cid,npcToken:op.token});
const menu=(o=0)=>request({viec:'mo',o});
const read=async()=>({characters:(await db.prepare('SELECT id,user_id,slot,data,ver FROM characters ORDER BY id').all()).results,tasks:(await db.prepare('SELECT * FROM da_tau ORDER BY id').all()).results,history:(await db.prepare('SELECT * FROM da_tau_thuong ORDER BY id').all()).results});
const restart=async()=>{await mf.dispose();mf=start();db=await mf.getD1Database('DB');};
try{
 db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
 try{for(const f of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,f),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
 cookie=(await call('/api/dang-ky',{ten:'dtdurable',mk:'isolated-password-123'})).cookie.split(';')[0];
 const hero={name:'Durable',lvl:10,exp:0,gold:1000000,bag:[{u:44,k:'meleeweapon:3',s:0,n:1,x:0,y:0}],equip:{},skills:{},attr:{}};
 await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();
 let m=await menu();const accepted=packet({viec:'nhan',id:1001,loai:1,link:1},m.npcOp);await request(accepted);
 const task=(await read()).tasks[0];m=await menu();const prompt=await request(packet({viec:'tra',khoa:task.id},m.npcOp)),submission=packet({viec:'xong',khoa:task.id,u:[44]},prompt.npcOp),pending=await read();
 assert.equal(prompt.npcAck.preview,true);assert.equal(JSON.parse(pending.characters[0].data).bag[0].u,44);assert.equal(task.trang_thai,1);assert.equal(pending.history.length,0);pass('authenticated pending source contract and nonpaying submission quote exist before restart');
 await restart();assert.deepEqual(await read(),pending);pass('disk restart preserves CID, source contract, pending task and all assets exactly');
 const paid=await request(submission),committed=await read(),paidHero=JSON.parse(committed.characters[0].data);
 assert.equal(paid.npcAck.replayed,false);assert.equal(committed.history.length,1);assert.equal(committed.tasks[0].trang_thai,2);assert.ok(!paidHero.bag.some(item=>item.u===44));assert.ok(paidHero.gold>hero.gold);pass('pre-restart signed quote consumes one owned item and rewards once after restart');
 await restart();assert.deepEqual(await read(),committed);const replay=await request(submission);assert.equal(replay.npcAck.replayed,true);assert.deepEqual(await read(),committed);pass('committed financial receipt survives another workerd restart and exact replay changes no database row');
 await request({...submission,u:[45]},409);await request({...submission,viec:'huy'},409);assert.deepEqual(await read(),committed);pass('altered intent cannot reuse a committed operation after restart');
 let canceled;
 for(const id of [1002,1003,1004,1005,1006]){
  m=await menu();await request(packet({viec:'nhan',id,loai:1,link:1},m.npcOp));m=await menu();canceled=packet({viec:'huy',khoa:m.khoa},m.npcOp);await request(canceled);
 }
 const retired=await read();assert.equal(retired.tasks.filter(q=>q.trang_thai===3).length,5);assert.equal(retired.history.length,1);assert.equal(JSON.parse(retired.characters[0].data).srv.npcOps.entries.length,8);
 await restart();await request(submission,409);assert.deepEqual(await read(),retired);pass('bounded receipt retirement and restart never reopen a previously paid task');
 assert.equal((await request(canceled)).npcAck.replayed,true);assert.deepEqual(await read(),retired);pass('latest cancellation receipt also survives restart without deleting rows or resetting quota');
 for(const ver of [0,7]){
  const replacement={...hero,name:'Replacement'+ver,gold:98765,bag:[{u:777,k:'ms:71',n:3,x:0,y:0}]};
  await db.prepare('DELETE FROM characters WHERE user_id=1 AND slot=0').run();await db.prepare('INSERT INTO characters(user_id,slot,data,ver) VALUES(1,0,?,?)').bind(JSON.stringify(replacement),ver).run();
  const before=await read();await restart();await request(submission,409);await request(accepted,409);assert.deepEqual(await read(),before);pass('replacement CID version'+ver+' retains its assets and cannot inherit old submission or acceptance receipts');
 }
 // Separate slot proves a failed financial batch remains resumable across a disk restart.
 await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,1,?)').bind(JSON.stringify({...hero,bag:[{...hero.bag[0],u:55}]})).run();
 m=await menu(1);await request(packet({o:1,viec:'nhan',id:1001,loai:1,link:1},m.npcOp));m=await menu(1);const p=await request(packet({o:1,viec:'tra',khoa:m.khoa},m.npcOp)),retry=packet({o:1,viec:'xong',khoa:p.giao.khoa,u:[55]},p.npcOp),beforeFailure=await read();
 await db.prepare("CREATE TRIGGER fixture_dt_failure BEFORE INSERT ON da_tau_thuong BEGIN SELECT RAISE(ABORT,'isolated durability history failure');END").run();
 await request(retry,500);assert.deepEqual(await read(),beforeFailure);await restart();assert.deepEqual(await read(),beforeFailure);pass('aborted history insert leaves input, character revision, task and receipts intact across restart');
 await db.prepare('DROP TRIGGER fixture_dt_failure').run();const recovered=await request(retry);assert.equal(recovered.npcAck.replayed,false);const recoveredState=await read();assert.equal(recoveredState.history.length,2);assert.equal(recoveredState.tasks.filter(q=>q.trang_thai===2).length,2);assert.ok(!JSON.parse(recoveredState.characters.find(c=>c.slot===1).data).bag.some(item=>item.u===55));pass('same uncommitted quote succeeds once after failure is removed without recreating its task');
 await restart();assert.equal((await request(retry)).npcAck.replayed,true);assert.deepEqual(await read(),recoveredState);pass('recovered financial commit is durable and replay remains harmless after final restart');
 console.log(`${passed} authenticated Worker/D1 disk-restart checks passed`);
}finally{
 await mf.dispose();const target=resolve(temp);
 if(dirname(target)!==storage||!basename(target).startsWith('e72-durability-'))throw Error('Refusing cleanup outside owned fixture directory');
 await rm(target,{recursive:true,force:false});
}
