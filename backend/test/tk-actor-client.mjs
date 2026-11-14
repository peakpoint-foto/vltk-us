import assert from 'node:assert/strict';
globalThis.addEventListener=()=>{};
const {TongKim}=await import('../../src/game/tongkim.js');
const {Net}=await import('../../src/game/net.js');
const {installTkBot}=await import('../../src/game/tkbot.js');
Net.server=false;
class TestWorld{}
installTkBot(TestWorld);
const world=epoch=>Object.assign(new TestWorld(),{
  travelFrame:Object.freeze({cid:7,epoch}),player:{hp:100,x:200,y:300},mobs:[],dongMinh:[],time:0,
  refreshStats(){},tkAnToan:()=>false,text(){},skDef:()=>({lv:{physicsdamage_v:[[1]]}}),
  skDamage:()=>({v:20,crit:0}),P:{audio:{missile(){}}},curseOn(){return null;},mobMod:()=>0,
  voiPhanThan:(actor,run)=>run(),
  hit(src,dst,damage){this.tkHit(src,dst,damage);},
});
const sent=[],original=Net.wsGui;Net.wsGui=m=>sent.push(m);
const attackStream=crypto.randomUUID();let attackSeq=0;
try{
  const w=world(2),state={...TongKim,w,mo:{loai:'thu'},DX:{},buffs:new Map(),xinVao(){},api:{msg(){},attackTicket:()=>({stream:attackStream,seq:++attackSeq})}};
  state.vao(w);const first=state.st;
  state.frames.set('Enemy',{cid:22,epoch:5,ver:1,dead:false,health:{hp:100,hpMax:100,mp:20,mpMax:20}});
  first.danhNguoi('Enemy',{v:20},'1055');assert.deepEqual(sent.pop(),{t:'tkn',ai:'Enemy',v:20,crit:0,ref:'1055',frame:{cid:7,epoch:2},target:{cid:22,epoch:5},attack:{stream:attackStream,seq:1}});
  first.danhNguoi('Enemy',{v:20},'#9000');assert.equal(sent.length,0);
  console.log('PASS actual TongKim player packets carry canonical skill and World frame, never bot source');
  const bot={tkb:9010,hp:500000,alive:true,tkPhe:1};
  w.tkTrung({src:{id:1055,lv:1,tkA:{ref:'',phe:0}}},bot);state.guiTin();
  assert.equal(sent.length,1);assert.equal(sent[0].t,'tkd');assert.deepEqual(sent[0].frame,w.travelFrame);assert.equal(sent[0].d[0][2],'1055');sent.length=0;
  console.log('PASS actual tkTrung -> tkHit -> danhBot -> guiTin preserves local projectile skill');
  w.tkTrungNguoi({src:{id:1055,lv:1}},{tkn:'Enemy',alive:true,tkPhe:1});
  assert.equal(sent.length,1);assert.equal(sent[0].ref,'1055');sent.length=0;
  console.log('PASS actual direct player skill path keeps its ID instead of silently declaring a basic hit');
  for(const ref of ['#9000','OtherPlayer']){
    w.tkTrung({src:{id:1055,lv:1,tkA:{ref,phe:0},ptA:{p:{tkRef:ref}}}},bot);
    state.guiTin();assert.equal(sent.length,0);assert.equal(state.gui.d.length,0);
  }
  console.log('PASS replayed bot and peer projectiles cannot be reattributed as local player damage');
  first.danhBot(9010,20,'',0);first.ttBot(9010,100,0);
  const next=world(3);state.w=next;state.vao(next);assert.equal(state.gui.d.length,0);assert.equal(state.gui.st.length,0);
  first.danhNguoi('Enemy',{v:20},'1055');first.danhBot(9010,20,'',0);first.ttBot(9010,999,0);
  assert.equal(sent.length,0);assert.equal(state.gui.d.length,0);assert.equal(state.gui.st.length,0);
  state.st.danhBot(9010,20,'',0);state.guiTin();assert.deepEqual(sent[0].frame,{cid:7,epoch:3});
  console.log('PASS World replacement drops old queued hits and rejects old callbacks without relabelling new epoch');
  sent.length=0;Net.server=true;const gateway=world(4);state.w=gateway;state.vao(gateway);
  gateway.tkTrung({src:{id:1055,lv:1,tkA:{ref:'',phe:0}}},bot);state.guiTin();assert.equal(sent[0].d[0][2],'');assert.equal(sent[0].frame,undefined);sent.length=0;
  gateway.tkTrungNguoi({src:{id:1055,lv:1}},{tkn:'Enemy',alive:true,tkPhe:1});assert.equal(sent[0].src,'');assert.equal(sent[0].ref,undefined);
  console.log('PASS gateway retains its separate preexisting source-field and projectile attribution protocol');
}finally{Net.wsGui=original;}
