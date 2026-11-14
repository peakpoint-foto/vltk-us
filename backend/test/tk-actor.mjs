import assert from 'node:assert/strict';
import {TONGKIM} from '../src/phong/tongkim.js';
import {tkPacketAllowed,tkSkillRef} from '../src/tongkim-actor.js';
function fixture(){
  const messages=[],ph={ket:0,diem:[0,0],tin:[],tv:new Map(),nguoi:new Map(),phe:new Map(),vt:new Map(),bi:[],mau:new Map(),mauMax:new Map()};
  ph.nguoi.set('A',{phe:0,hp:900,hpMax:900,ha:0,chet:0});ph.nguoi.set('B',{phe:1,hp:900,hpMax:900,ha:0,chet:0});
  const a={ten:'A',uid:1,o:0,characterId:11,zone:380,roomZone:380,phongTK:ph,chiso:{dmg:[100,200]},skills:{1055:1},tkActor:{uid:1,o:0,cid:11,ver:1,epoch:2,z:380,x:200,y:300,dead:false}};
  const b={ten:'B',uid:2,o:0,characterId:12,zone:380,roomZone:380,phongTK:ph,ws:{send:raw=>messages.push(JSON.parse(raw))}};
  const room={...TONGKIM,env:{},socks:new Set([a,b]),phatTK(){},luuDiemTK(){}};
  const packet={ai:'B',v:1,ref:'',frame:{cid:11,epoch:2}};
  return {room,ph,a,b,messages,packet};
}
let passed=0;
function test(name,run){run();passed++;console.log('PASS '+name);}
test('D1 dead actor cannot attack even after RAM has marked it alive',()=>{
  const f=fixture();f.a.tkActor.dead=true;assert.equal(tkPacketAllowed(f.a,f.packet),false);
  assert.equal(f.ph.nguoi.get('B').hp,900);assert.deepEqual(f.messages,[]);
});
for(const [name,change] of [
  ['missing snapshot',f=>{delete f.a.tkActor;}],['missing frame',f=>{delete f.packet.frame;}],
  ['old World epoch',f=>{f.packet.frame.epoch=1;}],['wrong CID',f=>{f.packet.frame.cid=99;}],
  ['different snapshot owner',f=>{f.a.tkActor.uid=9;}],['different snapshot slot',f=>{f.a.tkActor.o=1;}],
])test(name+' cannot mutate HP status or score',()=>{
  const f=fixture();change(f);f.packet.st={cg:999};assert.equal(tkPacketAllowed(f.a,f.packet),false);
  assert.equal(f.ph.nguoi.get('B').hp,900);assert.deepEqual(f.messages,[]);assert.deepEqual(f.ph.diem,[0,0]);
});
test('client src skill cannot silently become a basic attack',()=>{
  const f=fixture();delete f.packet.ref;f.packet.src='2222';assert.equal(tkSkillRef(f.packet),null);
  assert.equal(f.ph.nguoi.get('B').hp,900);assert.deepEqual(f.messages,[]);
});
test('canonical declared ref parses while malformed refs cannot alias a learned ID',()=>{
  for(const ref of [1055,'1055.5','01055','4294968351','1055junk']){
    const f=fixture();assert.equal(tkSkillRef({...f.packet,ref}),null);
  }
  const f=fixture();assert.equal(tkSkillRef({...f.packet,ref:'1055'}),'1055');assert.equal(tkPacketAllowed(f.a,f.packet),true);
});
test('D1 dead actor cannot stun bots through an empty damage packet',()=>{
  const f=fixture();f.ph.botHP=new Map([[9000,500000]]);f.ph.botChoang=new Map();f.ph.botCham=new Map();f.a.tkActor.dead=true;
  f.room.satThuongBinhTK(f.a,{frame:f.packet.frame,d:[],st:[[9000,99,99]]});
  assert.equal(f.ph.botChoang.size,0);assert.equal(f.ph.botCham.size,0);assert.equal(f.ph.botHP.get(9000),500000);
});
test('client cannot overwrite another player or bot position',()=>{
  const f=fixture();f.ph.vt.set('B',{x:400,y:500});const before=[...f.ph.vt];
  f.room.viTriTK(f.a,{q:[['B',1,1],[9000,2,2]],frame:f.packet.frame});assert.deepEqual([...f.ph.vt],before);assert.deepEqual(f.messages,[]);
});
test('server snapshot never delegates bot AI to the first player',()=>{
  const f=fixture();f.ph.chu='A';f.ph.bot=[];f.ph.botVT=new Map();f.ph.botHP=new Map();
  assert.equal(f.room.goiPTK(f.ph,'A').chu,'');
});
const {projectTkActor}=await import('../src/tongkim-actor.js');
test('actor projection uses canonical D1 position and rejects older reads',()=>{
  const f=fixture(),hero={name:'A',viTri:{z:380,x:1000,y:2000},srv:{travelEpoch:3,vt:{z:380,x:1000,y:2000,t:Date.now(),credit:0},mau:{hp:0},chet:{id:crypto.randomUUID()}}};
  assert.equal(projectTkActor(f.a,{id:11,ver:2},hero),true);assert.equal(f.a.tkActor.dead,true);assert.deepEqual(f.ph.vt.get('A'),{x:1000,y:2000});
  const saved=structuredClone(f.a.tkActor),position=structuredClone(f.ph.vt.get('A'));
  assert.equal(projectTkActor(f.a,{id:11,ver:1},{...hero,viTri:{z:380,x:9,y:9}}),false);
  assert.deepEqual(f.a.tkActor,saved);assert.deepEqual(f.ph.vt.get('A'),position);
});
test('bot targeting respects known D1 death while RAM still says alive, then resumes for a live actor',()=>{
  const f=fixture();f.room.taoBotTK(f.ph);f.room.taoBinhTK(f.ph);f.ph.bi=[];f.ph.mau.clear();
  const bot=f.ph.bot.find(row=>row[2]===1);for(const row of f.ph.bot)if(row!==bot)f.ph.botHP.set(row[0],0);
  f.ph.botVT.set(bot[0],{x:200,y:300});f.ph.vt.set('A',{x:200,y:300});f.a.tkActor.dead=true;
  f.room.tickBotTK(f.ph);assert.equal(f.ph.nguoi.get('A').hp,900);
  f.a.tkActor.dead=false;f.ph.botVT.set(bot[0],{x:200,y:300});f.room.tickBotTK(f.ph);assert.ok(f.ph.nguoi.get('A').hp<900);
});
console.log(`All ${passed} TK actor groups passed`);
