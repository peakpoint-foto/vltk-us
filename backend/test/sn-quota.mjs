import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,loadQc} from '../src/phong/qc-storage.js';
import {SAN_NHIM as SN} from '../src/phong/san-nhim.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
import {roomRewardSchema,flushRoomRewards} from '../src/room-rewards.js';
import {ymdVN} from '../src/gio.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));await roomRewardSchema(DB);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'quota','fixture','fixture'); INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,'{}'),(2,1,1,'{}')");
const owner={uid:1,o:0,characterId:1,lvl:75,tk:'quota',ten:'QuotaHero',zone:37,chiso:{dmg:[5000000,5000000]}};
function storage(){return {rows:new Map(),alarm:null,fail:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows);let alarm=this.alarm;await fn({async put(k,v){rows.set(k,structuredClone(v));},async delete(k){rows.delete(k);},async setAlarm(at){alarm=at;},async deleteAlarm(){alarm=null;}});if(this.fail)throw Error('store fail');this.rows=rows;this.alarm=alarm;}};}
const room=store=>({state:{storage:store},env:{DB},socks:new Set()});
const hit=(ph,u,who=owner,publish=false)=>qcEvent(ph,async()=>SN.dam(ph,who,{u,d:5000000},await readSnQuota(ph,who)),{publish});
const view=(ph,who=owner)=>qcEvent(ph,async()=>SN.tick(ph,who.tk,37,75,await readSnQuota(ph,who)));
let failed=0;async function test(name,fn){DB.raw.exec('DELETE FROM room_rewards');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await test('three pending kills exhaust one character while another slot keeps its own quota',async()=>{
 const ph=room(storage()),initial=await view(ph);for(const m of initial.snh.ds.slice(0,3))await hit(ph,m[0]);const fourth=initial.snh.ds[3][0],hp=ph.snh.ds.get(fourth).mau;await hit(ph,fourth);assert.equal(ph.snh.ds.get(fourth).mau,hp);assert.equal(ph.snh.dem,3);assert.equal((await view(ph)).snh.dem,3);
 const other={...owner,o:1,characterId:2,ten:'OtherHero'};assert.equal((await view(ph,other)).snh.dem,0);for(const m of initial.snh.ds.slice(3))await hit(ph,m[0],other);assert.equal(ph.snh.dem,6);assert.equal((await view(ph,other)).snh.dem,3);
});
await test('published and claimed receipts still consume quota; pending replay IDs are deduplicated',async()=>{
 const ph=room(storage()),initial=await view(ph);await hit(ph,initial.snh.ds[0][0],owner,true);DB.raw.exec('UPDATE room_rewards SET claimed=1');await hit(ph,initial.snh.ds[1][0]);
 const old=structuredClone(ph.snCho.get('quota'));await qcEvent(ph,()=>flushRoomRewards(ph));ph.snCho.set('quota',old);assert.equal((await readSnQuota(ph,owner)).dem,2);await hit(ph,initial.snh.ds[2][0]);assert.equal((await readSnQuota(ph,owner)).dem,3);
});
await test('room restart and fresh wave do not reset the daily character allowance',async()=>{
 const store=storage(),ph=room(store),initial=await view(ph);for(const m of initial.snh.ds.slice(0,3))await hit(ph,m[0]);const next=room(store);await loadQc(next);assert.equal((await readSnQuota(next,owner)).dem,3);
 await qcEvent(next,()=>{next.snh.ket=1;next.snh.het=0;});const reopened=await view(next);assert.ok(reopened.snh.u>initial.snh.u);assert.equal(reopened.snh.dem,3);await hit(next,reopened.snh.ds[0][0]);assert.equal(next.snh.dem,0);
});
await test('midnight UTC+7 resets quota without waiting for room expiry or changing old receipts',async()=>{
 const wall=Date.now;let clock=Date.UTC(2026,10,14,16,59,59);Date.now=()=>clock;
 try{const ph=room(storage()),initial=await view(ph);for(const m of initial.snh.ds.slice(0,3))await hit(ph,m[0]);const day=ymdVN();clock+=2000;assert.notEqual(ymdVN(),day);assert.equal((await view(ph)).snh.dem,0);await hit(ph,initial.snh.ds[3][0]);assert.equal((await view(ph)).snh.dem,1);assert.equal(ph.snCho.get('quota')._grants.filter(g=>g.metadata.ngay===day).length,3);}finally{Date.now=wall;}
});
await test('failed storage commit does not consume a daily allowance',async()=>{
 const store=storage(),ph=room(store),initial=await view(ph);store.fail=true;await assert.rejects(()=>hit(ph,initial.snh.ds[0][0]),/store fail/);store.fail=false;assert.equal((await readSnQuota(ph,owner)).dem,0);await hit(ph,initial.snh.ds[0][0]);assert.equal((await readSnQuota(ph,owner)).dem,1);
});
await test('undated legacy SN receipts block new damage without inventing a historical day',async()=>{
 const ph=room(storage()),initial=await view(ph),u=initial.snh.ds[0][0],hp=ph.snh.ds.get(u).mau;
 DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,1,0,1,37,10,?)').run('legacy-sn',JSON.stringify({kind:'snThuong',dem:1}));const quota=await readSnQuota(ph,owner);assert.ok(quota.doiSoat);assert.ok((await view(ph)).snh.quotaDangDoiSoat);await hit(ph,u);assert.equal(ph.snh.ds.get(u).mau,hp);
});
await test('invalid or mismatched admission cannot alter HP or create a grant',async()=>{
 const ph=room(storage()),initial=await view(ph),u=initial.snh.ds[0][0],hp=ph.snh.ds.get(u).mau;await assert.rejects(()=>readSnQuota(ph,{...owner,characterId:null}),/sn-quota-owner/);
 await qcEvent(ph,()=>SN.dam(ph,owner,{u,d:5000000}));const quota=await readSnQuota(ph,{...owner,o:1,characterId:2});await qcEvent(ph,()=>SN.dam(ph,owner,{u,d:5000000},quota));assert.equal(ph.snh.ds.get(u).mau,hp);assert.equal(ph.snCho.size,0);
});
await test('aggregate-only and quarantined legacy SN rewards keep the account in reconciliation',async()=>{
 const ph=room(storage());await view(ph);ph.snCho.set('quota',{kn:10,tin:[]});assert.ok((await readSnQuota(ph,owner)).doiSoat);
 await qcEvent(ph,()=>flushRoomRewards(ph));assert.ok((await readSnQuota(ph,owner)).doiSoat);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_reward_quarantine').get().n,1);DB.raw.exec('DELETE FROM room_reward_quarantine');
 ph.snCho.set('quota',{kn:0,tin:[],_legacy:{id:'legacy-held',account:'quota',source:'snCho',kn:10}});assert.ok((await readSnQuota(ph,owner)).doiSoat);
});
await test('malformed JSON cannot break shared schema bootstrap and blocks only its attributable owner',async()=>{
 DB.raw.exec('DROP INDEX IF EXISTS room_rewards_daily; DROP INDEX IF EXISTS room_rewards_sn_review');DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,1,0,1,37,10,?)').run('bad-payload','not-json');
 const db={prepare:DB.prepare,batch:DB.batch};await roomRewardSchema(db);const ph=room(storage());assert.ok((await readSnQuota(ph,owner)).doiSoat);assert.ok(!(await readSnQuota(ph,{...owner,o:1,characterId:2})).doiSoat);
});
DB.raw.close();if(failed)process.exitCode=1;
