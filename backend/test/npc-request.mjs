import assert from 'node:assert/strict';
import {npcRequest} from '../../src/game/npc-request.js';
let passed=0;
async function test(name,action){await action();passed++;console.log('PASS '+name);}
function fixture(){
  const rows=new Map(),calls=[],committed=new Set();let debit=0,drop=false,wrongAck=false,quota=false;
  globalThis.sessionStorage={getItem:key=>rows.get(key)??null,setItem:(key,value)=>{if(quota)throw Error('quota');rows.set(key,value);},removeItem:key=>rows.delete(key)};
  const makeNet=()=>({me:{ten:'fixture'},server:false,call:async(_method,kind,body)=>{
    calls.push({kind,body:structuredClone(body)});
    if(['mo','ds'].includes(body.viec))return {menu:true};
    const identity=JSON.parse(atob(body.npcToken.split('.')[0]));
    if(!committed.has(identity.id)){committed.add(identity.id);debit++;}
    if(drop){drop=false;throw Object.assign(Error('lost ACK'),{net:true});}
    return {npcAck:{v:1,cid:body.cid,id:wrongAck?'foreign':identity.id},nv:{debit}};
  }});
  return {rows,calls,makeNet,debit:()=>debit,drop:()=>{drop=true;},wrong:()=>{wrongAck=true;},quota:()=>{quota=true;}};
}
const packet=(kind='kim-hoang',id=crypto.randomUUID())=>({viec:kind==='sat-thu'?'nhan':kind==='tay-luyen'?'tay':'nang',...(kind==='tay-luyen'?{khoa:[1],ht:10}:{}),u:1,cid:12,npcToken:btoa(JSON.stringify({id,cid:12,kind})).replace(/=+$/,'')+'.fixture'});
await test('intent is saved before sending and cleared only for matching ACK',async()=>{
  const f=fixture(),net=f.makeNet(),original=net.call;
  net.call=async(...args)=>{assert.equal(f.rows.size,1);return original(...args);};
  await npcRequest(net,'npc-kim-hoang',0,packet());assert.equal(f.rows.size,0);assert.equal(f.debit(),1);
});
for(const kind of ['npc-kim-hoang','sat-thu','npc-tay-luyen'])await test(kind+' recovers committed lost ACK on reload before opening menu',async()=>{
  const f=fixture(),body=packet(kind==='sat-thu'?'sat-thu':kind==='npc-tay-luyen'?'tay-luyen':'kim-hoang');f.drop();
  await assert.rejects(npcRequest(f.makeNet(),kind,0,body),/lost ACK/);assert.equal(f.rows.size,1);assert.equal(f.debit(),1);
  const menu=await npcRequest(f.makeNet(),kind,0,{viec:kind==='sat-thu'?'mo':'ds'});
  assert.equal(menu.menu,true);assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);
});
await test('retry of same intent drains pending operation once',async()=>{
  const f=fixture(),net=f.makeNet(),body=packet();f.drop();await assert.rejects(npcRequest(net,'npc-kim-hoang',0,body));await npcRequest(net,'npc-kim-hoang',0,body);assert.equal(f.debit(),1);assert.equal(f.calls.length,2);
});
await test('foreign ACK retains pending intent',async()=>{
  const f=fixture();f.wrong();await assert.rejects(npcRequest(f.makeNet(),'npc-kim-hoang',0,packet()),/xác nhận/);assert.equal(f.rows.size,1);
});
await test('quota failure prevents sending or consuming any input',async()=>{
  const f=fixture();f.quota();await assert.rejects(npcRequest(f.makeNet(),'npc-kim-hoang',0,packet()),/bộ nhớ/);assert.equal(f.calls.length,0);assert.equal(f.debit(),0);
});
await test('another account never drains prior account intent',async()=>{
  const f=fixture();f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-kim-hoang',0,packet()));const other=f.makeNet();other.me.ten='other';await npcRequest(other,'npc-kim-hoang',0,{viec:'ds'});assert.equal(f.rows.size,1);assert.equal(f.calls.length,2);
});
await test('account switch on the same Net before queue execution cannot send',async()=>{
  const f=fixture(),net=f.makeNet(),pending=npcRequest(net,'npc-kim-hoang',0,packet());net.me={ten:'other'};
  await assert.rejects(pending);assert.equal(f.calls.length,0);assert.equal(f.debit(),0);
});
await test('account switch preserves an existing pending intent before queued recovery',async()=>{
  const f=fixture(),net=f.makeNet();f.drop();await assert.rejects(npcRequest(net,'npc-kim-hoang',0,packet()));
  const saved=[...f.rows],recovery=npcRequest(net,'npc-kim-hoang',0,{viec:'ds'});net.me={ten:'other'};
  await assert.rejects(recovery);assert.deepEqual([...f.rows],saved);assert.equal(f.calls.length,1);
});
await test('foreign account rejection during an in-flight request cannot clear old intent',async()=>{
  const f=fixture(),net=f.makeNet();let reject,started;
  const sending=new Promise(resolve=>{started=resolve;});
  net.call=async()=>{started();return new Promise((_,fail)=>{reject=fail;});};
  const request=npcRequest(net,'npc-kim-hoang',0,packet());await sending;const saved=[...f.rows];net.me={ten:'other'};reject(Object.assign(Error('foreign CID'),{status:409}));
  await assert.rejects(request);assert.deepEqual([...f.rows],saved);
});
await test('native gateway request preserves its existing packet',async()=>{
  const calls=[],net={server:true,call:async(...args)=>{calls.push(args);return {ok:true};}};await npcRequest(net,'sat-thu',0,{viec:'nhan'});assert.deepEqual(calls[0],['POST','sat-thu',{o:0,viec:'nhan'}]);
});
for(const npc of ['tien-dong','vo-danh','truyen-thuyet','vo-song'])await test('gold '+npc+' recovers lost ACK before menu without another debit',async()=>{
  const f=fixture(),body={...packet('vang:'+npc),npc,viec:npc==='truyen-thuyet'?'che':npc==='vo-song'?'nang':'mua'};f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-vang',0,body));assert.equal(f.rows.size,1);await npcRequest(f.makeNet(),'npc-vang',0,{npc,viec:'ds'});assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);
});
for(const npc of ['thao-duoc','tuy-tien','duoc-su','nong-dan'])await test('goods '+npc+' drains exact pending packet before menu',async()=>{const f=fixture(),body={...packet('hang:'+npc),npc,viec:npc==='tuy-tien'?'ghep':npc==='thao-duoc'?'mua':'doi'};f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-hang',0,body));assert.equal(f.rows.size,1);await npcRequest(f.makeNet(),'npc-hang',0,{npc,viec:'ds'});assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);});
await test('crystal crafting recovers exact packet after lost ACK',async()=>{const f=fixture(),body={...packet('huyen-tinh'),viec:'cap10',n:3};f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-huyen-tinh',0,body));assert.equal(f.rows.size,1);await npcRequest(f.makeNet(),'npc-huyen-tinh',0,{viec:'ds'});assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);});
await test('event purchase recovers exact pending packet before next menu',async()=>{const f=fixture(),body={...packet('su-kien:thang11'),npc:'thang11',viec:'mua',id:'hlc',n:2};f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-su-kien',0,body));assert.equal(f.rows.size,1);await npcRequest(f.makeNet(),'npc-su-kien',0,{npc:'thang11',viec:'ds'});assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);});
for(const viec of ['mua','doi-vat','ban-co'])await test('Tin Su '+viec+' recovers exact pending operation',async()=>{const f=fixture(),body={...packet('cong-trang:tin-su'),npc:'tin-su',viec};f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-cong-trang',0,body));assert.equal(f.rows.size,1);await npcRequest(f.makeNet(),'npc-cong-trang',0,{npc:'tin-su',viec:'ds'});assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);});
await test('unknown Cong Trang NPC preserves its request contract',async()=>{const calls=[],net={me:{ten:'fixture'},server:false,call:async(...args)=>{calls.push(args);return {ok:true};}};globalThis.sessionStorage={getItem:()=>{throw Error('unexpected outbox access');}};await npcRequest(net,'npc-cong-trang',0,{npc:'unknown',viec:'bat-dau',loai:1});assert.deepEqual(calls[0],['POST','npc-cong-trang',{o:0,npc:'unknown',viec:'bat-dau',loai:1}]);});
for(const viec of ['bat-dau','tra-loi','bo-do','nhan-moc'])await test('Cot Co '+viec+' recovers exact pending step',async()=>{const f=fixture(),body={...packet('cong-trang:cot-co'),npc:'cot-co',viec,k:0};f.drop();await assert.rejects(npcRequest(f.makeNet(),'npc-cong-trang',0,body));assert.equal(f.rows.size,1);await npcRequest(f.makeNet(),'npc-cong-trang',0,{npc:'cot-co',viec:'ds'});assert.equal(f.debit(),1);assert.equal(f.rows.size,0);assert.deepEqual(f.calls[0].body,f.calls[1].body);});
await test('native Cot Co keeps packet without outbox or quote',async()=>{const calls=[],net={server:true,call:async(...args)=>{calls.push(args);return {ok:true};}};await npcRequest(net,'npc-cong-trang',0,{npc:'cot-co',viec:'tra-loi',k:0});assert.deepEqual(calls[0],['POST','npc-cong-trang',{o:0,npc:'cot-co',viec:'tra-loi',k:0}]);});
delete globalThis.sessionStorage;
console.log(`${passed} NPC durable intent checks passed`);
