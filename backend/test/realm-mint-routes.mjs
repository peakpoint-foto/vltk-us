import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from '../src/index.js';
import {ky,svInfo} from '../src/util.js';
import {strictDB} from './economy-test-db.mjs';
import {vaCombatStats} from '../src/va-combat-stats.js';

async function fixture(realm='ctc') {
  const db=strictDB();
  db.sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0018_two_realms_economy.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0019_supporter_entitlements.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0020_wallet_journal.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0021_weekly_progress.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0022_pve_runs.sql',import.meta.url),'utf8'));
  db.sqlite.exec(readFileSync(new URL('../staging-migrations/0023_weekly_pve.sql',import.meta.url),'utf8'));
  db.sqlite.exec('CREATE TABLE IF NOT EXISTS portal_account_versions(user_id INTEGER PRIMARY KEY,version INTEGER NOT NULL DEFAULT 0)');
  db.sqlite.exec('CREATE TABLE IF NOT EXISTS khoa_tk(user_id INTEGER PRIMARY KEY,den TEXT,ly_do TEXT,boi TEXT)');
  db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam,admin,tao_luc) VALUES(1,'fixture','fixture','fixture',1,'2000-01-01 00:00:00')").run();
  db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(1,1,0,?)').run(JSON.stringify({name:'FixtureActor',gold:1_000_000_000,xu:100,bag:[],equip:{}}));
  const env={REALM_COMPAT:'1',REALM_ID:realm,DB:db,SESSION_KEY:'fixture-only',ASSETS:{fetch:async()=>new Response('',{status:404})}};
  const cookie='phien='+await ky(env,{u:1,v:0,t:Date.now()+3600000});
  const call=async(path,body,method='POST')=>{
    const r=await worker.fetch(new Request('https://local.invalid/api/'+path,{method,headers:{Cookie:cookie,'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(body)}),env);
    return {status:r.status,data:await r.json()};
  };
  return {db,env,call,hero:()=>JSON.parse(db.sqlite.prepare('SELECT data FROM characters WHERE id=1').get().data)};
}

test('HTTP character saves canonicalize numeric attribute strings and reject malformed allocations in both realms',async()=>{
  for(const realm of ['ctc','phlt']){const f=await fixture(realm);try{
    const initial={...f.hero(),lvl:60,sex:'m',series:0,fac:0,start:{str:35,dex:25,vit:25,eng:15},skills:{},attr:{str:0},viTri:{z:53}};
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify(initial));
    assert.equal((await f.call('nv/0',{hero:{...initial,attr:{str:'100'}}},'PUT')).status,200);
    assert.equal(f.hero().attr.str,100);assert.equal(f.hero().pts,195);
    assert.deepEqual(vaCombatStats(f.hero()).stats.dmg,[28,29]);
    for(const attr of [{str:-1},{str:1.5},{str:[]},{str:{}},{str:true},{str:''},{str:296}]){
      assert.equal((await f.call('nv/0',{hero:{...f.hero(),attr}},'PUT')).status,200);
      assert.equal(f.hero().attr.str,100,'invalid allocation preserves saved values');
    }
  }finally{f.db.sqlite.close();}}
});

test('weekly HTTP discovers only owned verified PvE runs and binds claim ID to the completed run',async()=>{
  for(const realm of ['ctc','phlt']){const f=await fixture(realm);try{
    const now=Date.now(),state={runId:'http-finished',phase:'finished',wave:28,total:28,kills:617,seq:70,finishedAt:now-1000,actor:{uid:1,slot:0,characterId:1}};
    f.db.sqlite.prepare("INSERT INTO pve_runs(realm_id,run_id,user_id,slot,character_id,activity,request_id,intent_hash,policy_version,cap,day,status,data,result,created_at,settled_at) VALUES(?,'http-finished',1,0,1,'va','http-entry','fixture',1,1,'2026-11-14','settled',?,?,?,?)")
      .run(realm,JSON.stringify(state),JSON.stringify({completed:true,kills:617}),now-60000,now);
    const info=await f.call('weekly',null,'GET');assert.equal(info.status,200);
    assert.equal(info.data.pveRuns.length,1);assert.equal(info.data.pveRuns[0].runId,'http-finished');
    const body={action:'claim-pve',o:0,characterId:1,requestId:'pve-http-finished',pveRunId:'http-finished'};
    assert.equal((await f.call('weekly',{...body,requestId:'other'})).data.ma,'weekly-pve-id');
    const before=f.hero(),first=await f.call('weekly',body),replay=await f.call('weekly',body);
    assert.equal(first.status,200);assert.equal(first.data.pveMarks,2);assert.equal(first.data.pveRuns.length,0);
    assert.equal(replay.data.receipt.replayed,true);assert.equal(replay.data.total,2);assert.deepEqual(f.hero(),before);
    assert.equal((await f.call('weekly',{...body,pveRunId:'fake',requestId:'pve-fake',completed:true})).data.ma,'weekly-pve-proof');
  }finally{f.db.sqlite.close();}}
});
test('CTC HTTP exchange requires a request ID and uses the atomic service exactly once',async()=>{
  const f=await fixture();try {
    const missing=await f.call('do',{o:0,act:'doiXu',n:1});assert.equal(missing.status,409);
    const body={o:0,act:'doiXu',n:1,requestId:'same-exchange',realm:'phlt',goldPerXu:1};
    const a=await f.call('do',body),b=await f.call('do',body);
    assert.equal(a.status,200);assert.equal(b.status,200);
    assert.equal(f.hero().xu,101);assert.equal(f.hero().gold,995_000_000);
    assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM economy_receipts').get().n,1);
    assert.equal(b.data.receipt.replayed,true);
  }finally{f.db.sqlite.close();}
});

test('MVP game entry opens server drink identity in both realms without granting currency or items',async()=>{
  for(const realm of ['ctc','phlt']){const f=await fixture(realm);try{
    const before=f.hero(),opened=await f.call('drink-stream',{o:0,stream:'forged',xu:99999});
    assert.equal(opened.status,200);assert.equal(opened.data.drinks.cid,1);
    assert.match(opened.data.drinks.stream,/^[a-f0-9-]{36}$/);
    assert.equal(opened.data.drinks.acks[opened.data.drinks.stream],0);
    for(const field of ['gold','xu','bag','equip'])assert.deepEqual(f.hero()[field],before[field]);
    assert.equal((await f.call('drink-stream',{o:1})).status,409);
    assert.equal((await f.call('drink-stream',{o:3})).status,400);
    assert.equal((await f.call('thuong-dn',{o:0,nhan:1})).status,503,'login currency stays disabled');
  }finally{f.db.sqlite.close();}}
});

test('power API ranks server equipment before level and never exposes another account inventory or wallet',async()=>{
  for(const realm of ['ctc','phlt']){const f=await fixture(realm);try{
    f.db.sqlite.prepare("UPDATE characters SET data=? WHERE id=1").run(JSON.stringify({...f.hero(),lvl:1,equip:{Weapon:{u:1,k:'meleeweapon:10',d:[['lifemax_v',200]]}},power:999999}));
    for(let i=2;i<65;i++){
      f.db.sqlite.prepare("INSERT INTO users(id,ten,muoi,bam) VALUES(?,?,'x','x')").run(i,'other-account'+i);
      f.db.sqlite.prepare('INSERT INTO characters(id,user_id,slot,data) VALUES(?,?,0,?)').run(i,i,JSON.stringify({name:'Other'+i,lvl:200,gold:987654321,xu:34567,equip:{},bag:[{private:true}],taskSecret:'hidden'}));
    }
    const before=f.db.sqlite.prepare('SELECT data FROM characters ORDER BY id').all();
    const info=await f.call('luc-chien?realm=forged&power=999999999&userId=2',null,'GET');
    assert.equal(info.status,200);assert.equal(info.data.realm,realm);assert.equal(info.data.version,1);
    assert.equal(info.data.characters.length,1);assert.equal(info.data.characters[0].power,1100);
    assert.equal(info.data.leaderboard.length,50);assert.equal(info.data.leaderboard[0].name,'FixtureActor');assert.equal(info.data.leaderboard[0].power,1100);
    assert.equal(info.data.characters[0].rank,1);
    for(const row of info.data.leaderboard)assert.deepEqual(Object.keys(row).sort(),['fac','lvl','name','power','rank'].sort());
    assert.deepEqual(f.db.sqlite.prepare('SELECT data FROM characters ORDER BY id').all(),before,'scoring never writes character or stats');
    f.db.sqlite.prepare("UPDATE characters SET data=json_set(data,'$.equip',json('{}')) WHERE id=1").run();
    const removed=await f.call('luc-chien',null,'GET');assert.equal(removed.data.characters[0].power,0);
    assert.equal((await f.call('luc-chien',{power:999999})).status,503,'no score writer route');
  }finally{f.db.sqlite.close();}}
});

test('power details require a session and missing realm returns a closed configuration response',async()=>{
  const f=await fixture();try{
    const anonymous=await worker.fetch(new Request('https://local.invalid/api/luc-chien'),f.env);
    assert.equal(anonymous.status,401);
    delete f.env.REALM_ID;
    const result=await f.call('luc-chien',null,'GET');assert.equal(result.status,503);assert.equal(result.data.ma,'realm-config');
  }finally{f.db.sqlite.close();}
});

test('VA HTTP entry is atomic, xongDot is read-only and legacy pulse cannot award or escape its private zone',async()=>{
  for(const realm of ['ctc','phlt']){const f=await fixture(realm);try{
    const hero={...f.hero(),lvl:60,exp:0,sex:'m',series:2,skills:{},attr:{str:10000000},viTri:{z:53}};
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify(hero));
    f.env.PHONG={idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})};
    const entry={o:0,viec:'vao',cap:1,requestId:'http-va-entry',test:1};
    const a=await f.call('vuot-ai',entry),b=await f.call('vuot-ai',entry);assert.equal(a.status,200);assert.equal(b.status,200);
    assert.equal(f.hero().gold,hero.gold-5000);assert.equal(f.hero().xu,hero.xu);
    const runId=a.data.runId;
    const ack=await f.call('vuot-ai',{o:0,viec:'xongDot',runId,dot:9999,dem:100000});
    assert.equal(ack.status,200);assert.equal(ack.data.vaPhong.dot,1);
    const x=f.hero().viTri.x,y=f.hero().viTri.y;
    const pulse=await f.call('nhip',{o:0,s:{z:464,x,y},k:[[464,975,75,0,0,x,y],[464,975,75,4,0,x,y]]});
    assert.equal(pulse.status,200);assert.equal(f.hero().exp,0);assert.equal(f.hero().gold,hero.gold-5000);
    assert.equal((await f.call('nhip',{o:0,s:{z:19,x:100,y:100}})).status,403);
    assert.equal((await f.call('vuot-ai',{o:0,viec:'ra'})).status,400);
    assert.equal((await f.call('vuot-ai',{o:0,viec:['ra'],runId})).status,400);
    const leave=await f.call('vuot-ai',{o:0,viec:'ra',runId});assert.equal(leave.status,200);assert.equal(f.hero().viTri.z,53);
    assert.equal((await f.call('vuot-ai',{o:0,viec:'ra',runId})).status,200);
    assert.equal(f.db.sqlite.prepare('SELECT COUNT(*) n FROM vuot_ai').get().n,1);
  }finally{f.db.sqlite.close();}}
});
test('routine admin character saves cannot mint xu or overwrite a live PvE run outside TEST_MODE',async()=>{
  const f=await fixture('phlt');try{
    const initial={...f.hero(),lvl:60,exp:0,sex:'m',series:2,skills:{},attr:{},viTri:{z:53}};
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify(initial));
    const entry=await f.call('vuot-ai',{o:0,viec:'vao',cap:1,requestId:'admin-save-run'});assert.equal(entry.status,200);
    const before=f.hero();
    assert.equal((await f.call('nv/0',{hero:{...before,xu:999,gold:0,exp:1000000,va:{dang:{run:'forged'}}}},'PUT')).status,200);
    assert.equal(f.hero().xu,before.xu);assert.equal(f.hero().gold,before.gold);assert.equal(f.hero().exp,before.exp);
    assert.equal(f.hero().va.dang.run,before.va.dang.run);
  }finally{f.db.sqlite.close();}
});

test('dead VA actors cannot resurrect inside the arena with a forged pulse, but can recover after leaving',async()=>{
  for(const realm of ['ctc','phlt']){const f=await fixture(realm);try{
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify({...f.hero(),lvl:60,exp:0,sex:'m',series:2,skills:{},viTri:{z:53}}));
    f.env.PHONG={idFromName:n=>n,get:()=>({fetch:async()=>Response.json({})})};
    const entered=await f.call('vuot-ai',{o:0,viec:'vao',cap:1,requestId:'dead-http'});assert.equal(entered.status,200);
    f.db.sqlite.exec("UPDATE characters SET data=json_set(data,'$.srv.mau',json('{\"hp\":0,\"mp\":1,\"t\":0}'),'$.srv.chet',json('{\"luc\":1}')),ver=ver+1 WHERE id=1");
    const pos=f.hero().srv.vt;
    const pulse=await f.call('nhip',{o:0,s:{z:464,x:pos.x,y:pos.y},hp:100,mp:100});assert.equal(pulse.status,200);
    assert.equal(f.hero().srv.mau.hp,0);assert.ok(f.hero().srv.chet);
    await f.call('vuot-ai',{o:0,viec:'ra',runId:entered.data.runId});
    const town=f.hero().srv.vt;
    assert.equal((await f.call('nhip',{o:0,s:{z:53,x:town.x,y:town.y},hp:100,mp:100})).status,200);
    assert.ok(f.hero().srv.mau.hp>0);assert.equal(f.hero().srv.chet,undefined);
    assert.equal((await f.call('vuot-ai',{o:0,viec:'vao',cap:1,requestId:'alive-http'})).status,200);
  }finally{f.db.sqlite.close();}}
});
test('retrying an old exit cannot tell the client to erase a newly active VA room',async()=>{
  const f=await fixture();try{
    const hero={...f.hero(),lvl:60,exp:0,sex:'m',series:2,skills:{},attr:{},viTri:{z:53}};
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify(hero));
    const old=await f.call('vuot-ai',{o:0,viec:'vao',cap:1,requestId:'old-run'});
    await f.call('vuot-ai',{o:0,viec:'ra',runId:old.data.runId});
    const next=await f.call('vuot-ai',{o:0,viec:'vao',cap:1,requestId:'new-run'});
    const retry=await f.call('vuot-ai',{o:0,viec:'ra',runId:old.data.runId});
    assert.equal(retry.status,200);assert.equal(retry.data.nv.va.dang.run,next.data.runId);
    assert.equal('vaPhong' in retry.data,false);assert.equal('di' in retry.data,false);
    const oldEntry=await f.call('vuot-ai',{o:0,viec:'vao',cap:1,requestId:'old-run'});
    assert.equal(oldEntry.status,200);assert.equal(oldEntry.data.nv.va.dang.run,next.data.runId);
    assert.equal('vaPhong' in oldEntry.data,false);assert.equal('di' in oldEntry.data,false);
    const oldRead=await f.call('vuot-ai',{o:0,viec:'xem',runId:old.data.runId});
    assert.equal(oldRead.status,200);assert.equal('vaPhong' in oldRead.data,false);
  }finally{f.db.sqlite.close();}
});

test('weekly HTTP claims use server proof and NPC delivery requires the correct map',async()=>{
  for(const realm of ['ctc','phlt']) {const f=await fixture(realm);try {
    const start={...f.hero(),srv:{vt:{z:53}},taskPc:{1065:10}};
    f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify(start));
    const info=await f.call('weekly',null,'GET');assert.equal(info.status,200);assert.equal(info.data.total,0);
    const fake=await f.call('weekly',{o:0,characterId:1,action:'claim-kills',requestId:info.data.next.claimKills,dem:100000});
    assert.equal(fake.status,409);assert.equal(fake.data.ma,'weekly-kills');assert.equal(f.hero().xu,100);
    const body={o:0,characterId:1,action:'deliver',requestId:info.data.next.deliver};
    const first=await f.call('weekly',body),retry=await f.call('weekly',body);
    assert.equal(first.status,200);assert.equal(first.data.total,2);assert.equal(retry.data.receipt.replayed,true);
    assert.equal(f.hero().taskPc[1065],5);assert.equal(f.hero().gold,start.gold);
    const outside={...f.hero(),srv:{vt:{z:19}}};f.db.sqlite.prepare('UPDATE characters SET data=? WHERE id=1').run(JSON.stringify(outside));
    assert.equal((await f.call('weekly',{...body,requestId:'delivery'})).data.ma,'weekly-request-id');
    assert.equal((await f.call('weekly',{...body,requestId:(await f.call('weekly',null,'GET')).data.next.deliver})).data.ma,'weekly-location');
    assert.equal((await f.call('weekly',{...body,action:['deliver']})).status,400);
  }finally{f.db.sqlite.close();}}
});
test('PHLT direct exchange ignores client-selected realm and keeps balances',async()=>{
  const f=await fixture('phlt');try {
    const before=f.hero();const r=await f.call('do',{o:0,act:'doiXu',n:1,requestId:'forbidden',realm:'ctc'});
    assert.equal(r.status,409);assert.equal(r.data.ma,'mint-forbidden');assert.deepEqual(f.hero(),before);
  }finally{f.db.sqlite.close();}
});
test('legacy xu shop and paid storage cannot leak gameplay advantages in either profile',async()=>{
  for(const realm of ['ctc','phlt']) {const f=await fixture(realm);try {
    for(const body of [{act:'muaKtc',k:'ms:71',n:1},{act:'moRuong'}]){
      const before=f.hero(),r=await f.call('do',{o:0,...body});assert.equal(r.status,409);assert.deepEqual(f.hero(),before);
    }
  }finally{f.db.sqlite.close();}}
});
test('admin bulk gifts are not a substitute for verified donation receipts',async()=>{
  for(const realm of ['ctc','phlt']) {const f=await fixture(realm);try {
    const before=f.hero();const r=await f.call('quan-tri/qua-tat',{xu:5,tien:0,mon:[]});
    assert.equal(r.status,409);assert.deepEqual(f.hero(),before);
  }finally{f.db.sqlite.close();}}
});
test('known legacy issuance routes stay closed even with admin session and missing flags',async()=>{
  const f=await fixture('phlt');try {
    const before=f.hero();
    for(const route of ['thuong-dn','npc-cong-trang','npc-kim-hoang','ma-qua','tu-lam','npc-vang','npc-tay-luyen']) {
      assert.equal((await f.call(route,{o:0,nhan:1,viec:'nhan',xu:5})).status,503);
    }
    assert.deepEqual(f.hero(),before);
  }finally{f.db.sqlite.close();}
});
test('server rules advertise no login xu or PHLT exchange option',()=>{
  const phlt=svInfo({REALM_ID:'phlt'}),ctc=svInfo({REALM_ID:'ctc'});
  assert.equal(phlt.realmId,'phlt');assert.equal(phlt.luat.tienTrang.enabled,false);
  assert.equal(ctc.luat.tienTrang.enabled,true);assert.equal(ctc.luat.tienTrang.luongMotXu,5_000_000);
  assert.deepEqual(phlt.luat.dangNhap.xu,[]);assert.deepEqual(ctc.luat.dangNhap.xu,[]);
});
test('basic vault security never requires buying a paid expansion',async()=>{
  const f=await fixture('phlt');try {
    const r=await f.call('do',{o:0,act:'datMk',moi:'2468'});
    assert.equal(r.status,200);
    assert.equal((await f.call('do',{o:0,act:'khoa'})).status,200);
    assert.equal(f.hero().xu,100);assert.equal(Number(f.hero().ruongMo)||0,0);
  }finally{f.db.sqlite.close();}
});
test('non-string inventory actions cannot bypass disabled shop or exchange handlers',async()=>{
  const f=await fixture('phlt');try {
    const before=f.hero();
    for(const act of [['muaKtc'],['moRuong'],['doiXu'],{},42]) {
      assert.equal((await f.call('do',{o:0,act,k:'ms:71',n:1})).status,400);
      assert.deepEqual(f.hero(),before);
    }
  }finally{f.db.sqlite.close();}
});
test('supporter API exposes only account-owned entitlement and settles a purchase once',async()=>{
  const f=await fixture('phlt');try {
    const info=await f.call('supporter',undefined,'GET');
    assert.equal(info.status,200);assert.equal(info.data.owned,false);assert.equal(info.data.cost,100);
    const before=f.hero(),body={o:0,characterId:1,sku:'supporter-badge-v1',requestId:'badge-http',cost:0};
    const a=await f.call('supporter',body),b=await f.call('supporter',body);
    assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(b.data.receipt.replayed,true);
    assert.equal(f.hero().xu,0);assert.deepEqual({...f.hero(),xu:before.xu},before);
    assert.equal((await f.call('supporter',undefined,'GET')).data.owned,true);
  }finally{f.db.sqlite.close();}
});
