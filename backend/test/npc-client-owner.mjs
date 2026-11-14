import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8');
function extract(name){
  const start=source.indexOf('function '+name+'('),end=source.indexOf('\nfunction ',start+1);
  assert.ok(start>=0&&end>start,name);return source.slice(start,end);
}
const functions=['kimHoangMo','kimHoangLam','kimHoangVe','satThu','xuLySatThu','tayLuyenMo','tayLuyenVe','npcVangMo','npcVangLam','npcVangVe','npcHangGoi','npcHangLam','huyenTinhMo','suKienMo','suKienLam','suKienVe','tinSuMo','tinSuLam','tinSuVe','congTrangGoi','cotCoMo','cotCoHoi','cotCoBatDau','cotCoVe'].concat(source.includes('function cotCoLam(')?['cotCoLam']:[]).map(extract).join('\n');
let passed=0;
async function test(name,action){await action();passed++;console.log('PASS '+name);}
function fixture(){
  const calls=[],applied=[],messages=[];let resolve,reject,options,items;
  const context=vm.createContext({hero:{name:'A',slot:0},world:{id:1},GW:null,
    Net:{server:false,npcKimHoang:(slot,body)=>{calls.push({slot,body});return new Promise((a,b)=>{resolve=a;reject=b;});},satThu:(slot,body)=>{calls.push({slot,body});return new Promise((a,b)=>{resolve=a;reject=b;});}},
    applyServer:reply=>applied.push(reply),P:{hud:{msg:text=>messages.push(text)}},
    ItemDB:{item:()=>null},NPCD:{choose:(...args)=>{options=args.at(-1);},talk:()=>{}},richText:text=>text,
    npcVangDs:(_heading,rows)=>{items=rows;},diPld:()=>{},
  });
  vm.runInContext(functions,context);
  context.Net.npcTayLuyen=context.Net.npcKimHoang;
  context.Net.npcVang=context.Net.npcKimHoang;
  context.Net.npcHang=context.Net.npcKimHoang;
  context.Net.npcHuyenTinh=context.Net.npcKimHoang;
  context.Net.npcSuKien=context.Net.npcKimHoang;
  context.Net.npcCongTrang=context.Net.npcKimHoang;
  return {context,calls,applied,messages,resolve:value=>resolve(value),reject:error=>reject(error),options:()=>options,items:()=>items};
}
for(const method of ['kimHoangLam','satThu'])for(const change of ['hero','world','slot'])await test(method+' ignores response after '+change+' changes',async()=>{
  const f=fixture();
  if(method==='kimHoangLam')f.context.kimHoangLam({viec:'nang',u:1},{},{cid:12,token:'quote-A'});
  else f.context.satThu({viec:'nhan'},{cid:12,token:'quote-A'});
  assert.equal(f.calls[0].body.npcToken,'quote-A');
  if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};
  f.resolve({nv:{name:'A',bag:[]}});await new Promise(setImmediate);
  assert.equal(f.applied.length,0);assert.equal(f.messages.length,0);assert.equal(f.calls.length,1);
});
await test('old upgrade menu cannot dispatch for replacement character',()=>{
  const f=fixture(),menu={npcOp:{cid:12,token:'menu-A'},trangSuc:[{u:1,loai:'chihoan',bac:'vd',cap:0,ten:'Ring'}],buoc:[[1,0]],nl:{vd:['ms:9106','ms:9108']},dem:{}};
  f.context.kimHoangVe({t:'nang'},menu);const callback=f.items()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,0);
});
await test('old task menu cannot dispatch for replacement character',()=>{
  const f=fixture();f.context.xuLySatThu({npcOp:{cid:12,token:'menu-A'},say:{text:'task',opts:[['Claim','nhan']]}});const callback=f.options()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,0);
});
await test('live menu callback preserves its issued operation identity',()=>{
  const f=fixture();f.context.xuLySatThu({npcOp:{cid:12,token:'menu-A'},say:{text:'task',opts:[['Claim','nhan']]}});f.options()[0][1]();assert.equal(f.calls[0].body.cid,12);assert.equal(f.calls[0].body.npcToken,'menu-A');
});
const refineMenu={npcOp:{cid:12,token:'refine-A'},do:[{u:1,k:'meleeweapon:1',cap:1,he:0,d:[['hp',7],['mp',9]]}],da:[],dem:{},thuyTinh:{},phucDuyen:{},phi:5,xu:100,tong:0,kv:0,kvMax:100};
function refineCallback(f){f.context.tayLuyenVe({u:1,khoa:[1]},refineMenu);return f.items().find(([label])=>label.includes('TIẾN HÀNH'))[1];}
await test('refine menu preserves issued identity and selected lock array',()=>{
  const f=fixture();refineCallback(f)();assert.equal(f.calls[0].body.npcToken,'refine-A');assert.equal(f.calls[0].body.cid,12);assert.deepEqual(Array.from(f.calls[0].body.khoa),[1]);
});
await test('refine callback for an old character cannot dispatch',()=>{
  const f=fixture(),callback=refineCallback(f);f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,0);
});
for(const change of ['hero','world','slot'])await test('refine ignores late response after '+change+' changes',async()=>{
  const f=fixture();refineCallback(f)();if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,1);
});
const goldMenu={npcOp:{cid:12,token:'gold-A'},ten:'Gold',gold:100000000,dem:{lienHoa:3,nhatThach:1,banCo:1},chiPhi:{nangCanKhon:{lienHoa:3,nhatThach:1,tien:100000000},nangVoSong:{banCo:1,tien:200000000}},vodanh:[{u:4294967297,ten:'Selected'}],cankhon:[]};
await test('gold callback preserves menu identity and full UID',()=>{const f=fixture();f.context.npcVangVe('vo-song',{},goldMenu);f.options()[0][1]();assert.equal(f.calls[0].body.npcToken,'gold-A');assert.equal(f.calls[0].body.u,4294967297);});
await test('old gold menu callback cannot send for a replacement character',()=>{const f=fixture();f.context.npcVangVe('vo-song',{},goldMenu);const callback=f.options()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,0);});
for(const change of ['hero','world','slot'])await test('gold late reply ignores changed '+change,async()=>{const f=fixture();f.context.npcVangLam('vo-song',{viec:'nang',u:1},{},goldMenu.npcOp);if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,1);});
const goodsMenu={npcOp:{cid:12,token:'goods-A'},ten:'Goods',gold:1000000,ban:[{k:'ms:9001',ten:'Herb',gia:100000}]};
await test('goods menu callback carries captured quote',async()=>{const f=fixture();f.context.npcHangGoi('thao-duoc');f.resolve(goodsMenu);await new Promise(setImmediate);f.options()[0][1]();assert.equal(f.calls[1].body.npcToken,'goods-A');assert.equal(f.calls[1].body.cid,12);});
await test('old goods menu cannot dispatch for new hero',async()=>{const f=fixture();f.context.npcHangGoi('thao-duoc');f.resolve(goodsMenu);await new Promise(setImmediate);const callback=f.options()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,1);});
for(const change of ['hero','world','slot'])await test('goods late mutation reply ignores changed '+change,async()=>{const f=fixture();f.context.npcHangLam('npcHangAct|thao-duoc|mua|ms:9001|1',goodsMenu.npcOp);if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,1);});
const crystalMenu={npcOp:{cid:12,token:'crystal-A'},dem:[0,0,0,0,0,0,0,0,20,0],toiDa:500};
async function crystalCallback(f){f.context.huyenTinhMo();f.resolve(crystalMenu);await new Promise(setImmediate);return f.options()[0][1];}
await test('crystal callback captures issued quote',async()=>{const f=fixture();(await crystalCallback(f))();assert.equal(f.calls[1].body.npcToken,'crystal-A');assert.equal(f.calls[1].body.cid,12);});
await test('old crystal menu cannot dispatch after character replacement',async()=>{const f=fixture(),callback=await crystalCallback(f);f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,1);});
for(const change of ['hero','world','slot'])await test('crystal ignores late response after '+change+' changes',async()=>{const f=fixture();(await crystalCallback(f))();if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,2);});
const eventMenu={mo:true,npcOp:{cid:12,token:'event-A'},ten:'Event',gold:3000000,xu:1000,dem:{},mua:{hlc:{k:'ms:9201',ten:'Herb',gia:30000,tien:'gold'},hc:{k:'ms:9202',ten:'Bone',gia:1,tien:'xu'}},thao:['ms:9203','ms:9204','ms:9205'],nau:{utlt:{ten:'Wine',goc:'ms:9201'},uhct:{ten:'Wine',goc:'ms:9202'}}};
await test('event quantity dialog preserves issued quote',async()=>{const f=fixture();f.context.GW={chonSo:()=>Promise.resolve(2)};f.context.suKienVe('thang11',eventMenu);f.options()[0][1]();await new Promise(setImmediate);assert.equal(f.calls[0].body.npcToken,'event-A');assert.equal(f.calls[0].body.n,2);});
await test('old event menu cannot open quantity dialog for replacement hero',()=>{const f=fixture();let opened=0;f.context.GW={chonSo:()=>{opened++;return Promise.resolve(2);}};f.context.suKienVe('thang11',eventMenu);const callback=f.options()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(opened,0);assert.equal(f.calls.length,0);});
await test('event quantity response after world change cannot dispatch',async()=>{const f=fixture();let choose;f.context.GW={chonSo:()=>new Promise(resolve=>{choose=resolve;})};f.context.suKienVe('thang11',eventMenu);f.options()[0][1]();f.context.world={id:2};choose(2);await new Promise(setImmediate);assert.equal(f.calls.length,0);});
for(const change of ['hero','world','slot'])await test('event ignores late mutation reply after '+change+' change',async()=>{const f=fixture();f.context.suKienLam('thang11',{viec:'mua',id:'hlc',n:1},null,eventMenu.npcOp);if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,1);});
const tinsMenu={npcOp:{cid:12,token:'tin-A'},tinSu:20000,hang:[{id:'nhatthach',ten:'Stone',gia:6000,k:'ms:9104'}],dem:{},nhan:{},moi:400};
await test('Tin Su callback preserves issued quote',()=>{const f=fixture();f.context.tinSuVe({t:'mua',id:'nhatthach'},tinsMenu);f.options()[0][1]();assert.equal(f.calls[0].body.npcToken,'tin-A');assert.equal(f.calls[0].body.cid,12);});
await test('old Tin Su menu cannot dispatch for new character',()=>{const f=fixture();f.context.tinSuVe({t:'mua',id:'nhatthach'},tinsMenu);const callback=f.options()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,0);});
for(const change of ['hero','world','slot'])await test('Tin Su late reply ignores changed '+change,async()=>{const f=fixture();f.context.tinSuLam({viec:'mua',id:'nhatthach',n:1},{},tinsMenu.npcOp);if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,1);});
const cotMenu={npcOp:{cid:12,token:'cot-A'},tich:1,diem:100};
const cotQuestion={...cotMenu,hoi:{cau:'Question',sau:'',dsp:['A','B','C','D'],n:1,tong:5,loai:1}};
await test('Cot Co menu callback carries its own quote',()=>{const f=fixture();f.context.cotCoVe(cotMenu);f.options()[0][1]();assert.equal(f.calls[0].body.npcToken,'cot-A');assert.equal(f.calls[0].body.cid,12);});
await test('Cot Co question callback carries the displayed step quote',()=>{const f=fixture();f.context.cotCoHoi(cotQuestion);f.options()[0][1]();assert.equal(f.calls[0].body.npcToken,'cot-A');assert.equal(f.calls[0].body.k,0);});
for(const view of ['menu','question'])await test('old Cot Co '+view+' cannot send for another hero',()=>{const f=fixture();if(view==='menu')f.context.cotCoVe(cotMenu);else f.context.cotCoHoi(cotQuestion);const callback=f.options()[0][1];f.context.hero={name:'B',slot:1};callback();assert.equal(f.calls.length,0);});
for(const change of ['hero','world','slot'])await test('Cot Co ignores late mutation after '+change+' changes',async()=>{const f=fixture();f.context.cotCoVe(cotMenu);f.options()[2][1]();if(change==='slot')f.context.hero.slot=1;else f.context[change]={name:'B',slot:1};f.resolve({nv:{name:'A'}});await new Promise(setImmediate);assert.equal(f.applied.length,0);assert.equal(f.calls.length,1);});
await test('Cot Co menu resumes a saved question with its fresh quote',async()=>{const f=fixture();f.context.cotCoMo();f.resolve(cotQuestion);await new Promise(setImmediate);f.options()[1][1]();assert.equal(f.calls[1].body.viec,'tra-loi');assert.equal(f.calls[1].body.k,1);assert.equal(f.calls[1].body.npcToken,'cot-A');});
console.log(`${passed} NPC client ownership checks passed`);
