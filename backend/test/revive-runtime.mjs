// Real HTTP/auth/D1 and a replacement workerd on the same persisted disk.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {taoHeroMoi} from '../src/hero-moi.js';
import {movementLanding} from '../src/movement-terrain.js';
import {grantNpcLuck} from '../src/npc-luck.js';
import TK from '../src/tong-kim.json';
import {tinhChiso} from '../src/chiso.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_revive_native.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild'),PLD=JSON.parse(readFileSync(join(root,'backend/src/phong-lang-do.json'),'utf8')),PH=JSON.parse(readFileSync(join(root,'backend/src/phong-hoa.json'),'utf8'));
const bundle=await build({entryPoints:[join(root,'backend/src/index.js')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'}),temporary=await mkdtemp(join(tmpdir(),'vltk-revive-'));
const options={cf:false,port:0,resourcePersistencePath:temporary,workers:[{name:'revive-native',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'revive-local'},durableObjects:{PHONG:{className:'Phong',useSQLite:true}},bindings:{SESSION_KEY:'isolated-revive-fixture'},serviceBindings:{ASSETS:()=>new Response('',{status:404})}}]};
const start=()=>new Miniflare(convertV4MiniflareOptions(options));let mf=start(),db,cookie='';
const call=async(path,body,expected=200)=>{const r=await mf.dispatchFetch('https://revive.test'+path,{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});assert.equal(r.status,expected,await r.clone().text());return {cookie:r.headers.get('Set-Cookie'),j:await r.json()};};
const read=async()=>{const r=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=0').first();return {...r,hero:JSON.parse(r.data)};};
const write=h=>db.prepare('UPDATE characters SET data=?,ver=ver+1 WHERE user_id=1 AND slot=0').bind(JSON.stringify(h)).run();
const markDead=async()=>{const h=(await read()).hero;h.srv.chet={id:crypto.randomUUID(),luc:Date.now()};h.srv.mau={hp:0,mp:0,t:Date.now()};grantNpcLuck(h);await write(h);return h;};
const next=async(stream,z=53)=>{const info=(await call('/api/travel',{o:0,kind:'revive-info'})).j,r=await read(),h=r.hero;return {o:0,kind:'revive',death:info.death.id,...(z!==null?{z}:{}),intent:{cid:r.id,stream,seq:(h.srv.travel?.streams?.[stream]?.seq??0)+1,from:h.viTri.z,epoch:h.srv.travelEpoch??0}};};
try{
  db=await mf.getD1Database('DB');const schema=new DatabaseSync(':memory:');
  try{for(const p of ['backend/schema.sql','portal/migrations/0001_portal.sql'])schema.exec(readFileSync(join(root,p),'utf8'));for(const row of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END").all())await db.prepare(row.sql).run();}finally{schema.close();}
  cookie=(await call('/api/dang-ky',{ten:'revivenative',mk:'local-revive-native'})).cookie.split(';')[0];const hero=taoHeroMoi(0,{name:'ReviveNative',sex:'m',series:0}).hero,p=movementLanding(53,7548,3966);Object.assign(hero,{lvl:170,gold:10000,exp:100000,bag:[],viTri:p});hero.srv.vt={...p,t:Date.now(),credit:0};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();const opened=(await call('/api/drink-stream',{o:0})).j.drinks,stream=opened.stream;await markDead();const dead=await read();
  const denied=(await call('/api/nhip',{o:0,s:{z:53,x:p.x,y:p.y,hp:100,mp:100},revive:true})).j;assert.equal(denied.nhipBo.hp.hp,0);assert.equal((await read()).hero.srv.chet.id,dead.hero.srv.chet.id);assert.ok((await read()).hero.npcStates[441]);
  console.log('PASS native nested positive HP report cannot revive or clear state');
  const baseEpoch=dead.hero.srv.travelEpoch??0,body=await next(stream);await call('/api/travel',body);const committed=await read();assert.equal(committed.hero.srv.travelEpoch,baseEpoch+1);assert.equal(committed.hero.srv.chet,undefined);assert.equal(committed.hero.npcStates?.[441],undefined);assert.equal(committed.hero.exp,dead.hero.exp);
  await mf.dispose();mf=start();db=await mf.getD1Database('DB');assert.equal((await call('/api/travel',body)).j.travel.replay,true);assert.deepEqual(await read(),committed);
  console.log('PASS native revive receipt and one-time health effect survive real Worker restart');
  await markDead();const corpse=await read(),replay=(await call('/api/travel',body)).j;assert.equal(replay.health.hp,0);assert.equal(replay.death.id,corpse.hero.srv.chet.id);assert.deepEqual(await read(),corpse);await call('/api/travel',{...await next(stream),death:body.death},409);assert.deepEqual(await read(),corpse);
  const second=await next(stream),replies=await Promise.all([call('/api/travel',second),call('/api/travel',second)]);assert.ok(replies.some(r=>r.j.travel.replay));assert.equal((await read()).hero.srv.travelEpoch,baseEpoch+2);
  console.log('PASS native old death receipt cannot heal new death and concurrent duplicate has one effect');
  await markDead();const retry=await next(stream),before=await read();await db.prepare("CREATE TRIGGER fail_revive BEFORE UPDATE OF data ON characters BEGIN SELECT RAISE(ABORT,'native revive rollback'); END").run();await call('/api/travel',retry,500);assert.deepEqual(await read(),before);await db.prepare('DROP TRIGGER fail_revive').run();await call('/api/travel',retry);const retried=await read();await call('/api/travel',retry);assert.deepEqual(await read(),retried);
  console.log('PASS native failed write rolls back corpse health epoch buffs and receipt');
  for(let ben=0;ben<3;ben++){const h=await markDead(),position=movementLanding(337+ben,...PLD.thuyen[0]);h.viTri=position;h.srv.vt={...position,t:Date.now(),credit:0};h.pld={id:crypto.randomUUID(),ben,bd:Date.now()};await write(h);const b=await next(stream,null),result=(await call('/api/travel',b)).j;assert.equal(result.di.z,PLD.nam);assert.equal(result.nv.pld,undefined);assert.equal(result.nv.gold,10000);const saved=await read();await call('/api/travel',b);assert.deepEqual(await read(),saved);}
  console.log('PASS native three ferry deaths remove trip and revive at paired shore without fare');
  const h=await markDead(),position=movementLanding(PH.bai,...PH.vao),day=new Date().toISOString().slice(0,10);h.viTri=position;h.srv.vt={...position,t:Date.now(),credit:0};h.ph={ngay:day,vao:Date.now()};await write(h);let phBody=await next(stream,null),phBefore=await read();await call('/api/travel',phBody,403);assert.deepEqual(await read(),phBefore);
  await db.prepare('INSERT INTO phong_hoa(user_id,slot,ngay,cap,phi,ket) VALUES(1,0,?,?,?,0)').bind(day,PH.cap,PH.phi).run();await call('/api/travel',phBody);assert.equal((await read()).hero.viTri.z,PH.bai);await markDead();await db.prepare('UPDATE phong_hoa SET ket=1').run();phBody=await next(stream,null);phBefore=await read();await call('/api/travel',phBody,403);assert.deepEqual(await read(),phBefore);
  console.log('PASS native PH requires own active daily enrollment for same-zone revive');
  for(const phe of [0,1]){
    const h=await markDead(),position=movementLanding(TK.bai,...TK.phe[phe].hau.diem[1]);
    h.viTri=position;h.srv.vt={...position,t:Date.now(),credit:0};await write(h);
    await db.prepare('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(1,0,?,42) ON CONFLICT(user_id,slot) DO UPDATE SET phe=excluded.phe').bind(phe).run();
    const b=await next(stream,null),early=await read();await call('/api/travel',{...b,now:Date.now()+60000,waited:9999},409);assert.deepEqual(await read(),early);
    h.srv.chet.luc=Date.now()-9000;await write(h);
    const replies=await Promise.all([call('/api/travel',b),call('/api/travel',b)]);assert.ok(replies.some(r=>r.j.travel.replay));
    const saved=await read(),stats=tinhChiso(saved.hero),target=movementLanding(TK.bai,...TK.phe[phe].hau.diem[0]);
    assert.deepEqual(saved.hero.viTri,target);assert.equal(saved.hero.srv.mau.hp,stats.hpMax);assert.equal(saved.hero.srv.mau.mp,stats.mpMax);
    assert.equal(saved.hero.srv.chet,undefined);assert.equal(saved.hero.npcStates?.[441],undefined);assert.equal(saved.hero.gold,h.gold);assert.equal(saved.hero.exp,h.exp);
    await call('/api/nhip',{o:0,s:{z:TK.bai,x:1,y:1,hp:0,mp:0},frame:{cid:saved.id,epoch:early.hero.srv.travelEpoch??0}},409);assert.deepEqual(await read(),saved);
    await mf.dispose();mf=start();db=await mf.getD1Database('DB');assert.equal((await call('/api/travel',b)).j.travel.replay,true);assert.deepEqual(await read(),saved);
    const pulse=(await call('/api/nhip',{o:0,s:{z:TK.bai,x:target.x,y:target.y,hp:100,mp:100},frame:{cid:saved.id,epoch:saved.hero.srv.travelEpoch}})).j;
    assert.equal(pulse.character.epoch,saved.hero.srv.travelEpoch);assert.equal((await read()).hero.srv.chet,undefined);
  }
  console.log('PASS native TK both factions: server wait, concurrent one-time full revive, stale pulse fence and persisted replay after real restart');
  {
    const attacker=(await read()).hero;attacker.attr.str=100000;await write(attacker);
    await db.prepare('UPDATE tong_kim SET phe=0 WHERE user_id=1 AND slot=0').run();
    const victim=taoHeroMoi(1,{name:'NativeTarget',sex:'m',series:0}).hero,point=movementLanding(380,...TK.phe[1].hau.diem[0]);
    Object.assign(victim,{lvl:100,viTri:point});victim.srv.vt={...point,t:Date.now(),credit:0};
    const stats=tinhChiso(victim);victim.srv.mau={hp:stats.hpMax,mp:stats.mpMax,t:Date.now()};grantNpcLuck(victim);
    await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,1,?)').bind(JSON.stringify(victim)).run();
    await db.prepare('INSERT INTO tong_kim(user_id,slot,phe,diem) VALUES(1,1,1,0)').run();
    await db.prepare("INSERT INTO tk_tran(bai,bd,han,trang_thai) VALUES(380,datetime('now'),1800,1)").run();
    const targetRow=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=1').first(),sourceRow=await read();
    const packet={t:'tkn',ai:'NativeTarget',ref:'',v:1,frame:{cid:sourceRow.id,epoch:sourceRow.hero.srv.travelEpoch??0},target:{cid:targetRow.id,epoch:victim.srv.travelEpoch??0},attack:{stream,seq:1}};
    const wait=(socket,predicate,send)=>new Promise((resolve,reject)=>{const receive=event=>{const m=JSON.parse(event.data);if(predicate(m)){clearTimeout(timer);socket.removeEventListener('message',receive);resolve(m);}};const timer=setTimeout(()=>{socket.removeEventListener('message',receive);reject(Error('PvP native WS deadline'));},5000);socket.addEventListener('message',receive);send();});
    const join=async slot=>{const response=await mf.dispatchFetch('https://revive.test/api/ws?zone=380',{headers:{Upgrade:'websocket',Cookie:cookie,Origin:'https://revive.test'}});assert.equal(response.status,101);const socket=response.webSocket;socket.accept();await wait(socket,m=>m.t==='tkMo',()=>socket.send(JSON.stringify({t:'vao',o:slot,zone:380})));return socket;};
    let a=await join(0),b=await join(1);
    try{
      const lethal=await wait(b,m=>m.t==='tkt',()=>a.send(JSON.stringify(packet)));assert.equal(lethal.canonical,1);assert.equal(lethal.health.hp,0);assert.ok(lethal.death.id);
      const dead=await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=1').first(),source=await read(),death=JSON.parse(dead.data).srv.chet;
      assert.ok(JSON.parse(dead.data).npcStates[441]);assert.equal((await db.prepare('SELECT ha FROM tk_nguoi WHERE ten=?').bind(attacker.name).first()).ha,1);
      a.close();b.close();const until=Date.now()+5000;
      while((await db.prepare('SELECT COUNT(*) n FROM ws_so WHERE user_id=1').first()).n){if(Date.now()>until)throw Error('PvP native lease cleanup deadline');await new Promise(resolve=>setTimeout(resolve,25));}
      await mf.dispose();mf=start();db=await mf.getD1Database('DB');
      assert.deepEqual(await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=1').first(),dead);assert.deepEqual(await read(),source);
      a=await join(0);b=await join(1);const replay=await wait(b,m=>m.t==='tkt',()=>a.send(JSON.stringify(packet)));
      assert.equal(replay.v,0);assert.equal(replay.health.hp,0);assert.equal(replay.death.id,death.id);
      assert.deepEqual(await db.prepare('SELECT id,data,ver FROM characters WHERE user_id=1 AND slot=1').first(),dead);assert.deepEqual(await read(),source);
      assert.equal((await db.prepare('SELECT ha FROM tk_nguoi WHERE ten=?').bind(attacker.name).first()).ha,1);
      console.log('PASS native committed lethal PvP health death ranking and cursor survive real restart; exact replay is readonly');
    }finally{try{a.close();}catch{}try{b.close();}catch{}}
  }
  await db.prepare('DELETE FROM characters WHERE user_id=1 AND slot=0').run();await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(1,0,?)').bind(JSON.stringify(hero)).run();await call('/api/drink-stream',{o:0});const replacement=await read();await call('/api/travel',body,409);assert.deepEqual(await read(),replacement);
  cookie=(await call('/api/dang-ky',{ten:'reviveother',mk:'local-revive-other'})).cookie.split(';')[0];await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(2,0,?)').bind(JSON.stringify(hero)).run();await call('/api/drink-stream',{o:0});const other=await db.prepare('SELECT data,ver FROM characters WHERE user_id=2 AND slot=0').first();await call('/api/travel',body,409);assert.deepEqual(await db.prepare('SELECT data,ver FROM characters WHERE user_id=2 AND slot=0').first(),other);assert.deepEqual(await read(),replacement);
  console.log('PASS native replacement CID and other authenticated account cannot replay previous owner revive');
  console.log('BUNDLE '+createHash('sha256').update(bundle.outputFiles[0].contents).digest('hex'));
}finally{
  await mf.dispose();const absolute=resolve(temporary);if(dirname(absolute)!==resolve(tmpdir())||!basename(absolute).startsWith('vltk-revive-'))throw Error('unsafe revive fixture cleanup');await rm(absolute,{recursive:true,force:true});
}
