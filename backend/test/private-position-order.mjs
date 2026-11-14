import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})},PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}))})}};let cookie='';
async function call(path,body,method='POST'){const r=await worker.fetch(new Request('https://test/api/'+path,{method,headers:{Cookie:cookie,'content-type':'application/json'},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
await call('dang-ky',{ten:'position_order_test',mk:'secret123'});await call('nv/0',{hero:{v:1,name:'KiemThu',lvl:40,exp:0,series:0,sex:'m',start:{str:20,dex:20,vit:20,eng:20},attr:{},skills:{},bag:[{u:321,k:'potion:6',n:2,x:0,y:0}],equip:{},viTri:{z:53,x:100,y:100},srv:{privateFarmV2:1,privateFarmBossV2:1,mau:{hp:100,mp:50,t:Date.now()},vt:{z:53,x:100,y:100,c:0,t:Date.now()}}}});
const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('position_order_test').first()).id,read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data);
const opened=await call('private-position',{o:0});assert.equal(opened.status,200,'managed presence needs a server-issued writer nonce');const ticket=opened.j.position,packet=seq=>({cid:ticket.cid,stream:ticket.stream,seq}),pulse=(seq,z,extra={})=>call('nhip',{o:0,s:{z,x:100,y:100,c:0},position:packet(seq),...extra});
assert.equal((await pulse(2,145)).status,200);const accepted=await read();assert.equal(accepted.viTri.z,145);assert.equal(accepted.srv.privatePosition.seq,2);
assert.equal((await pulse(1,53)).status,409);assert.deepEqual(await read(),accepted,'late pulse cannot change resources, reward state or accepted map');assert.equal((await pulse(2,53)).status,409);
assert.equal((await call('nhip',{o:0,s:{z:53,x:100,y:100}})).status,409,'missing cursor cannot bypass established authority');
assert.equal((await call('nhip',{o:0,s:{z:53},position:{...packet(3),cid:ticket.cid+1}})).status,409);
const drinks=await call('drink-stream',{o:0});assert.equal((await pulse(1,53,{uong:[[321,1,drinks.j.drinks.stream,1,ticket.cid]]})).status,409);assert.equal((await read()).bag[0].n,2,'stale pulse must not consume medicine');
const next=await call('private-position',{o:0});assert.equal(next.status,200);assert.notEqual(next.j.position.stream,ticket.stream);assert.equal((await pulse(99,53)).status,409,'older tab cannot regain writer role with a large sequence');
delete env.PRIVATE_FARM_V2;assert.equal((await call('private-position',{o:0})).status,200,'existing position ledger can rebind after flag off');
const h=await read();h.srv.privatePosition=null;await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();assert.equal((await call('private-position',{o:0})).status,409,'malformed existing authority cannot reseed');assert.equal((await call('nhip',{o:0,s:{z:145},position:packet(100)})).status,409);
console.log('Private position order: issued nonce/CID, newer pulse wins, missing/old/duplicate/other-tab packets reject before mutation, medicine untouched, flag-off rebind and malformed-state protection passed');
