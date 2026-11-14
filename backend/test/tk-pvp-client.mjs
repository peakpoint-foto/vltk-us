import assert from 'node:assert/strict';
import {nextTkAttack,tkTargetFrames} from '../../src/game/tk-attack.js';
import {applyWorldHealth} from '../../src/game/canonical-health.js';
globalThis.addEventListener=()=>{};
const {TongKim}=await import('../../src/game/tongkim.js');
const {Net}=await import('../../src/game/net.js');
const {installTkBot}=await import('../../src/game/tkbot.js');
Net.server=false;
let passed=0;
function test(name,run){run();passed++;console.log('PASS '+name);}
test('repeated Worker room-open notifications do not echo joins and exhaust the socket quota',()=>{
  let joins=0;const state={...TongKim,w:{zone:{id:380}},st:{},p:{bai:380},duocVao:()=>true,napDuLieu(){},xinVao(){joins++;}};
  for(let i=0;i<30;i++)state.moPhong({mo:1,bai:380,loai:'tran'});
  assert.equal(joins,0);assert.deepEqual(state.p,{bai:380});
  Net.server=true;state.moPhong({mo:1,bai:380,loai:'tran'});assert.equal(joins,1);assert.equal(state.p,null);Net.server=false;
});
const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)},stream=crypto.randomUUID(),frame={cid:7,epoch:2};
test('attack highwater persists before send and a recreated producer continues the same stream',()=>{
  assert.deepEqual(nextTkAttack(storage,frame,stream),{stream,seq:1});assert.equal([...values.values()][0],'1');
  assert.deepEqual(nextTkAttack(storage,{...frame},stream),{stream,seq:2});
  assert.equal(nextTkAttack(storage,{...frame,epoch:3},stream).seq,1);
});
test('corrupt or unwritable local sequence fails closed instead of resetting a spent stream',()=>{
  const key=[...values.keys()][0];values.set(key,'bad');assert.throws(()=>nextTkAttack(storage,frame,stream));
  assert.throws(()=>nextTkAttack({getItem:()=>null,setItem(){throw Error('disk full');}},frame,stream),/disk full/);
  assert.throws(()=>nextTkAttack(storage,frame,'unregistered'));
});
const health={hp:80,hpMax:100,mp:20,mpMax:30,stamp:crypto.randomUUID()};
test('target view keeps newest canonical frame and fails closed on ambiguous character names',()=>{
  const rows=[{name:'Enemy',cid:9,epoch:1,ver:3,health,dead:false},{name:'Enemy',cid:9,epoch:0,ver:2,health,dead:false}];
  assert.equal(tkTargetFrames(rows).get('Enemy').epoch,1);
  assert.equal(tkTargetFrames([...rows,{...rows[0],cid:10}]).has('Enemy'),false);
});
class TestWorld{}
installTkBot(TestWorld);
test('canonical hit applies health once with no repeated guard damage or local death penalty',()=>{
  const w=Object.assign(new TestWorld(),{travelFrame:frame,player:{hp:100,hpMax:100,mp:20,mpMax:30},tk:{phe:0},time:1,tkAnToan:()=>false,text(){},guard(){throw Error('double absorption');},hit(){throw Error('double health damage');}});
  let applied=0;
  const state={...TongKim,w,laTo:()=>true,api:{applyState:packet=>{applied++;return applyWorldHealth(w,packet.health);}}};
  const packet={canonical:1,character:{...frame,ver:4},health,v:20};
  assert.equal(state.trungMinh(packet),true);assert.equal(w.player.hp,80);assert.equal(w.tkHealthStamp,health.stamp);
  assert.equal(state.trungMinh(packet),true);assert.equal(w.player.hp,80);assert.equal(applied,2);
  assert.equal(state.trungMinh({...packet,character:{...packet.character,epoch:1}}),false);assert.equal(applied,2);
  assert.equal(state.trungMinh({...packet,canonical:undefined}),false);assert.equal(applied,2);
});
test('canonical death restores corpse animation without re-emitting prediction penalty and new-life ACK is fenced',()=>{
  const w=Object.assign(new TestWorld(),{travelFrame:frame,player:{hp:80,hpMax:100,mp:20,mpMax:30},tk:{phe:0},time:1,tkAnToan:()=>false,text(){},guard(){throw Error('guard');},hit(){throw Error('penalty');}});
  const state={...TongKim,w,laTo:()=>true,api:{applyState:packet=>applyWorldHealth(w,packet.health)}};
  assert.equal(state.trungMinh({canonical:1,character:{...frame,ver:5},health:{...health,hp:0},v:80}),true);assert.equal(w.player.hp,0);assert.equal(w.player.act,'die');
  assert.equal(state.trungMinh({canonical:1,character:{...frame,epoch:3,ver:6},health:{...health,hp:100},v:0}),false);assert.equal(w.player.hp,0);
});
console.log(`All ${passed} TK PvP client groups passed`);
