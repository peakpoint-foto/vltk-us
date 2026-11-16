import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {nhip} from '../src/api/nhip.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import {movementLanding} from '../src/movement-terrain.js';
import VD from '../src/viem-de.json';
import VA from '../src/vuot-ai.json';
import PH from '../src/phong-hoa.json';
import TK from '../src/tong-kim.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'reviveproof','fixture','fixture')");
const hero={name:'ReviveProof',lvl:30,exp:1000,gold:1000,bag:[],equip:{},viTri:{z:53,x:7548,y:3966},srv:{vt:{z:53,x:7548,y:3966,t:Date.now(),credit:0},chet:{id:crypto.randomUUID(),luc:Date.now()},mau:{hp:0,mp:0,t:Date.now()}}};
grantNpcLuck(hero);DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const response=await chayCoThu({env,nd:{id:1,ten:'reviveproof'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,s:{z:53,x:7548,y:3966},hp:100,mp:100,hoiSinh:1,revive:true})})},nhip);
assert.equal(response.status,200);const reply=await response.json(),saved=read();
assert.equal(saved.srv.mau.hp,0,'a positive HP report cannot revive a server-marked corpse');
assert.deepEqual(saved.srv.chet,hero.srv.chet);assert.ok(saved.npcStates[441],'only an authorized revive clears revive-expiring states');
assert.equal(saved.exp,hero.exp);assert.equal(saved.gold,hero.gold);assert.equal(reply.nhipBo.hp.hp,0);
console.log('PASS raw positive HP and invented revive flags cannot revive, heal or clear revive-only states');
const call=async(hp=100)=>{const r=await chayCoThu({env,nd:{id:1,ten:'reviveproof'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,s:{z:53,x:7548,y:3966},hp,mp:100})})},nhip);assert.equal(r.status,200);return r.json();};
const write=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
for(const mau of [undefined,{hp:0,mp:0},{hp:0,mp:0,t:0}]){
  const legacy=structuredClone(hero);if(mau)legacy.srv.mau=mau;else delete legacy.srv.mau;write(legacy);await call();assert.equal(read().srv.mau.hp,0);assert.deepEqual(read().srv.chet,hero.srv.chet);assert.ok(read().npcStates[441]);
}
console.log('PASS death marker cannot bypass health guard through absent or zero clock');
const initial=structuredClone(hero);delete initial.srv.chet;delete initial.srv.mau;write(initial);await call(0);const first=read();assert.match(first.srv.chet.id,/^[0-9a-f-]{36}$/);assert.equal(first.srv.mau.hp,0);assert.ok(first.exp<initial.exp);await call();assert.equal(read().exp,first.exp);assert.deepEqual(read().srv.chet,first.srv.chet);assert.equal(read().srv.mau.hp,0);
console.log('PASS first observed death mints identity and applies penalty once despite positive retry');
write(initial);const nested=await chayCoThu({env,nd:{id:1,ten:'reviveproof'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,s:{z:53,x:7548,y:3966,hp:0,mp:0}})})},nhip);assert.equal(nested.status,200);assert.equal(read().srv.mau?.hp,0,'actual Main sends health inside s');assert.ok(read().srv.chet?.id);
console.log('PASS actual Main nested health report reaches server death tracking');
for(const [z,at] of [...VA.cap.map(b=>[b.bai,VA.vao]),[VD.bai,VD.vao],[PH.bai,PH.vao],[TK.bai,TK.phe[0].hau.diem[0]]]){
  const privateHero=structuredClone(initial),position=movementLanding(z,...at);assert.ok(position);privateHero.viTri=position;privateHero.srv.vt={...position,t:Date.now(),credit:0};write(privateHero);
  const response=await chayCoThu({env,nd:{id:1,ten:'reviveproof'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,s:{...position,hp:0,mp:0}})})},nhip);assert.equal(response.status,200,await response.text());assert.equal(read().srv.mau.hp,0);assert.ok(read().srv.chet.id);assert.equal(read().exp,privateHero.exp,'private activity keeps its no-EXP-death-penalty policy');
}
console.log('PASS VA VD PH TK tracked deaths preserve existing no-EXP-penalty zone policy');
write(initial);const switched=await chayCoThu({env,nd:{id:1,ten:'reviveproof'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,s:{z:480,x:VA.vao[0],y:VA.vao[1],hp:0,mp:0}})})},nhip);assert.equal(switched.status,409);assert.equal(read().exp,initial.exp);assert.equal(read().srv.mau,undefined);assert.equal(read().srv.chet,undefined);
console.log('PASS requested private destination is rejected before health/death/EXP mutation');
