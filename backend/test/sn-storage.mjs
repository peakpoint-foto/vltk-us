import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {qcEvent,loadQc,qcAlarm} from '../src/phong/qc-storage.js';
import {SAN_NHIM as SN} from '../src/phong/san-nhim.js';
import {roomRewardSchema} from '../src/room-rewards.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
import {ymdVN} from '../src/gio.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'durablesn','fixture','fixture'); INSERT INTO characters(user_id,slot,data) VALUES(1,0,'{\"lvl\":75,\"exp\":0}')");await roomRewardSchema(DB);
function storage(){return {rows:new Map(),alarm:null,fail:false,async list(){return structuredClone(this.rows);},async transaction(fn){const rows=structuredClone(this.rows);let alarm=this.alarm;await fn({async put(k,v){rows.set(k,structuredClone(v));},async delete(k){rows.delete(k);},async setAlarm(at){alarm=at;},async deleteAlarm(){alarm=null;}});if(this.fail)throw Error('store fail');this.rows=rows;this.alarm=alarm;}};}
const owner={uid:1,o:0,characterId:1,lvl:75,tk:'durablesn',ten:'SNHero',zone:37,chiso:{dmg:[5000000,5000000]}};
const room=store=>({state:{storage:store},env:{DB},socks:new Set()});
const tick=ph=>qcEvent(ph,async()=>SN.tick(ph,'durablesn',37,75,await readSnQuota(ph,owner)));
const hit=(ph,u,who=owner,publish=false)=>qcEvent(ph,async()=>SN.dam(ph,who,{u,d:5000000},await readSnQuota(ph,who)),{publish});
let failed=0;async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_sn_publish; DELETE FROM room_rewards');try{await fn();console.log('PASS',name);}catch(e){failed++;console.error('FAIL',name,e.message);}}
await test('wave, remaining HP and contribution survive reload without resetting its deadline',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph),u=initial.snh.ds[0][0],hp=initial.snh.ds[0][5];
 await qcEvent(ph,async()=>SN.dam(ph,{...owner,chiso:{dmg:[1,1]}},{u,d:1},await readSnQuota(ph,owner)));const next=room(store);await loadQc(next);
 assert.equal(next.snh.u,initial.snh.u);assert.equal(next.snh.het,initial.snh.het);assert.equal(next.snh.ds.get(u).mau,hp-1);assert.equal(next.snh.ds.get(u).nhan.get('durablesn'),1);
});
await test('death, counter and immutable reward commit together before D1 publication',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph),u=initial.snh.ds[0][0];await hit(ph,u);assert.ok(ph.snh.ds.get(u).ai);const grant=ph.snCho.get('durablesn')._grants[0];
 const next=room(store);await loadQc(next);assert.equal(next.snh.ds.get(u).ai,owner.ten);assert.equal(next.snh.dem,1);assert.equal(next.snCho.get('durablesn')._grants[0].id,grant.id);assert.ok(next.snCho.get('durablesn')._grants[0]._sealed);assert.ok(store.alarm);
 await hit(next,u);assert.equal(next.snh.dem,1);assert.equal(next.snCho.get('durablesn')._grants.length,1);assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM room_rewards').get().n,0);
});
await test('failed kill commit leaves living mob and no pending reward',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph),u=initial.snh.ds[0][0],hp=initial.snh.ds[0][5];store.fail=true;await assert.rejects(()=>hit(ph,u),/store fail/);assert.equal(ph.snh.ds.get(u).mau,hp);assert.equal(ph.snh.ds.get(u).ai,'');assert.equal(ph.snh.dem,0);assert.equal(ph.snCho?.size||0,0);
});
await test('D1 failure and room reload retain SN receipt for the shared background alarm',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph),u=initial.snh.ds[0][0];DB.raw.exec("CREATE TRIGGER fail_sn_publish BEFORE INSERT ON room_rewards BEGIN SELECT RAISE(ABORT,'SN publish fail'); END");
 await assert.rejects(()=>hit(ph,u,owner,true),/SN publish fail/);assert.ok(store.alarm);const id=ph.snCho.get('durablesn')._grants[0].id;DB.raw.exec('DROP TRIGGER fail_sn_publish');
 const next=room(store),wall=Date.now;Date.now=()=>store.alarm;try{await qcAlarm(next);}finally{Date.now=wall;}
 const receipt=DB.raw.prepare('SELECT id,exp,payload FROM room_rewards').get();assert.equal(receipt.id,id);assert.equal(JSON.parse(receipt.payload).dem,1);assert.equal(JSON.parse(receipt.payload).kind,'snThuong');assert.equal(store.alarm,null);assert.equal(next.snCho.get('durablesn')._grants.length,0);
});
await test('consuming an SN notice never drops a durable pending grant',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph);await hit(ph,initial.snh.ds[0][0]);const id=ph.snCho.get('durablesn')._grants[0].id;const notice=await tick(ph);assert.ok(notice.snThuong);
 const next=room(store);await loadQc(next);assert.equal(next.snCho.get('durablesn')._grants[0].id,id);assert.equal((await tick(next)).snThuong,undefined);
});
await test('restored completed wave stays resting until its recorded deadline',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph);for(const [i,m] of initial.snh.ds.entries())await hit(ph,m[0],i<3?owner:{...owner,o:1,characterId:2,ten:'SNHero2'});assert.equal(ph.snh.ket,1);const until=ph.snh.het;
 const next=room(store);await loadQc(next);assert.equal(next.snh.dem,6);assert.equal(next.snh.het,until);assert.equal((await tick(next)).snh.u,initial.snh.u);
 const day=ymdVN(),wall=Date.now;Date.now=()=>until+1;try{const opened=await tick(next);assert.equal(opened.snh.u,initial.snh.u+1);assert.equal(opened.snh.dem,ymdVN()===day?3:0);assert.equal(next.snh.dem,0);assert.ok(opened.snh.ds.every(m=>!m[8]&&m[5]>0));}finally{Date.now=wall;}
});
await test('queued damage from a socket closed while waiting cannot kill a hedgehog',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph),u=initial.snh.ds[0][0],hp=initial.snh.ds[0][5];let release;const gate=new Promise(r=>release=r),sock={...owner};
 const first=qcEvent(ph,()=>gate),second=hit(ph,u,sock);await new Promise(r=>setTimeout(r,0));sock.closed=true;release();await Promise.all([first,second]);assert.equal(ph.snh.ds.get(u).mau,hp);assert.equal(ph.snh.dem,0);
});
await test('new contributors cannot grow an SN monster beyond the bounded storage budget',async()=>{
 const store=storage(),ph=room(store),initial=await tick(ph),u=initial.snh.ds[0][0];await qcEvent(ph,()=>{const mob=ph.snh.ds.get(u);mob.nhan=new Map(Array.from({length:256},(_,i)=>['fixture'+i,1]));});
 const hp=ph.snh.ds.get(u).mau;await hit(ph,u);assert.equal(ph.snh.ds.get(u).mau,hp);assert.equal(ph.snh.ds.get(u).nhan.size,256);
});
DB.raw.close();if(failed)process.exitCode=1;
