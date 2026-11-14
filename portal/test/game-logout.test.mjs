import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../../backend/src/index.js';
import {ky,nguoiDung} from '../../backend/src/util.js';
const listener=globalThis.addEventListener;globalThis.addEventListener=()=>{};
const {Net}=await import('../../src/game/net.js');globalThis.addEventListener=listener;
test('game logout uses the accepted JSON transport and invalidates the shared server session',async()=>{
  const db=new DatabaseSync(':memory:');for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])db.exec(readFileSync(new URL('../../'+path,import.meta.url),'utf8'));
  db.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'logout_fixture','unused','unused')");
  const statement=(sql,args=[])=>({bind:(...a)=>statement(sql,a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})});
  const env={SESSION_KEY:'logout-local-fixture',DB:{prepare:statement,batch:async queries=>Promise.all(queries.map(q=>q.run()))}},fetcher=globalThis.fetch,flush=Net.flush;
  let cookie='phien='+await ky(env,{u:1,t:Date.now()+60000,v:0});
  globalThis.fetch=(url,init)=>worker.fetch(new Request('https://game.test'+url,{...init,headers:{...init.headers,Cookie:cookie,Origin:'https://game.test'}}),env);
  Net.flush=async()=>{};Net.me={ten:'logout_fixture'};
  try{await Net.logout();assert.equal(db.prepare('SELECT version FROM portal_account_versions WHERE user_id=1').get()?.version,1);assert.equal(await nguoiDung(new Request('https://game.test/',{headers:{Cookie:cookie}}),env),null);assert.equal(Net.me,null);
    const {datCauHinh}=await import('../../backend/src/cauhinh.js');await datCauHinh(env,'bao_tri',{den:Date.now()+60000,cau:'Fixture maintenance'});
    cookie='phien='+await ky(env,{u:1,t:Date.now()+60000,v:1});Net.me={ten:'logout_fixture'};await Net.logout();
    assert.equal(db.prepare('SELECT version FROM portal_account_versions WHERE user_id=1').get().version,2,'logout must revoke even during maintenance');
    const current='phien='+await ky(env,{u:1,t:Date.now()+60000,v:2});assert.equal((await worker.fetch(new Request('https://game.test/api/toi',{headers:{Cookie:current}}),env)).status,503,'maintenance still applies to game access');
    await datCauHinh(env,'bao_tri',null);
  }
  finally{globalThis.fetch=fetcher;Net.flush=flush;db.close();}
});
test('maintenance or upstream errors cannot masquerade as a completed logout',async()=>{
  const fetcher=globalThis.fetch,flush=Net.flush,warn=Net.onWarn,lost=Net.onLost,me={ten:'active_session'};let lostCalls=0;
  globalThis.fetch=async()=>Response.json({ma:'bao-tri',loi:'Fixture bảo trì'},{status:503});Net.flush=async()=>{};Net.me=me;Net.onWarn=()=>{};Net.onLost=()=>lostCalls++;
  try{await assert.rejects(Net.logout(),/bảo trì/);assert.equal(Net.me,me);assert.equal(lostCalls,0);}finally{globalThis.fetch=fetcher;Net.flush=flush;Net.onWarn=warn;Net.onLost=lost;Net.me=null;}
});
test('failed logout preserves identity for retry and reports the failure instead of pretending success',async()=>{
  const fetcher=globalThis.fetch,flush=Net.flush,warn=Net.onWarn,me={ten:'still_signed_in'};let message='';
  globalThis.fetch=async()=>{throw Error('offline');};Net.flush=async()=>{};Net.me=me;Net.onWarn=text=>message=text;
  try{await assert.rejects(Net.logout(),/Không kết nối/);assert.equal(Net.me,me);assert.match(message,/Chưa đăng xuất/);}
  finally{globalThis.fetch=fetcher;Net.flush=flush;Net.onWarn=warn;Net.me=null;}
});
