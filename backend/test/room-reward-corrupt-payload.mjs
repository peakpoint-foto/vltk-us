import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {nhip} from '../src/api/nhip.js';
import {Phong} from '../src/phong/index.js';
import {QUAI_CHUNG} from '../src/phong/quai-chung.js';
import {chayCoThu} from '../src/nguyentu.js';
import {roomRewardSchema} from '../src/room-rewards.js';
import {nhanVat} from '../src/api/nv.js';
import {SAN_NHIM} from '../src/phong/san-nhim.js';
import {readSnQuota} from '../src/phong/sn-quota.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
let room,failDelivery=false;
const env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async(url,init)=>{const r=await room.fetch(new Request(url,init));if(failDelivery){failDelivery=false;DB.raw.exec("CREATE TRIGGER fail_credit BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'credit aborted'); END;");}return r;}})}};
await damBaoBang(env);await roomRewardSchema(DB);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'rewardowner','fixture','fixture')");
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=async(o=0)=>{const r=await chayCoThu({env,nd:{id:1,ten:'rewardowner'},request:new Request('https://local.invalid',{method:'POST',body:JSON.stringify({o,s:{z:319,x:100,y:100}})})},nhip);return {status:r.status,...await r.json()};};
function queue(){const sock={uid:1,o:0,tk:'rewardowner',ten:'Actor',zone:319,lvl:30,ws:{send(){}}};room.socks.add(sock);QUAI_CHUNG.thuong(room,sock,319,{dmg:new Map([['rewardowner',100]]),boss:0,ta:0});return room.qcCho.get('rewardowner').kn;}
let passed=0,failed=0;
async function test(name,fn){DB.raw.exec('DROP TRIGGER IF EXISTS fail_credit; DELETE FROM characters');if(DB.raw.prepare("SELECT name FROM sqlite_master WHERE name='room_rewards'").get())DB.raw.exec('DELETE FROM room_rewards');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify({name:'Actor',lvl:30,exp:0,gold:0,bag:[],equip:{},viTri:{z:319,x:100,y:100}}));room=new Phong({},env);failDelivery=false;try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.message);}}

const corrupt=(id,payload,exp=7)=>{const cid=DB.raw.prepare('SELECT id FROM characters WHERE user_id=1 AND slot=0').get().id;DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run(id,1,0,cid,319,exp,payload);};
const state=id=>DB.raw.prepare('SELECT claimed FROM room_rewards WHERE id=?').get(id)?.claimed;
await test('corrupt payload is quarantined and does not jam later grants',async()=>{
  const expected=queue();failDelivery=true;await assert.rejects(call,/credit aborted/);DB.raw.exec('DROP TRIGGER fail_credit');
  corrupt('!first','not-json{');corrupt('~last','{"kind":');
  const r=await call();assert.equal(r.status,200);assert.equal(read().exp,expected);
  assert.equal(state('!first'),2);assert.equal(state('~last'),2);
  const q=DB.raw.prepare("SELECT id,reason,payload FROM room_reward_quarantine WHERE reason='payload-corrupt' ORDER BY id").all();
  assert.deepEqual(q.map(x=>x.id),['!first','~last']);assert.equal(JSON.parse(q[0].payload).raw,'not-json{');
  assert.equal((await call()).status,200);assert.equal(read().exp,expected);
});
await test('a lone corrupt payload is settled once and never grants EXP',async()=>{
  corrupt('only','\u0000garbage',999999);
  assert.equal((await call()).status,200);assert.equal(read().exp,0);assert.equal(state('only'),2);
  assert.equal((await call()).status,200);assert.equal(read().exp,0);
  assert.equal(DB.raw.prepare("SELECT count(*) n FROM room_reward_quarantine WHERE id='only'").get().n,1);
});
await test('corrupt payload of another character is not touched',async()=>{
  corrupt('mine','{bad');
  DB.raw.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload,claimed) VALUES(?,?,?,?,?,?,?,0)').run('other',1,0,999999,319,5,'{bad');
  await call();assert.equal(state('mine'),2);assert.equal(state('other'),0);
});
console.log(`${passed} room reward corrupt-payload checks passed; ${failed} failed`);process.exit(failed?1:0);
