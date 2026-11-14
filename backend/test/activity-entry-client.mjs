import assert from 'node:assert/strict';
import {TravelQueue} from '../../src/game/travel-queue.js';
import {sendTravel} from '../../src/game/travel-client.js';
import {makeStrictDB} from './strict-db.mjs';
import {fileURLToPath} from 'node:url';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {readFileSync} from 'node:fs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={DB};await damBaoBang(env);DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'entryclient','fixture','fixture')");
const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};
for(const activity of ['va','vd']){
  DB.raw.exec('DELETE FROM characters');rows.clear();const hero={name:'EntryClient',lvl:100,gold:activity==='va'?0:10000,bag:[],equip:{},viTri:{z:53,x:7548,y:3966},srv:{vt:{z:53,x:7548,y:3966,t:Date.now(),credit:0},mau:{hp:123,mp:4,t:Date.now()}},...(activity==='vd'?{vd:{dang:{run:crypto.randomUUID()}}}:{})};DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));const cid=DB.raw.prepare('SELECT id FROM characters').get().id,d=issueDrinkStream(hero,cid);DB.raw.prepare('UPDATE characters SET data=?').run(JSON.stringify(hero));
  const q=new TravelQueue(storage);q.open('entry');q.bind({nv:hero,drinks:d});const body=q.prepare({kind:'activity-enter',activity,...(activity==='va'?{cap:2}:{})},hero);
  const reload=new TravelQueue(storage);assert.equal(reload.open('entry'),true);assert.deepEqual(reload.pending,body);reload.bind({nv:hero,drinks:d});
  const before=DB.raw.prepare('SELECT data,ver FROM characters').get();await assert.rejects(()=>sendTravel(reload,async packet=>{const res=await chayCoThu({env,nd:{id:1},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...packet})})},travel),reply=await res.json();assert.equal(res.status,409);throw Object.assign(Error(reply.loi),{status:res.status,response:reply});}),e=>!!e.reconciled);assert.equal(reload.pending,null);assert.deepEqual(DB.raw.prepare('SELECT data,ver FROM characters').get(),before);
}
console.log('PASS actual queue/sendTravel reconciles insufficient VA fee and active VD entry denials without stuck pending or writes');
rows.clear();const h={slot:0,viTri:{z:53,x:7548,y:3966},srv:{travelEpoch:1}},w={zone:{id:53},player:{x:7548,y:3966,hp:25,hpMax:100,mp:10,mpMax:50}},stream=crypto.randomUUID(),q=new TravelQueue(storage),d={v:2,cid:17,stream,acks:{[stream]:0}};q.open('barrier');q.bind({nv:h,drinks:d});
const order=[],extra={k:[[53,1]],chet:0,uong:[],nhat:[]};let release;const pulse=new Promise(resolve=>release=resolve),prepare=q.prepare.bind(q);q.prepare=(...args)=>{order.push('prepare');return prepare(...args);};
const frame={nv:h,drinks:d,character:{cid:17,ver:2,epoch:1},death:{dead:false,id:null},activity:null,health:{hp:25,hpMax:100,mp:10,mpMax:50}};
const Net={server:false,pulse:async(slot,point,pending)=>{order.push('pulse');assert.equal(point.hp,25);assert.equal(point.mp,20);assert.deepEqual(pending,extra);return pulse;},travel:async(slot,body)=>{if(body.kind==='revive-info'){order.push('info');return frame;}order.push('send');return {...frame,travel:{...body.intent,kind:body.kind},di:{z:53,at:[7548,3966]}};}};
const source=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8').match(/async function travelAction\([^\n]*\) \{[\s\S]*?\n\}/)?.[0];assert.ok(source);
const action=Function('h','w','q','Net','sendTravel','extra',`let hero=h,world=w,travelQueue=q,travelBusy=false,zoneLoad=null,pulsing=false,nhipLuc=0; const P={hud:{msg(){}}},takePending=()=>extra,receivePulse=()=>{},restoreTravelPending=()=>{},applyServer=()=>true,portalView=()=>{},xuLyPld=()=>{},loadTravelSnapshot=async()=>{}; ${source};return travelAction;`)(h,w,q,Net,sendTravel,extra);
const running=action({kind:'activity-enter',activity:'va',cap:2});await new Promise(resolve=>setTimeout(resolve,1));assert.deepEqual(order,['pulse']);assert.equal(q.pending,null);release(frame);assert.equal(await running,true);assert.deepEqual(order,['pulse','info','prepare','send']);assert.equal(q.pending,null);
console.log('PASS actual Main entry adapter awaits accepted HP/combat flush before info, durable prepare and send');
