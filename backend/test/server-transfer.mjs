import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {tayTuy} from '../src/api/taytuy.js';
import {tongKim} from '../src/api/tongkim.js';
import {viemDe} from '../src/api/viemde.js';
import {phongHoa} from '../src/api/phonghoa.js';
import {vuotAi} from '../src/api/vuotai.js';
import {nhip} from '../src/api/nhip.js';
import VD from '../src/viem-de.json';
import PH from '../src/phong-hoa.json';
import VA from '../src/vuot-ai.json';
import TK from '../src/tong-kim.json';
import {registerActivityFixture,activityFixtureIntent} from './activity-fixture-intents.mjs';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
const env={REALM_COMPAT:'1',DB,TEST_MODE:'1',PHONG:{idFromName:n=>n,get:()=>({fetch:async()=>Response.json({online:1})})}};
await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'transfer','fixture','fixture')");
DB.raw.exec('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(1,0,0,0)');
const clock=Date.now,now=1800000000000;Date.now=()=>now;
const hero=()=>({name:'TransferHero',lvl:95,exp:0,gold:2000000,bag:[],equip:{},skills:{},attr:{},viTri:{z:319,x:10,y:20},srv:{vt:{z:319,x:10,y:20,t:now-86400000,credit:0},marker:'keep'}});
const save=h=>DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data').run(JSON.stringify(h));
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').get().data);
const call=async(handler,body)=>{if(handler===vuotAi||handler===viemDe)body=await activityFixtureIntent(DB,1,body,handler===vuotAi?'va':'vd');return chayCoThu({env,nd:{id:1,ten:'transfer'},request:new Request('https://local.test',{method:'POST',body:JSON.stringify({o:0,...body})})},handler);};
let failures=0;
async function check(name,fn){save(hero());DB.raw.exec('UPDATE tong_kim SET phe=0');try{await fn();console.log('PASS',name);}catch(error){failures++;console.error('FAIL',name,error.message);}}
const cases=[
  ['island entry',tayTuy,{viec:'vao'},h=>h,242,[7272,4224]],
  ['island exit',tayTuy,{viec:'roi2'},h=>h,53,[6464,4686]],
  ['TK entry',tongKim,{viec:'vao'},h=>h,380,TK.phe[0].hau.diem[0]],
  ['TK opposing camp entry',tongKim,{viec:'vao'},h=>{DB.raw.exec('UPDATE tong_kim SET phe=1');return h;},380,TK.phe[1].hau.diem[0]],
  ['VD entry',viemDe,{viec:'vao',test:1},h=>h,VD.bai,VD.vao],
  ['VD death exit',viemDe,{viec:'chet'},h=>({...h,viTri:{z:VD.bai,x:VD.vao[0],y:VD.vao[1]},srv:{...h.srv,chet:{id:crypto.randomUUID(),luc:now},mau:{hp:0,mp:0,t:now}},vd:{dang:{run:'fixture',phong:'vd-853-u1',bd:now-1000}}}),37,[5052,5022]],
  ['PH entry',phongHoa,{viec:'vao',test:1},h=>h,PH.bai,PH.vao],
  ['PH exit',phongHoa,{viec:'ra'},h=>h,37,[5052,5022]],
  ['VA entry',vuotAi,{viec:'vao',test:1},h=>h,VA.cap[1].bai,VA.vao],
  ['VA death exit',vuotAi,{viec:'chet'},h=>({...h,viTri:{z:VA.cap[1].bai,x:VA.vao[0],y:VA.vao[1]},srv:{...h.srv,chet:{id:crypto.randomUUID(),luc:now},mau:{hp:0,mp:0,t:now}},va:{dang:{cap:2,bai:VA.cap[1].bai,dot:1,ket:0,bd:now-1000}}}),VA.ve.z,VA.ve.at],
];
try{
  for(const [name,handler,body,prepare,z,at] of cases)await check(name+' persists one trusted destination for display and movement',async()=>{
    save(prepare(hero()));if(handler===viemDe||handler===vuotAi)await registerActivityFixture(DB,1);const res=await call(handler,body);assert.equal(res.status,200,await res.clone().text());
    const h=read();assert.deepEqual(h.viTri,{z,x:at[0],y:at[1]});
    assert.deepEqual({z:h.srv.vt.z,x:h.srv.vt.x,y:h.srv.vt.y},h.viTri);
    assert.equal(h.srv.vt.t,now);assert.equal(h.srv.marker,'keep');
    const reply=await res.json(),destination=reply.di??reply.vao;assert.ok(destination);assert.equal(destination.z??destination.zone,z);assert.deepEqual(destination.at,at);
  });
  await check('first pulse after server transfer cannot choose an arbitrary landing point',async()=>{
    assert.equal((await call(tongKim,{viec:'vao'})).status,200);
    assert.equal((await call(nhip,{s:{z:380,x:100000,y:100000}})).status,200);
    assert.deepEqual(read().viTri,{z:380,x:TK.phe[0].hau.diem[0][0],y:TK.phe[0].hau.diem[0][1]});
  });
  await check('same-zone server transfer accepts its landing point instead of pulling back to the previous clock',async()=>{
    const h=hero();h.viTri.z=380;h.srv.vt={z:380,x:10,y:20,t:now,credit:0};save(h);
    assert.equal((await call(tongKim,{viec:'vao'})).status,200);
    const [x,y]=TK.phe[0].hau.diem[0];
    assert.equal((await call(nhip,{s:{z:380,x,y}})).status,200);
    assert.deepEqual(read().viTri,{z:380,x,y});
  });
  await check('denied entry preserves both persisted position clocks',async()=>{
    const h=hero();h.lvl=1;save(h);
    await registerActivityFixture(DB,1);
    const before=DB.raw.prepare('SELECT data,ver FROM characters').get();
    assert.equal((await call(viemDe,{viec:'vao'})).status,409);
    assert.deepEqual(DB.raw.prepare('SELECT data,ver FROM characters').get(),before);
  });
}finally{Date.now=clock;DB.raw.close();}
process.exitCode=failures?1:0;
