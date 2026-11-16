import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {damBaoBang} from '../src/schema.js';
import {chayCoThu} from '../src/nguyentu.js';
import {travel} from '../src/api/travel.js';
import {issueDrinkStream} from '../src/drink-stream.js';
import {movementLanding} from '../src/movement-terrain.js';
import CATALOG from '../src/travel-catalog.json';
const DB=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url))),env={REALM_COMPAT:'1',DB};await damBaoBang(env);
DB.raw.exec("INSERT INTO users(id,ten,muoi,bam) VALUES(1,'travel','fixture','fixture')");
let cid,stream;
const read=()=>JSON.parse(DB.raw.prepare('SELECT data FROM characters WHERE user_id=1').get().data);
const write=h=>DB.raw.prepare('UPDATE characters SET data=? WHERE user_id=1').run(JSON.stringify(h));
const atProvider=z=>{const n=CATALOG.zones[z].providers[0],p=movementLanding(z,n.x,n.y);assert.ok(Math.hypot(p.x-n.x,2*(p.y-n.y))<=80);return p;};
function reset(z=53){
  DB.raw.exec('DELETE FROM characters');const position=CATALOG.zones[z].providers.length?atProvider(z):{z,x:CATALOG.zones[z].at[0],y:CATALOG.zones[z].at[1]};
  const hero={name:'Traveler',lvl:170,gold:10000,bag:[{u:1,k:'townportal:1',n:2}],viTri:position,srv:{vt:{...position,t:Date.now(),credit:0},mau:{hp:100,mp:50,t:Date.now()}}};
  DB.raw.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').run(JSON.stringify(hero));cid=DB.raw.prepare('SELECT id FROM characters').get().id;stream=issueDrinkStream(hero,cid).stream;write(hero);
}
const packet=(seq=1,extra={})=>({cid,stream,seq,from:read().viTri.z,epoch:read().srv.travelEpoch??0,...extra});
const call=async body=>{const response=await chayCoThu({env,nd:{id:1,ten:'travel'},request:new Request('https://fixture',{method:'POST',body:JSON.stringify({o:0,...body})})},travel);return {status:response.status,...await response.json()};};
reset();const first={kind:'farm',z:319,intent:packet(),x:999999,y:999999};
assert.equal((await call(first)).status,200);assert.deepEqual([read().viTri.x,read().viTri.y],CATALOG.zones[319].at);
assert.equal(read().srv.vt.c,0);
const committed=read();assert.equal((await call(first)).status,200);assert.deepEqual(read(),committed,'lost response replay cannot transfer twice');
assert.equal((await call({...first,z:321})).status,409);assert.deepEqual(read(),committed);
for(const target of [3360,337,380,580,853,99999]){reset();const before=read();assert.notEqual((await call({kind:'farm',z:target,intent:packet()})).status,200);assert.deepEqual(read(),before);}
for(const edit of [h=>h.lvl=1,h=>h.viTri.x+=1000,h=>h.srv.chet=1,h=>h.srv.mau.hp=0,h=>h.srv.mau.hp='0']){reset();const h=read();edit(h);write(h);const before=read();assert.equal((await call({kind:'farm',z:319,intent:packet()})).status,403);assert.deepEqual(read(),before);}
reset();assert.equal((await call({kind:'town',z:37,intent:packet()})).status,200);assert.equal(read().viTri.z,37);
reset();assert.equal((await call({kind:'town',z:325,intent:packet()})).status,403);
for(const phe of [0,1]){reset();assert.equal((await call({kind:'signup',phe,intent:packet()})).status,200);assert.deepEqual([read().viTri.x,read().viTri.y],CATALOG.signup.at[phe]);}
reset(319);const origin=read().viTri,phu={kind:'phu',z:37,u:1,intent:packet()};
assert.equal((await call(phu)).status,200);assert.equal(read().bag[0].n,1);assert.deepEqual(read().srv.portal,{cid,...origin});
assert.equal((await call(phu)).status,200);assert.equal(read().bag[0].n,1);
{const h=read();h.viTri=atProvider(37);h.srv.vt={...h.viTri,t:Date.now(),credit:0};h.diemCu={z:3360,x:1,y:1};write(h);}
assert.equal((await call({kind:'return',intent:packet(2)})).status,200);assert.deepEqual(read().viTri,origin);assert.equal(read().srv.portal,undefined);
reset();{const h=read();h.diemCu={z:319,x:12,y:12};write(h);}assert.equal((await call({kind:'return',intent:packet()})).status,403);
reset(176);{const h=read();h.srv.portal={cid,z:319,x:CATALOG.zones[319].at[0],y:CATALOG.zones[319].at[1]};write(h);}
{const providers=CATALOG.zones[176].providers,services=providers.map(n=>n.services);
  try{for(const n of providers)n.services=n.services.filter(s=>s!=='TownPortalFun');const before=read(),rejected=await call({kind:'return',intent:packet()});assert.equal(rejected.status,403,'a WayPoint provider cannot authorize an unadvertised TownPortal service');assert.deepEqual(rejected.nv,before,'denial returns the untouched committed character for reconciliation');assert.equal(rejected.character.cid,cid);}
  finally{providers.forEach((n,i)=>n.services=services[i]);}
  assert.equal((await call({kind:'return',intent:packet()})).status,200,'restored Lam An service permits a server-owned portal return');
}
reset(319);const rollbackBefore=read(),retry={kind:'phu',z:37,u:1,intent:packet()};
DB.raw.exec("CREATE TRIGGER fail_travel BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'travel rollback'); END;");
await assert.rejects(()=>call(retry),/travel rollback/);assert.deepEqual(read(),rollbackBefore);DB.raw.exec('DROP TRIGGER fail_travel');
assert.equal((await call(retry)).status,200);assert.equal((await call(retry)).status,200);assert.equal(read().bag[0].n,1);
reset(319);const racing={kind:'phu',z:37,u:1,intent:packet()},replies=await Promise.all([call(racing),call(racing)]);
assert.ok(replies.every(r=>r.status===200));assert.equal(read().bag[0].n,1);assert.equal(read().srv.travelEpoch,1);
reset();const sharedTrip={kind:'farm',z:319,c:1,intent:packet()};assert.equal((await call(sharedTrip)).status,200);assert.equal(read().viTri.c,1);assert.equal(read().srv.vt.c,1);
{const second=read(),issued=issueDrinkStream(second,cid);write(second);const phu2={kind:'phu',z:37,u:1,intent:{...packet(),stream:issued.stream}};
  assert.equal((await call(phu2)).status,200);assert.equal(read().srv.portal.c,1);
  const afterOtherTrip=read(),replayed=await call(sharedTrip);assert.equal(replayed.status,200);assert.equal(replayed.di.z,37,'old receipt acknowledges but does not pull the client back to an earlier destination');assert.deepEqual(read(),afterOtherTrip);
}
console.log('PASS authoritative destinations/providers/levels/alive, signup, durable replay, server portal return, rollback and competing duplicate intents');
