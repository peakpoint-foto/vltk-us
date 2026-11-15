import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeDB} from './d1shim.mjs';
import worker from '../src/index.js';
import {Phong} from '../src/phong/index.js';
import HEAL from '../src/thuoc-heal.json';
import ITEMS from '../../assets/web/item/items.json';
async function harness({pay=true,regen=false}={}){
 const db=makeDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),rooms=new Map(),env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'k',SESSION_TTL:'604800',TEST_MODE:'1',PRIVATE_FARM_V2:'1',ASSETS:{fetch:async()=>new Response('',{status:404})}};let cookie='';
 env.PHONG={idFromName:n=>n,get:id=>({fetch:async req=>{if(!id.startsWith('private-farm-v2:'))return new Response(JSON.stringify({ai:[],tin:[],tinId:0,online:1}));if(!rooms.has(id)){const storage={rows:new Map(),async list({prefix}){return structuredClone(new Map([...this.rows].filter(([k])=>k.startsWith(prefix))));},async transaction(fn){const next=structuredClone(this.rows);await fn({put:async(k,v)=>next.set(k,structuredClone(v)),delete:async k=>next.delete(k),setAlarm:async()=>{},deleteAlarm:async()=>{}});this.rows=next;}};rooms.set(id,new Phong({id,storage},env));}return rooms.get(id).fetch(req);}})};
 async function call(path,body){const r=await worker.fetch(new Request('https://test/api/'+path,{method:'POST',headers:{'content-type':'application/json',Cookie:cookie},body:JSON.stringify(body)}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return{status:r.status,j:await r.json()};}
 await call('dang-ky',{ten:'mana_gateway_test',mk:'secret123'});await call('nv/0',{hero:{name:'KiemThu',series:0,sex:'m'}});
 const uid=(await db.prepare('SELECT id FROM users WHERE ten=?').bind('mana_gateway_test').first()).id,row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=0').bind(uid).first(),cid=row.id;
 const armor=ITEMS.items.find(x=>x.t===2),hero={...JSON.parse(row.data),lvl:100,start:{str:20,dex:20,vit:20,eng:1000},equip:regen?{Cloth:{u:88,k:armor.k,d:[['manareplenish_v',2]],n:1}}:{},bag:[],skills:{10:1,14:1},srv:{vt:{z:145,x:100,y:100,c:0,t:Date.now()},mau:{hp:100,mp:500,t:Date.now()}},viTri:{z:145,x:100,y:100}};
 const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data),save=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();await save(hero);
 const entry=await call('private-farm',{o:0,viec:'vao'}),stream=entry.j.pve.stream;if(pay)assert.equal((await call('private-farm',{o:0,viec:'lenh',packet:{stream,seq:1,casts:[10]}})).status,200);
 const pulse=(extra={})=>call('nhip',{o:0,s:{z:145,x:100,y:100,c:0},hp:20,mp:100,...extra});return{db,env,cid,uid,call,read,save,pulse,stream};
}
const realNow=Date.now;let wall=realNow();Date.now=()=>wall;
try{
 const h=await harness();assert.equal((await h.read()).srv.mau.mp,498);
 const reply=await h.pulse();assert.equal(reply.status,200);assert.equal((await h.read()).srv.mau.mp,498,'client MP echo must not refund an already paid cast');
 assert.equal(reply.j.nhipBo.mana.mp,498);assert.equal(reply.j.nhipBo.mana.cid,h.cid);assert.ok(reply.j.nhipBo.mana.rev>0);
 for(let n=0;n<10;n++)assert.equal((await h.pulse({mp:n%2?0:100})).status,200);assert.equal((await h.read()).srv.mau.mp,498,'neither a high nor low client MP echo is a second resource mutation');
 const hpBefore=(await h.read()).srv.mau.hp;assert.equal((await h.call('nhip',{o:0,mp:100})).status,200);assert.equal((await h.read()).srv.mau.hp,hpBefore,'MP-only synchronization cannot kill the player');
 delete h.env.PRIVATE_FARM_V2;assert.equal((await h.pulse({s:{z:145,c:1,x:100,y:100}})).status,200);assert.equal((await h.read()).srv.mau.mp,498,'flag-off/shared mode cannot erase authoritative paid resources');
 assert.equal((await h.pulse({s:{z:53,c:0,x:100,y:100}})).status,200);assert.equal((await h.read()).srv.mau.mp,498,'town travel cannot reset the balance');
 const potion=await harness(),opened=await potion.call('drink-stream',{o:0}),key=Object.keys(HEAL.heal).find(k=>HEAL.heal[k].mp&&HEAL.heal[k].mp[0]*HEAL.heal[k].mp[1]<500),effect=HEAL.heal[key].mp,ph=await potion.read();ph.srv.mau.mp=498.75;ph.bag=[{u:321,k:key,n:2,x:0,y:0}];await potion.save(ph);
 const drink=[[321,1,opened.j.drinks.stream,1,potion.cid]],drank=await potion.pulse({uong:drink});assert.equal(drank.status,200);const expected=498.75+effect[0];assert.equal((await potion.read()).srv.mau.mp,expected);assert.equal((await potion.read()).bag[0].n,1);
 assert.equal((await potion.pulse({uong:drink})).status,200);assert.equal((await potion.read()).srv.mau.mp,expected);assert.equal((await potion.read()).bag[0].n,1,'replayed drink ACK cannot heal or debit twice');
 wall+=(effect[1]-1)*500;await potion.pulse();assert.equal((await potion.read()).srv.mau.mp,498.75+effect[0]*effect[1],'remaining native ticks settle once over elapsed time');
 const regen=await harness({regen:true});wall+=1000;assert.equal((await regen.pulse()).status,200);assert.equal((await regen.read()).srv.mau.mp,502,'native gear regeneration is credited once using elapsed server time');
 for(let n=0;n<5;n++)await regen.pulse();assert.equal((await regen.read()).srv.mau.mp,502,'there is no minimum-dt refill per request');
 wall+=1000;const removed=await regen.call('do',{o:0,act:'thao',slot:'Cloth'});assert.equal(removed.status,200);assert.equal((await regen.read()).srv.mau.mp,506);wall+=1000;await regen.pulse();assert.equal((await regen.read()).srv.mau.mp,506,'removed regeneration gear cannot keep crediting mana');
 const legacy=await harness({pay:false});assert.equal((await legacy.pulse()).status,200);assert.equal((await legacy.read()).srv.mau.mp,1100,'unmanaged legacy gameplay retains its existing synchronization');
 const revival=await harness(),rh=await revival.read();rh.srv.mau.hp=0;rh.srv.mau.mp=123;rh.srv.chet={luc:wall};await revival.save(rh);assert.equal((await revival.pulse({hp:100,mp:0})).status,200);assert.equal((await revival.read()).srv.mau.mp,123,'positive HP echo cannot refill or revive a corpse');assert.equal((await revival.read()).srv.mau.hp,0);assert.ok((await revival.read()).srv.chet);
 const alive=await revival.read();alive.srv.mau.mp=100;await revival.save(alive);await revival.pulse({hp:100,mp:100});assert.equal((await revival.read()).srv.mau.mp,100,'an alive echo cannot replay the revival refill');
 const nested=await harness(),nh=await nested.read();nh.srv.mau.hp=0;nh.srv.mau.mp=123;nh.srv.chet={luc:wall};await nested.save(nh);
 assert.equal((await nested.call('nhip',{o:0,s:{z:145,x:100,y:100,c:0,hp:100,mp:0}})).status,200);assert.ok((await nested.read()).srv.chet,'nested client HP cannot clear server death');assert.equal((await nested.read()).srv.mau.hp,0);assert.equal((await nested.read()).srv.mau.mp,123);
 console.log('Private mana API: paid MP survives echo/high-low/partial pulses, flag/mode/map changes; source gear regen/time, potion debit/replay, gear removal and dead top-level/nested echo rejection and legacy behavior checked. Timed/party/rest/steal/shield effects still require their producers.');
}finally{Date.now=realNow;}
