import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {chayCoThu} from '../src/nguyentu.js';
import {npcVang} from '../src/api/npcvang.js';
import {dat} from '../src/luoi.js';
import V from '../src/do-vang.json';
import {issueNpcOperation} from '../src/npc-operation.js';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'gold-selection','fixture','fixture')");
const env={DB,SESSION_KEY:'isolated-gold-selection'},read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data),save=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').run(JSON.stringify(h));
const call=async body=>{const row=DB.raw.prepare('SELECT id,ver FROM characters WHERE user_id=1 AND slot=0').get(),op=await issueNpcOperation(row,'vang:'+body.npc,env.SESSION_KEY,read());return chayCoThu({env,nd:{id:1,ten:'gold-selection'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body,cid:op.cid,npcToken:op.token})})},npcVang);};
const vd=V.vodanh[0].nhanh[0].mon[0],hk=V.hkmp[0].mon[0];
function fixture(kind='vo-song',uid=1){
  const hero={name:'Gold',lvl:200,gold:3_000_000_000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}},k=kind==='vo-song'?'hk:'+vd:'hk:'+hk;
  assert.ok(dat(hero.bag,{u:uid,k,n:1,d:[['strength_v',7]],origin:'selected'}));let next=10;
  const costs=kind==='vo-song'?[[V.vat_k.lienHoa,V.chiPhi.nangCanKhon.lienHoa],[V.vat_k.nhatThach,V.chiPhi.nangCanKhon.nhatThach]]:[[V.vat_k.manhHK,V.chiPhi.nangVoDanh.manh],[V.vat_k.ktThach,V.chiPhi.nangVoDanh.ktThach]];
  for(const [key,total] of costs){let n=total;while(n){const take=Math.min(n,99);assert.ok(dat(hero.bag,{u:next++,k:key,n:take}));n-=take;}}
  DB.raw.exec('DELETE FROM characters');DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));return hero;
}
const action=(kind,u)=>kind==='vo-song'?{npc:kind,viec:'nang',buoc:'cankhon',u}:{npc:kind,viec:'nang',id:vd,u};
let passed=0,failed=0;const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(e){failed++;console.log('FAIL '+name+': '+e.message);}};
for(const kind of ['vo-song','truyen-thuyet']){
  await test(`${kind}: UID alias cannot consume a different low-UID item`,async()=>{fixture(kind);const before=read(),r=await call(action(kind,4294967297));assert.equal(r.status,409);assert.deepEqual(read(),before);});
  await test(`${kind}: real UID above32bits upgrades exactly that item`,async()=>{const before=fixture(kind,4294967297),r=await call(action(kind,4294967297));assert.equal(r.status,200,await r.clone().text());const after=read();assert.ok(after.bag.some(b=>b.k==='hk:'+(kind==='vo-song'?vd+V.khoang.offset:vd)));assert.ok(!after.bag.some(b=>b.origin==='selected'));assert.equal(after.gold,before.gold-(kind==='vo-song'?V.chiPhi.nangCanKhon.tien:0));});
  await test(`${kind}: malformed UID and stacked input never consume assets`,async()=>{for(const u of [1.5,'1',null,0,-1,Number.MAX_SAFE_INTEGER+1]){fixture(kind);const before=read();assert.equal((await call(action(kind,u))).status,400);assert.deepEqual(read(),before);}fixture(kind);const h=read();h.bag[0].n=2;save(h);const before=read();assert.equal((await call(action(kind,1))).status,409);assert.deepEqual(read(),before);});
  await test(`${kind}: CAS retry cannot substitute changed metadata under same UID`,async()=>{
    fixture(kind);const batch=DB.batch;let changed=false,replacement;
    DB.batch=async commands=>{if(!changed&&commands.some(c=>/^UPDATE characters SET data/.test(c._sql))){changed=true;replacement=read();replacement.bag[0].d=[['strength_v',99]];replacement.gold+=33;save(replacement);}return batch(commands);};
    try{const response=await call(action(kind,1));assert.ok(changed);assert.equal(response.status,409);assert.deepEqual(read(),replacement);}finally{DB.batch=batch;}
  });
  await test(`${kind}: unrelated gold update and bag reorder retry preserve valid selection`,async()=>{
    fixture(kind);const batch=DB.batch;let changed=false;
    DB.batch=async commands=>{if(!changed&&commands.some(c=>/^UPDATE characters SET data/.test(c._sql))){changed=true;const h=read();h.bag.reverse();h.gold+=77;save(h);}return batch(commands);};
    try{const response=await call(action(kind,1));assert.ok(changed);assert.equal(response.status,200,await response.clone().text());assert.equal(read().gold,3_000_000_077-(kind==='vo-song'?V.chiPhi.nangCanKhon.tien:0));}finally{DB.batch=batch;}
  });
}
await test('craft and upgrade catalog IDs cannot wrap or truncate to a valid recipe',async()=>{
  for(const [id,status] of [[hk+4294967296,409],[hk+.5,400],[String(hk),400]]){fixture('truyen-thuyet');const h=read();h.bag=[];assert.ok(dat(h.bag,{u:50,k:V.vat_k.manhHK,n:V.chiPhi.cheHKMP.manh}));assert.ok(dat(h.bag,{u:51,k:V.vat_k.ht10,n:V.chiPhi.cheHKMP.ht10}));save(h);const before=read();assert.equal((await call({npc:'truyen-thuyet',viec:'che',id})).status,status);assert.deepEqual(read(),before);}
  for(const [id,status] of [[vd+4294967296,409],[vd+.5,400],[String(vd),400]]){fixture('truyen-thuyet');const before=read();assert.equal((await call({npc:'truyen-thuyet',viec:'nang',u:1,id})).status,status);assert.deepEqual(read(),before);}
});
await test('Can Khon to Vo Song also supports exact high UID and rejects stacked input',async()=>{
  for(const n of [2,1]){fixture('vo-song',4294967297);const h=read(),selected=h.bag[0];selected.k='hk:'+(vd+V.khoang.offset);selected.n=n;h.bag=[selected];assert.ok(dat(h.bag,{u:50,k:V.vat_k.banCo,n:V.chiPhi.nangVoSong.banCo}));save(h);const before=read(),response=await call({npc:'vo-song',viec:'nang',buoc:'vosong',u:4294967297});assert.equal(response.status,n===1?200:409);if(n===2)assert.deepEqual(read(),before);else{assert.equal(read().gold,before.gold-V.chiPhi.nangVoSong.tien);assert.ok(read().bag.some(b=>b.k==='hk:'+(vd+2*V.khoang.offset)));}}
});
DB.raw.close();console.log(`${passed} gold selection checks passed; ${failed} failed`);process.exitCode=failed?1:0;
