// Compare independent CTC/PHLT databases using real local workerd D1 receipts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {queueRoomReward,queueRoomRewards,flushRoomRewards,claimRoomRewards} from '../src/room-rewards.js';
import {chayCoThu} from '../src/nguyentu.js';
import {tongExp} from '../src/thuong.js';
import {periodKeyVN} from '../src/realm-policy.js';
const runtimePath=process.env.AUDIT_MINIFLARE||(process.env.AUDIT_TOOL_MODULES?process.env.AUDIT_TOOL_MODULES+'/miniflare/dist/src/index.js':'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/miniflare/dist/src/index.js');
const {Miniflare,convertV4MiniflareOptions}=await import(pathToFileURL(runtimePath));
const runtime=new Miniflare(convertV4MiniflareOptions({name:'realm-reward-local',modules:true,
  script:'export default {fetch(){return new Response("local");}}',d1Databases:{CTC:'ctc-reward-local',PHLT:'phlt-reward-local'},compatibilityDate:'2026-11-01'}));
try {
  for(const realm of ['ctc','phlt']){
    const DB=await runtime.getD1Database(realm.toUpperCase()),env={REALM_COMPAT:'1',DB,REALM_ID:realm};
    await DB.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,ten TEXT UNIQUE); CREATE TABLE characters(id INTEGER PRIMARY KEY,user_id INTEGER,slot INTEGER,data TEXT,ver INTEGER DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL); INSERT INTO users VALUES(1,'fixture');");
    const initial={lvl:60,exp:0,gold:118,bag:[]};
    await DB.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').bind(JSON.stringify(initial)).run();
    const room={env},owner={uid:1,o:0,characterId:1};
    queueRoomReward(room,'snCho','fixture',owner,'snThuong',37,251,[],{dem:1,toiDa:3});
    await flushRoomRewards(room,'fixture');
    const claim=()=>chayCoThu({env,request:new Request('https://local.invalid')},c=>claimRoomRewards(c.env,1,0));
    await Promise.all([claim(),claim()]);
    const hero=JSON.parse((await DB.prepare('SELECT data FROM characters WHERE id=1').first()).data);
    assert.equal(tongExp(hero)-tongExp(initial),realm==='phlt'?502:251);
    assert.equal(hero.gold,118);assert.deepEqual(hero.bag,[]);assert.equal(await claim(),null);
    const receipt=await DB.prepare('SELECT claimed,payload FROM room_rewards').first();
    assert.equal(receipt.claimed,1);
    assert.deepEqual(Object.fromEntries(Object.entries(JSON.parse(receipt.payload)).filter(([k])=>['baseExp','awardedExp','policyVersion'].includes(k))),
      {baseExp:251,awardedExp:realm==='phlt'?502:251,policyVersion:1});
    console.log(`PASS ${realm} local D1 receipt EXP scaled once, replay cannot credit again, money unchanged`);
    const migration=readFileSync(new URL('../staging-migrations/0021_weekly_progress.sql',import.meta.url),'utf8');
    await DB.batch(migration.split(';').map(s=>s.trim()).filter(Boolean).map(s=>DB.prepare(s)));
    const week=periodKeyVN(Date.now()).week;
    for(let i=0;i<100;i++)queueRoomRewards(room,'mcvCho',[{account:'fixture',owner,kind:'mcvKq',zone:53,kn:1,objective:{kills:1,week}}]);
    await flushRoomRewards(room,'fixture');
    await DB.prepare("CREATE TRIGGER fail_proof BEFORE INSERT ON weekly_kills BEGIN SELECT RAISE(ABORT,'proof-failure'); END").run();
    const before=(await DB.prepare('SELECT data FROM characters').first()).data;
    await assert.rejects(claim,/proof-failure/);
    assert.equal((await DB.prepare('SELECT data FROM characters').first()).data,before);
    await DB.exec('DROP TRIGGER fail_proof');
    await Promise.all([claim(),claim()]);
    assert.equal((await DB.prepare('SELECT earned FROM weekly_kills').first()).earned,100);
    assert.equal(await claim(),null);
    console.log(`PASS ${realm} verified kill proof is atomic with EXP/claim and duplicate claims cannot repeat it`);
  }
} finally {await runtime.dispose();}
