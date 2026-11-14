// Full production Worker, HTTP auth and local workerd/D1. No production services.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname,basename} from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {dat,kichO} from '../src/luoi.js';
import {ymdVN} from '../src/gio.js';
import V from '../src/do-vang.json';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_npc_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../../',import.meta.url));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const temp=await mkdtemp(join(tmpdir(),'vltk-npc-replay-'));
let eventMonth='11',cotClock;
const start=()=>new Miniflare(convertV4MiniflareOptions({resourcePersistencePath:temp,workers:[{name:'npc-assets-audit',modules:true,script:(cotClock?`Date.now=()=>${cotClock};\n`:'')+bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'isolated-npc-only'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-npc-fixture-secret',SKN_THANG_TEST:eventMonth},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]}));
let mf=start();
let passed=0;
const base=()=>({name:'NPCRuntime',lvl:200,exp:0,gold:3_000_000_000,xu:100000,vinhDu:100000,tinSu:100000,bag:[],equip:{},skills:{},attr:{},viTri:{z:78,x:100,y:100}});
let uid=1_000_000;
const add=(h,k,n=1,extra={})=>assert.ok(dat(h.bag,{u:uid++,k,n,...extra}));
const fill=(h,empty=0)=>{assert.deepEqual(kichO('ms:9106'),[1,1]);while(h.bag.length<60-empty)add(h,'ms:9106',1,{m:1});};
const count=(h,k)=>h.bag.filter(b=>b.k===k).reduce((n,b)=>n+b.n,0);
const valid=h=>{
  const cells=new Set(),uids=new Set();
  for(const b of h.bag){assert.ok(Number.isSafeInteger(b.n)&&b.n>0&&b.n<=99);assert.ok(!uids.has(b.u));uids.add(b.u);const[w,height]=kichO(b.k);assert.ok(Number.isInteger(b.x)&&Number.isInteger(b.y)&&b.x>=0&&b.y>=0&&b.x+w<=6&&b.y+height<=10);for(let y=b.y;y<b.y+height;y++)for(let x=b.x;x<b.x+w;x++){const c=y*6+x;assert.ok(!cells.has(c));cells.add(c);}}
};
const passedCase=name=>{passed++;console.log('PASS '+name);};
try{
  let db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{
    for(const path of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,path),'utf8'));
    for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();
  }finally{schema.close();}
  let cookie='';
  const call=async(path,body,method='POST')=>{
    if(cookie&&!body.npcToken&&(['/api/npc-kim-hoang','/api/sat-thu','/api/npc-tay-luyen','/api/npc-vang','/api/npc-huyen-tinh','/api/npc-su-kien'].includes(path)||path==='/api/npc-cong-trang'&&['tin-su','cot-co'].includes(body.npc))){
      const menu=await call(path,{viec:path==='/api/sat-thu'?'mo':'ds',...(['/api/npc-vang','/api/npc-su-kien','/api/npc-cong-trang'].includes(path)?{npc:body.npc}:{}),npcToken:'read-only'});
      assert.equal(menu.status,200,JSON.stringify(menu));
      body={...body,cid:menu.j.npcOp.cid,npcToken:menu.j.npcOp.token};
    }
    const r=await mf.dispatchFetch('https://npc-assets-audit.test'+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({o:0,...body})});return {status:r.status,cookie:r.headers.get('set-cookie'),j:await r.json()};
  };
  const actions=[
    ['/api/npc-su-kien',{npc:'thang11',viec:'mua',id:'hlc',n:1}],
    ['/api/npc-cong-trang',{npc:'tin-su',viec:'mua',id:'nhatthach',n:1}],
    ['/api/npc-huyen-tinh',{viec:'antoan'}],
    ['/api/npc-vang',{npc:'vo-danh',viec:'mua',id:'kt'}],
    ['/api/thuong-cap',{viec:'nhan',cap:50}],
    ['/api/npc-kim-hoang',{viec:'phantach',u:7000000,kieu:'manh'}],
    ['/api/sat-thu',{viec:'nhan'}],
    ['/api/npc-tay-luyen',{viec:'tay',u:7000001,ht:10}],
  ];
  for(const[path,body]of actions)assert.equal((await call(path,body)).status,401,path);
  passedCase('all eight asset routes require authenticated session');
  const registration=await call('/api/dang-ky',{ten:'npcfixture',mk:'local-npc-fixture-123'});assert.equal(registration.status,200);cookie=registration.cookie.split(';')[0];
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(base())).run();
  const write=h=>db.prepare('UPDATE characters SET data=? WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
  const read=async()=>JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id=1 AND slot=0').first()).data);
  for(const[path,body]of actions){
    const hero=base();add(hero,'ms:9110',2);await write(hero);
    if(path==='/api/npc-kim-hoang'){assert.ok(dat(hero.bag,{u:7000000,k:'hk:5443',n:1}));await write(hero);}
    if(path==='/api/sat-thu'){hero.satThu={nv:1,cap:20,luc:777,xong:1,lucXong:778};await write(hero);}
    if(path==='/api/npc-tay-luyen'){assert.ok(dat(hero.bag,{u:7000001,k:'meleeweapon:1',n:1,d:[['lifemax_v',7],['manamax_v',9]]}));add(hero,'ms:9119',4);await write(hero);}
    await db.prepare("CREATE TRIGGER fail_npc BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'fixture NPC save aborted'); END").run();
    try{assert.equal((await call(path,body)).status,500,path);assert.deepEqual(await read(),hero);}finally{await db.prepare('DROP TRIGGER fail_npc').run();}
    passedCase(path+' failed D1 write preserves currency, materials and reward flags');
  }
  await write(base());
  const eventMenu=await call('/api/npc-su-kien',{npc:'thang11',viec:'ds',npcToken:'read-only'}),eventIntent={npc:'thang11',viec:'mua',id:'hc',n:75,cid:eventMenu.j.npcOp.cid,npcToken:eventMenu.j.npcOp.token};
  const purchases=await Promise.all([call('/api/npc-su-kien',eventIntent),call('/api/npc-su-kien',eventIntent)]);assert.ok(purchases.every(r=>r.status===200),JSON.stringify(purchases));let hero=await read();assert.equal(hero.xu,100000-75);assert.equal(count(hero,'ms:9202'),75);assert.equal((await call('/api/npc-su-kien',{npc:'thang11',viec:'mua',id:'hc',n:75})).status,200);hero=await read();assert.equal(hero.xu,100000-150);assert.equal(count(hero,'ms:9202'),150);valid(hero);
  passedCase('concurrent HTTP event replay debits once and a fresh quote permits another purchase');
  hero=base();fill(hero,1);await write(hero);
  assert.equal((await call('/api/thuong-cap',{viec:'nhan',cap:80})).status,409);assert.deepEqual(await read(),hero);
  passedCase('multi-item level reward cannot consume claim flag when only one cell remains');
  await write(base());const rewards=await Promise.all([call('/api/thuong-cap',{viec:'nhan',cap:80}),call('/api/thuong-cap',{viec:'nhan',cap:80})]);assert.deepEqual(rewards.map(r=>r.status).sort(),[200,409]);hero=await read();assert.equal(hero.srv.tc,8);assert.equal(count(hero,'ms:5118'),40);assert.equal(count(hero,'ms:5119'),20);assert.equal(count(hero,'ms:5120'),10);valid(hero);
  passedCase('concurrent HTTP level claim grants all outputs and marker once');
  hero=base();add(hero,'ms:9118',20);await write(hero);
  const craft=await call('/api/npc-huyen-tinh',{viec:'cap10',n:10});assert.equal(craft.status,200,JSON.stringify(craft));const result=craft.j.dong[0];assert.equal(result.ok+result.xit,10);hero=await read();assert.equal(count(hero,'ms:9118'),20-result.ok*2-result.xit);assert.equal(count(hero,'ms:9119'),result.ok);valid(hero);
  passedCase('native level10 recipe conserves inputs across actual server success/failure rolls');
  hero=base();add(hero,'ms:9104',21);add(hero,'ms:9103',11);fill(hero);await write(hero);assert.equal((await call('/api/npc-cong-trang',{npc:'tin-su',viec:'ban-co'})).status,409);assert.deepEqual(await read(),hero);
  passedCase('full-grid Ban Co craft retains both ingredient stacks');
  hero=base();const bo=V.shopDong.bo[0];await write(hero);const bought=await call('/api/npc-vang',{npc:'tien-dong',viec:'mua',bo:0,id:bo.mon[0]});assert.equal(bought.status,200,JSON.stringify(bought));hero=await read();assert.equal(hero.xu,100000-bo.gia);assert.equal(count(hero,'hk:'+bo.mon[0]),1);assert.ok(hero.bag[0].d.length>0);valid(hero);
  passedCase('gold equipment shop commits exact coin debit and complete rolled attributes');
  hero=base();hero.cotCo={ngay:ymdVN(),diem:100,tich:1,chao:1,ha:0,n50:0,n100:0};await write(hero);const flags=await Promise.all([call('/api/npc-cong-trang',{npc:'cot-co',viec:'nhan-moc',moc:50}),call('/api/npc-cong-trang',{npc:'cot-co',viec:'nhan-moc',moc:50})]);assert.deepEqual(flags.map(r=>r.status).sort(),[200,409]);hero=await read();assert.equal(hero.xu,100002);assert.equal(hero.exp,300000);assert.equal(hero.cotCo.n50,1);
  passedCase('Cot Co milestone still commits EXP, coins and claim flag exactly once');
  hero=base();add(hero,'hk:5443',1,{d:[['hpMax',7]]});const goldUID=hero.bag[0].u;add(hero,V.trangSuc.phanTach.manh,98);await write(hero);
  const shards=await call('/api/npc-kim-hoang',{viec:'phantach',u:goldUID,kieu:'manh'});assert.equal(shards.status,200,JSON.stringify(shards));hero=await read();assert.equal(count(hero,V.trangSuc.phanTach.manh),108);assert.equal(count(hero,'hk:5443'),0);valid(hero);passedCase('HTTP dismantle splits108 fragments into valid stacks and consumes exact input');
  hero=base();add(hero,'hk:5443');const concurrentUID=hero.bag[0].u;await write(hero);const dismantles=await Promise.all([call('/api/npc-kim-hoang',{viec:'phantach',u:concurrentUID,kieu:'tiendong'}),call('/api/npc-kim-hoang',{viec:'phantach',u:concurrentUID,kieu:'tiendong'})]);assert.deepEqual(dismantles.map(r=>r.status).sort(),[200,409]);hero=await read();assert.equal(hero.xu,100010);assert.equal(count(hero,'hk:5443'),0);passedCase('competing HTTP dismantles cannot sell the same gold item twice');
  hero=base();add(hero,'hk:5443');const upgradeUID=hero.bag[0].u;add(hero,V.trangSuc.nl.vd[0],2);await write(hero);const upgraded=await call('/api/npc-kim-hoang',{viec:'nang',u:upgradeUID});assert.equal(upgraded.status,200,JSON.stringify(upgraded));hero=await read();assert.equal(count(hero,V.trangSuc.nl.vd[0]),1);assert.equal(count(hero,'hk:5443'),0);assert.ok(hero.bag.find(b=>b.k==='hk:5444').d.length>0);valid(hero);passedCase('HTTP jewelry upgrade conserves native ingredients and rolled output attributes');
  for(const kind of ['nang','ck','vs','phantach']){
    hero=base();const ts=V.trangSuc,ring=ts.loai.find(row=>row.loai==='gioichi'),band=ts.loai.find(row=>row.loai==='chihoan');let action;
    if(kind==='nang'){add(hero,'hk:'+ring.ck);add(hero,ts.nl.ck[0],2);add(hero,ts.nl.ck[1],6);action={viec:'nang',u:hero.bag[0].u};}
    else if(kind==='ck'){add(hero,'hk:'+(band.vd+10));add(hero,'hk:'+(ring.vd+10));action={viec:'chetao',dich:'ck',loai:'gioichi',u1:hero.bag[0].u,u2:hero.bag[1].u};}
    else if(kind==='vs'){add(hero,'hk:'+(ring.ck+10));add(hero,ts.nl.ck[0],11);add(hero,ts.nl.ck[1],6);add(hero,V.vat_k.banCo,2);action={viec:'chetao',dich:'vs',loai:'gioichi',u1:hero.bag[0].u};}
    else{add(hero,'hk:5443');action={viec:'phantach',u:hero.bag[0].u,kieu:'manh'};}
    hero.bag[0].n=2;await write(hero);assert.equal((await call('/api/npc-kim-hoang',action)).status,409,kind);assert.deepEqual(await read(),hero);
  }
  passedCase('HTTP Kim Hoang rejects non-unit equipment counts in upgrade both crafts and dismantle without asset loss');
  hero=base();hero.lvl=25;hero.satThu={nv:1,cap:20,luc:777,xong:1,lucXong:778};fill(hero);await write(hero);const fullTask=await call('/api/sat-thu',{viec:'nhan'});assert.equal(fullTask.status,409,JSON.stringify(fullTask));assert.deepEqual(await read(),hero);passedCase('full-grid Sat Thu submission preserves task, activity and all assets');
  hero=base();hero.lvl=25;hero.satThu={nv:1,cap:20,luc:777,xong:1,lucXong:778};await write(hero);const submissions=await Promise.all([call('/api/sat-thu',{viec:'nhan'}),call('/api/sat-thu',{viec:'nhan'})]);
  // Legacy nhan also accepts a new task if its first read follows completion.
  // Check economic conservation without pretending that contract is replay-safe.
  assert.ok(submissions.every(r=>[200,409].includes(r.status)));const completed=submissions.filter(r=>r.status===200&&!r.j.nv.satThu);assert.equal(completed.length,1);hero=await read();assert.equal(hero.cotCo.diem,2);assert.deepEqual(hero.bag,completed[0].j.nv.bag);assert.ok(hero.bag.length>0);if(hero.satThu)assert.equal(hero.satThu.xong,undefined);valid(hero);passedCase('HTTP Sat Thu requests grant one reward and activity; legacy sequential next-task behavior remains explicit');
  hero=base();hero.lvl=25;await write(hero);const accepted=await call('/api/sat-thu',{viec:'nhan'});assert.equal(accepted.status,200);hero=await read();assert.ok(hero.satThu.nv);assert.equal(hero.satThu.xong,undefined);assert.equal(hero.bag.length,0);assert.equal((await call('/api/sat-thu',{viec:'huy'})).status,200);assert.equal((await read()).satThu,undefined);passedCase('authenticated task acceptance and cancellation remain playable without economic grants');
  hero=base();add(hero,'hk:5443');const replayUID=hero.bag[0].u;add(hero,V.trangSuc.nl.vd[0],99);add(hero,V.trangSuc.nl.vd[1],99);await write(hero);
  const menu=await call('/api/npc-kim-hoang',{viec:'ds',npcToken:'read-only'}),operation={viec:'nang',u:replayUID,cid:menu.j.npcOp.cid,npcToken:menu.j.npcOp.token};
  const committed=await call('/api/npc-kim-hoang',operation);assert.equal(committed.status,200,JSON.stringify(committed));const saved=await read();assert.equal(committed.j.npcAck.replayed,false);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const replay=await call('/api/npc-kim-hoang',operation);assert.equal(replay.status,200,JSON.stringify(replay));assert.equal(replay.j.npcAck.id,committed.j.npcAck.id);assert.equal(replay.j.npcAck.replayed,true);assert.deepEqual(await read(),saved);assert.deepEqual(replay.j.nv,saved);passedCase('lost upgrade ACK replays from durable receipt after real workerd restart without a second debit');
  assert.equal((await call('/api/npc-kim-hoang',{...operation,viec:'phantach',kieu:'manh'})).status,409);assert.deepEqual(await read(),saved);passedCase('consumed menu identity cannot authorize a different operation after restart');
  hero=base();hero.lvl=25;hero.satThu={nv:1,cap:20,luc:777,xong:1,lucXong:778};await write(hero);
  const satMenu=await call('/api/sat-thu',{viec:'mo',npcToken:'read-only'}),claim={viec:'nhan',cid:satMenu.j.npcOp.cid,npcToken:satMenu.j.npcOp.token};
  assert.equal((await call('/api/sat-thu',claim)).status,200);const claimed=await read();const satReplay=await call('/api/sat-thu',claim);assert.equal(satReplay.status,200);assert.equal(satReplay.j.npcAck.replayed,true);assert.deepEqual(await read(),claimed);passedCase('HTTP completion replay returns committed acknowledgement without accepting a new task');
  hero=base();add(hero,'meleeweapon:1',1,{d:[['lifemax_v',7],['manamax_v',9]]});const refineUID=hero.bag[0].u;add(hero,'ms:9119',4);add(hero,V.tayLuyen.da[0].k[0],2);await write(hero);
  const refined=await call('/api/npc-tay-luyen',{viec:'tay',u:refineUID,ht:10,khoa:[1]});assert.equal(refined.status,200,JSON.stringify(refined));hero=await read();assert.equal(hero.xu,100000-refined.j.phi);assert.equal(count(hero,'ms:9119'),3);assert.equal(count(hero,V.tayLuyen.da[0].k[0]),1);assert.deepEqual(hero.bag.find(b=>b.u===refineUID).d[0],['lifemax_v',7]);assert.equal(hero.tayLuyen.tong,1);assert.equal(hero.tayLuyen.kv,1);valid(hero);passedCase('HTTP refinement preserves locked attribute and conserves native coin, crystal and lock-stone costs');
  const beforeInvalidRefine=await read();for(const invalid of [{o:.5},{u:refineUID+.5},{ht:10.5},{khoa:[1.5]}]){assert.equal((await call('/api/npc-tay-luyen',{viec:'tay',u:refineUID,ht:10,...invalid})).status,400);assert.deepEqual(await read(),beforeInvalidRefine);}passedCase('malformed HTTP refine numeric inputs cannot consume coins or materials');
  const refineMenu=await call('/api/npc-tay-luyen',{viec:'ds',npcToken:'read-only'}),selectedRefine={viec:'tay',u:refineUID,khoa:[],ht:10,cid:refineMenu.j.npcOp.cid,npcToken:refineMenu.j.npcOp.token};
  const firstRefine=await call('/api/npc-tay-luyen',selectedRefine);assert.equal(firstRefine.status,200,JSON.stringify(firstRefine));const durableRefine=await read();
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const replayRefine=await call('/api/npc-tay-luyen',selectedRefine);assert.equal(replayRefine.status,200,JSON.stringify(replayRefine));assert.equal(replayRefine.j.npcAck.replayed,true);assert.equal(replayRefine.j.npcAck.id,firstRefine.j.npcAck.id);assert.deepEqual(await read(),durableRefine);for(const field of ['moi','tier','ht','phi','khoa'])assert.deepEqual(replayRefine.j[field],firstRefine.j[field]);passedCase('refine receipt survives real workerd restart and replays exact committed random outcome without another debit');
  const protectedFields={tinSu:[0,6000],vinhDu:[0,100000],tayLuyen:[{tong:2,kv:3},{tong:999999,kv:100}],cotCo:[{ngay:ymdVN(),diem:100,tich:1,chao:1,ha:0,n50:1,n100:1},{ngay:ymdVN(),diem:10000,tich:999,chao:0,ha:0,n50:0,n100:0}]};
  for(const[field,[owned,forged]] of Object.entries(protectedFields)){
    hero={...base(),[field]:owned};await write(hero);const payload={...hero,[field]:forged};
    assert.equal((await call('/api/nv/0',{hero:payload},'PUT')).status,200);assert.deepEqual((await read())[field],owned);
    delete payload[field];assert.equal((await call('/api/nv/0',{hero:payload},'PUT')).status,200);assert.deepEqual((await read())[field],owned);
    hero=base();delete hero[field];await write(hero);assert.equal((await call('/api/nv/0',{hero:{...hero,[field]:forged}},'PUT')).status,200);assert.equal((await read())[field],undefined);
    passedCase('authenticated PUT cannot change, erase or introduce unearned '+field);
  }
  for(const[field,path,action]of [['tinSu','/api/npc-cong-trang',{npc:'tin-su',viec:'mua',id:'nhatthach',n:1}],['vinhDu','/api/npc-vang',{npc:'vo-danh',viec:'mua',id:'kt'}],['cotCo','/api/npc-cong-trang',{npc:'cot-co',viec:'nhan-moc',moc:50}]]){
    hero={...base(),[field]:protectedFields[field][0]};await write(hero);assert.equal((await call('/api/nv/0',{hero:{...hero,[field]:protectedFields[field][1]}},'PUT')).status,200);const beforePurchase=await read();assert.equal((await call(path,action)).status,409);assert.deepEqual(await read(),beforePurchase);passedCase('forged HTTP '+field+' cannot mint items, EXP or coins through NPC');
  }
  for(const kind of ['vo-song','truyen-thuyet']){
    const vd=V.vodanh[0].nhanh[0].mon[0],hk=V.hkmp[0].mon[0];hero=base();add(hero,'hk:'+(kind==='vo-song'?vd:hk),1,{u:1,d:[['strength_v',7]],origin:'runtime-selection'});
    const costs=kind==='vo-song'?[[V.vat_k.lienHoa,V.chiPhi.nangCanKhon.lienHoa],[V.vat_k.nhatThach,V.chiPhi.nangCanKhon.nhatThach]]:[[V.vat_k.manhHK,V.chiPhi.nangVoDanh.manh],[V.vat_k.ktThach,V.chiPhi.nangVoDanh.ktThach]];
    for(const [key,total] of costs){let left=total;while(left){const n=Math.min(99,left);add(hero,key,n);left-=n;}}await write(hero);
    const action=kind==='vo-song'?{npc:kind,viec:'nang',buoc:'cankhon'}:{npc:kind,viec:'nang',id:vd};
    assert.equal((await call('/api/npc-vang',{...action,u:4294967297})).status,409);assert.deepEqual(await read(),hero);passedCase(`HTTP ${kind} rejects wrapped UID without losing selected item, materials or gold`);
    for(const u of [1.5,'1']){assert.equal((await call('/api/npc-vang',{...action,u})).status,400);assert.deepEqual(await read(),hero);}
    hero.bag[0].u=4294967297;await write(hero);const upgraded=await call('/api/npc-vang',{...action,u:4294967297});assert.equal(upgraded.status,200,JSON.stringify(upgraded));const after=await read();assert.equal(after.gold,hero.gold-(kind==='vo-song'?V.chiPhi.nangCanKhon.tien:0));assert.ok(after.bag.some(b=>b.k==='hk:'+(kind==='vo-song'?vd+V.khoang.offset:vd)));assert.ok(!after.bag.some(b=>b.origin==='runtime-selection'));valid(after);passedCase(`HTTP ${kind} preserves full safe integer UID and performs exact native-cost upgrade`);
  }
  hero=base();await write(hero);
  const goldMenu=await call('/api/npc-vang',{npc:'tien-dong',viec:'ds',npcToken:'read-only'}),goldIntent={npc:'tien-dong',viec:'mua',bo:0,id:V.shopDong.bo[0].mon[0],cid:goldMenu.j.npcOp.cid,npcToken:goldMenu.j.npcOp.token};
  const goldCommit=await call('/api/npc-vang',goldIntent);assert.equal(goldCommit.status,200,JSON.stringify(goldCommit));const savedGold=await read();assert.equal(goldCommit.j.npcAck.replayed,false);assert.equal(savedGold.xu,hero.xu-V.shopDong.bo[0].gia);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const goldReplay=await call('/api/npc-vang',goldIntent);assert.equal(goldReplay.status,200,JSON.stringify(goldReplay));assert.equal(goldReplay.j.npcAck.replayed,true);assert.equal(goldReplay.j.npcAck.id,goldCommit.j.npcAck.id);assert.deepEqual(await read(),savedGold);assert.deepEqual(goldReplay.j.nv,savedGold);passedCase('gold purchase receipt and exact item attributes survive real workerd restart without another coin debit');
  assert.equal((await call('/api/npc-vang',{...goldIntent,npc:'vo-danh',id:'kt'})).status,409);assert.deepEqual(await read(),savedGold);passedCase('gold quote cannot cross NPC family after durable commit');
  hero=base();await write(hero);await db.prepare('INSERT INTO tong_kim(user_id,slot,diem) VALUES(1,0,2000) ON CONFLICT(user_id,slot) DO UPDATE SET diem=2000').run();
  const goodsMenu=await call('/api/npc-hang',{npc:'duoc-su',viec:'ds'}),goodsIntent={npc:'duoc-su',viec:'doi',ra:'ms:9007',cid:goodsMenu.j.npcOp.cid,npcToken:goodsMenu.j.npcOp.token};assert.equal(goodsMenu.status,200);
  const goodsCommit=await call('/api/npc-hang',goodsIntent);assert.equal(goodsCommit.status,200,JSON.stringify(goodsCommit));const savedGoods=await read();assert.equal(goodsCommit.j.npcAck.replayed,false);assert.equal((await db.prepare('SELECT diem FROM tong_kim WHERE user_id=1 AND slot=0').first()).diem,1500);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const goodsReplay=await call('/api/npc-hang',goodsIntent);assert.equal(goodsReplay.status,200,JSON.stringify(goodsReplay));assert.equal(goodsReplay.j.npcAck.replayed,true);assert.equal(goodsReplay.j.npcAck.id,goodsCommit.j.npcAck.id);assert.deepEqual(await read(),savedGoods);assert.equal((await db.prepare('SELECT diem FROM tong_kim WHERE user_id=1 AND slot=0').first()).diem,1500);passedCase('goods receipt survives real workerd restart and cannot repeat the external Tong Kim debit');
  hero=base();add(hero,'ms:9118',20);await write(hero);
  const crystalMenu=await call('/api/npc-huyen-tinh',{viec:'ds',npcToken:'read-only'}),crystalIntent={viec:'cap10',n:3,cid:crystalMenu.j.npcOp.cid,npcToken:crystalMenu.j.npcOp.token};
  const crystalCommit=await call('/api/npc-huyen-tinh',crystalIntent);assert.equal(crystalCommit.status,200,JSON.stringify(crystalCommit));const savedCrystal=await read(),outcome=crystalCommit.j.dong[0];assert.equal(outcome.ok+outcome.xit,3);assert.equal(count(savedCrystal,'ms:9118'),20-outcome.ok*2-outcome.xit);assert.equal(count(savedCrystal,'ms:9119'),outcome.ok);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const crystalReplay=await call('/api/npc-huyen-tinh',crystalIntent);assert.equal(crystalReplay.status,200,JSON.stringify(crystalReplay));assert.equal(crystalReplay.j.npcAck.replayed,true);assert.equal(crystalReplay.j.npcAck.id,crystalCommit.j.npcAck.id);assert.deepEqual(crystalReplay.j.dong,crystalCommit.j.dong);assert.deepEqual(await read(),savedCrystal);passedCase('crystal success/failure receipt survives real workerd restart without reroll or extra material debit');
  hero=base();for(const k of ['ms:9201','ms:9203','ms:9204','ms:9205'])add(hero,k,3);await write(hero);
  const seasonalMenu=await call('/api/npc-su-kien',{npc:'thang11',viec:'ds',npcToken:'read-only'}),seasonalIntent={npc:'thang11',viec:'nau',loai:'utlt',n:2,cid:seasonalMenu.j.npcOp.cid,npcToken:seasonalMenu.j.npcOp.token};
  const seasonalCommit=await call('/api/npc-su-kien',seasonalIntent);assert.equal(seasonalCommit.status,200,JSON.stringify(seasonalCommit));const savedSeasonal=await read();for(const k of ['ms:9201','ms:9203','ms:9204','ms:9205'])assert.equal(count(savedSeasonal,k),1);assert.equal(count(savedSeasonal,'ms:9206'),2);
  const pendingMenu=await call('/api/npc-su-kien',{npc:'thang11',viec:'ds',npcToken:'read-only'}),pendingSeasonal={npc:'thang11',viec:'mua',id:'hc',n:1,cid:pendingMenu.j.npcOp.cid,npcToken:pendingMenu.j.npcOp.token};
  eventMonth='12';await mf.dispose();mf=start();db=await mf.getD1Database('DB');const seasonalReplay=await call('/api/npc-su-kien',seasonalIntent);assert.equal(seasonalReplay.status,200,JSON.stringify(seasonalReplay));assert.equal(seasonalReplay.j.npcAck.replayed,true);assert.equal(seasonalReplay.j.npcAck.id,seasonalCommit.j.npcAck.id);assert.deepEqual(await read(),savedSeasonal);assert.equal((await call('/api/npc-su-kien',pendingSeasonal)).status,409);assert.deepEqual(await read(),savedSeasonal);
  const closedMenu=await call('/api/npc-su-kien',{npc:'thang11',viec:'ds',npcToken:'read-only'});assert.equal(closedMenu.j.mo,false);assert.deepEqual(closedMenu.j.nv,savedSeasonal);passedCase('event cooking receipt survives restart and event closure while an uncommitted old quote cannot spend');
  hero=base();add(hero,'ms:26',2);await write(hero);
  const tinMenu=await call('/api/npc-cong-trang',{npc:'tin-su',viec:'ds',npcToken:'read-only'}),tinIntent={npc:'tin-su',viec:'doi-vat',k:'ms:26',cid:tinMenu.j.npcOp.cid,npcToken:tinMenu.j.npcOp.token};
  const tinCommit=await call('/api/npc-cong-trang',tinIntent);assert.equal(tinCommit.status,200,JSON.stringify(tinCommit));hero=await read();assert.equal(hero.tinSu,100800);assert.equal(count(hero,'ms:26'),0);add(hero,'ms:26',3);await write(hero);const savedTin=await read();
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const tinReplay=await call('/api/npc-cong-trang',tinIntent);assert.equal(tinReplay.status,200,JSON.stringify(tinReplay));assert.equal(tinReplay.j.npcAck.replayed,true);assert.equal(tinReplay.j.npcAck.id,tinCommit.j.npcAck.id);assert.deepEqual(await read(),savedTin);assert.deepEqual(tinReplay.j.nv,savedTin);assert.equal(count(savedTin,'ms:26'),3);passedCase('Tin Su sell-all receipt survives restart and preserves newly received matching items');
  // Only these appended cases use a fixture clock; earlier production cases used real time.
  const cotDate=new Date(Date.now()+7*3600e3);cotClock=Date.UTC(cotDate.getUTCFullYear(),cotDate.getUTCMonth(),cotDate.getUTCDate(),1);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');hero=base();hero.cotCo={ngay:ymdVN(cotClock),tich:1,diem:100,chao:0,ha:0,n50:0,n100:0};await write(hero);
  const cotMenu=await call('/api/npc-cong-trang',{npc:'cot-co',viec:'ds',npcToken:'read-only'}),cotIntent={npc:'cot-co',viec:'nhan-moc',moc:50,cid:cotMenu.j.npcOp.cid,npcToken:cotMenu.j.npcOp.token};
  const cotCommit=await call('/api/npc-cong-trang',cotIntent);assert.equal(cotCommit.status,200,JSON.stringify(cotCommit));assert.equal((await read()).xu,100002);
  cotClock+=86400e3;hero=await read();hero.cotCo={ngay:ymdVN(cotClock),tich:1,diem:100,chao:0,ha:0,n50:0,n100:0};await write(hero);const savedCot=await read();
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const cotReplay=await call('/api/npc-cong-trang',cotIntent);assert.equal(cotReplay.status,200,JSON.stringify(cotReplay));assert.equal(cotReplay.j.npcAck.replayed,true);assert.equal(cotReplay.j.npcAck.id,cotCommit.j.npcAck.id);assert.deepEqual(await read(),savedCot);assert.deepEqual(cotReplay.j.nv,savedCot);passedCase('Cot Co claim receipt survives restart and cannot claim another day with an old request');
  await call('/api/npc-cong-trang',{npc:'cot-co',viec:'bat-dau',loai:1});let questionMenu=await call('/api/npc-cong-trang',{npc:'cot-co',viec:'ds',npcToken:'read-only'});assert.equal(questionMenu.j.hoi.n,1);
  const selectedAnswer={npc:'cot-co',viec:'tra-loi',k:(await read()).cotCo.quiz.dap,cid:questionMenu.j.npcOp.cid,npcToken:questionMenu.j.npcOp.token},answerCommit=await call('/api/npc-cong-trang',selectedAnswer);assert.equal(answerCommit.status,200);const savedQuestion=await read();assert.equal(savedQuestion.cotCo.quiz.n,2);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');const answerReplay=await call('/api/npc-cong-trang',selectedAnswer);assert.equal(answerReplay.status,200);assert.equal(answerReplay.j.npcAck.id,answerCommit.j.npcAck.id);assert.equal(answerReplay.j.npcAck.replayed,true);assert.deepEqual(await read(),savedQuestion);questionMenu=await call('/api/npc-cong-trang',{npc:'cot-co',viec:'ds',npcToken:'read-only'});assert.deepEqual(questionMenu.j.hoi,answerCommit.j.hoi);passedCase('Cot Co answer receipt and exact next question options survive real workerd restart without advancing again');
  console.log(`${passed} NPC workerd/D1 checks passed`);
}finally{await mf.dispose();const absolute=resolve(temp);if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-npc-replay-'))throw Error('Unsafe NPC fixture cleanup');await rm(absolute,{recursive:true,force:true});}
