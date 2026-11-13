import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {makeStrictDB} from './strict-db.mjs';
import {readSnQuota} from '../src/phong/sn-quota.js';
import {roomRewardSchema} from '../src/room-rewards.js';
import {ymdVN} from '../src/gio.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'queryquota','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{}'),(2,1,1,'{}')");
const owner={uid:1,o:0,characterId:1,tk:'queryquota'},ph={env:{DB},snCho:new Map()};let failed=0;
async function measure(who=owner){const prepare=DB.prepare,queries=[];DB.prepare=sql=>{const st=prepare(sql);if(!sql.trim().startsWith('SELECT'))return st;return {...st,bind(...args){queries.push({sql,args});return st.bind(...args);}};};try{return {quota:await readSnQuota(ph,who),queries};}finally{DB.prepare=prepare;}}
async function test(name,fn){try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await test('one prepared D1 read returns the full authoritative quota decision',async()=>{const result=await measure();assert.equal(result.queries.length,1);assert.equal(result.quota.dem,0);assert.equal(result.quota.doiSoat,false);});
await test('large valid history stays outside the legacy review index and indexed admission plan',async()=>{
 const insert=DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,1,37,1,?,1)');DB.raw.exec('BEGIN');try{for(let i=0;i<15000;i++)insert.run('history-'+i,JSON.stringify({kind:i<10000?'snThuong':'qcKq',ngay:20250101}));DB.raw.exec('COMMIT');}catch(e){DB.raw.exec('ROLLBACK');throw e;}
 const result=await measure();assert.equal(result.quota.dem,0);assert.equal(result.quota.doiSoat,false);assert.equal(result.queries.length,1);
 const plan=DB.raw.prepare('EXPLAIN QUERY PLAN '+result.queries[0].sql).all(...result.queries[0].args).map(r=>r.detail);assert.ok(plan.some(x=>x.includes('room_rewards_daily')));const reviews=plan.filter(x=>x.includes('room_rewards_sn_review'));assert.equal(reviews.length,2);assert.ok(reviews.every(x=>/user_id=\?.*slot=\?.*character_id=\?/.test(x)));assert.ok(plan.some(x=>x.includes('room_reward_quarantine_account')));assert.ok(!plan.some(x=>/SCAN room_rewards\b/.test(x)));
 writeFileSync(new URL('../../docs/AUDIT-ONLINE-20261113-2237/sn-quota-query-plan.json',import.meta.url),JSON.stringify({scope:'Local SQLite plan, not production D1 billing',validHistoricalRows:15000,preparedReads:result.queries.length,plan},null,2)+'\n');
});
await test('one-read result still deduplicates published and unpublished receipt IDs',async()=>{
 const insert=DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,1,0,1,37,1,?,1)');for(const id of ['today-1','today-2'])insert.run(id,JSON.stringify({kind:'snThuong',ngay:ymdVN()}));ph.snCho.set(owner.tk,{_grants:['today-1','pending-3'].map(id=>({id,account:owner.tk,uid:1,slot:0,characterId:1,kind:'snThuong',metadata:{ngay:ymdVN()}}))});const result=await measure();assert.equal(result.quota.dem,3);assert.equal(result.quota.doiSoat,false);ph.snCho.clear();
});
await test('malformed and NULL-incarnation legacy rows stay owner scoped',async()=>{
 DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,1,0,NULL,37,1,?)').run('unbound','not-json');assert.ok((await measure()).quota.doiSoat);assert.equal((await measure({...owner,o:1,characterId:2})).quota.doiSoat,false);DB.raw.exec("DELETE FROM room_rewards WHERE id='unbound'");
 DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,1,0,1,37,1,?)').run('undated',JSON.stringify({kind:'snThuong'}));assert.ok((await measure()).quota.doiSoat);DB.raw.exec("DELETE FROM room_rewards WHERE id='undated'");
});
await test('query errors never fall back to an empty allowance',async()=>{const prepare=DB.prepare;DB.prepare=sql=>sql.trim().startsWith('SELECT')?{bind:()=>({first:async()=>{throw Error('quota query failed');},all:async()=>{throw Error('quota query failed');}})}:prepare(sql);try{await assert.rejects(()=>readSnQuota(ph,owner),/quota query failed/);}finally{DB.prepare=prepare;}});
await test('missing or malformed aggregate decisions cannot mint an empty allowance',async()=>{const prepare=DB.prepare;try{for(const decision of [null,{quota_ids:'{}'},{quota_ids:'not-json'}]){DB.prepare=sql=>sql.trim().startsWith('SELECT')?{bind:()=>({first:async()=>decision})}:prepare(sql);await assert.rejects(()=>readSnQuota(ph,owner));}}finally{DB.prepare=prepare;}});
DB.raw.close();if(failed)process.exitCode=1;
