import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {vuotAi} from '../src/api/vuotai.js';
import {viemDe} from '../src/api/viemde.js';
import {nhip} from '../src/api/nhip.js';
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB,PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})}};await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'staleactivity','fixture','fixture')");
const call=(fn,body)=>chayCoThu({env,nd:{id:1,ten:'staleactivity'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},fn);
const row=()=>DB.raw.prepare('SELECT data,ver FROM characters WHERE user_id=1 AND slot=0').get();
for(const handler of [vuotAi,viemDe]){
  DB.raw.exec('DELETE FROM characters');const hero={name:'StaleActivity',lvl:100,gold:10000,exp:1000,bag:[],equip:{},viTri:{z:53,x:7548,y:3966},srv:{vt:{z:53,x:7548,y:3966,t:Date.now(),credit:0},mau:{hp:123,mp:4,t:Date.now()}}};DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));
  await registerActivityFixture(DB,1);assert.equal((await call(handler,await activityFixtureIntent(DB,1,{viec:'vao',cap:2},handler===vuotAi?'va':'vd'))).status,200);const committed=row(),stale=await call(nhip,{s:{z:53,x:7548,y:3966,hp:100,mp:100},chet:1});assert.equal(stale.status,409,'old public heartbeat must not undo a committed activity entry');assert.deepEqual(row(),committed);
}
console.log('PASS old-world pulse cannot undo committed VA or VD entry, alter health or consume a new version');
