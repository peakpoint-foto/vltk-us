// Isolated test-only DO facade: production Phong against real local DO storage.
// Reset replaces the Phong JS instance and stops its timers; no production hooks.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerActivityFixture} from './activity-fixture-intents.mjs';
const modules=process.env.AUDIT_TOOL_MODULES||'C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules';
const require=createRequire(join(resolve(modules),'_vd_audit.cjs'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare'),{build}=require('esbuild');
const root=fileURLToPath(new URL('../',import.meta.url));
const source=`
import {Phong} from './src/phong/index.js';
import {viemDe} from './src/api/viemde.js';
import {chayCoThu} from './src/nguyentu.js';
import {activityFixtureIntent} from './test/activity-fixture-intents.mjs';
let fixtureNow=Date.now();Date.now=()=>fixtureNow;
export class AuditRoom {
  constructor(state,env){this.state=state;this.env=env;this.fail=false;this.resumeStreams=new Map();this.reset();}
  reset(){
    if(this.live)for(const ph of new Set([...this.live.phongVD.values(),...[...(this.live.vdMembers?.values()||[])].map(m=>m.ph)]))if(ph.dangChay)clearInterval(ph.dangChay);
    const storage={get:key=>this.state.storage.get(key),list:(...args)=>this.state.storage.list(...args),transaction:fn=>this.state.storage.transaction(tx=>fn({
      put:async(key,value)=>{await tx.put(key,value);if(this.fail){this.fail=false;throw Error('fixture abort after put');}},delete:key=>tx.delete(key)
    }))};
    this.live=new Phong({storage},this.env);this.sock=null;
  }
  async fetch(request){
    const action=new URL(request.url).pathname,live=this.live;
    if(action==='/vd-ket')return live.fetch(request);
    if(action==='/reset'){this.reset();return Response.json({ok:1});}
    if(action==='/admit'||action==='/admit-b'){
      const uid=action==='/admit-b'?2:1,row=await this.env.DB.prepare('SELECT id FROM characters WHERE user_id=?').bind(uid).first();
      const log=[];this.sock={uid,o:0,characterId:row.id,tk:'runtime'+uid,ten:uid===1?'Actor':'Teammate',chiso:{dmg:[1000,1000]},skills:{},ws:{send:m=>log.push(JSON.parse(m)),close(){}},log};live.socks.add(this.sock);
      await live.vdEvent(()=>live.vaoPhongVD(this.sock,{v:2,stream:this.resumeStreams.get(uid)}));this.resumeStreams.set(uid,this.sock.vdStream);this.sock.seq=live.goiPVD(this.sock.phong,this.sock).ack;fixtureNow=Math.max(fixtureNow,this.sock.phong.bd,this.sock.phong.sinh);return Response.json({id:this.sock.phong.vdId,hp:this.sock.phong.hp.get(this.sock.phong.q[0][0]),messages:log.length,running:!!this.sock.phong.dangChay});
    }
    if(action==='/hit'||action==='/fail-hit'||action==='/replay-hit'){
      const s=this.sock,target=s.phong.q[0];s.log.length=0;if(action==='/fail-hit')this.fail=true;let error='';
      const packet=action==='/replay-hit'?this.lastPacket:{v:2,epoch:s.phong.vdId,stream:s.vdStream,s:(s.seq=(s.seq||0)+1),d:[[target[0],1000]]};this.lastPacket=packet;
      try{await live.vdEvent(()=>live.satThuongVD(s,packet),s.phong);}catch(e){error=e.message;}
      const stored=await this.state.storage.get('vd:r:'+s.phong.vdId);
      return Response.json({error,messages:s.log.length,hp:s.phong.hp.get(target[0]),storedHp:stored.data.hp.find(r=>r[0]===target[0])[1]});
    }
    if(action==='/finish'){await live.vdEvent(()=>{this.sock.phong.dot=12;this.sock.phong.hp=new Map(this.sock.phong.q.map(r=>[r[0],0]));live.tickVD(this.sock.phong);},this.sock.phong);return Response.json({ok:1});}
    return new Response('unknown test action',{status:404});
  }
}
export default {async fetch(request,env){
  if(new URL(request.url).pathname==='/exit'){const body=await activityFixtureIntent(env.DB,1,{o:0,viec:'ra'},'vd');return chayCoThu({env,nd:{id:1},request:new Request('https://fixture',{method:'POST',body:JSON.stringify(body)})},viemDe);}
  return env.PHONG.get(env.PHONG.idFromName('zone-853')).fetch(request);
}};`;
const bundle=await build({stdin:{contents:source,resolveDir:root,sourcefile:'vd-runtime-fixture.js'},bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'vd-audit',modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-01-01',d1Databases:{DB:'vd-local-only'},durableObjects:{PHONG:{className:'AuditRoom',useSQLite:true}}}]}));
try{
  const DB=await mf.getD1Database('DB');
  await DB.exec("CREATE TABLE characters(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER,slot INTEGER,data TEXT,ver INTEGER NOT NULL DEFAULT 0,sua_luc TEXT,UNIQUE(user_id,slot)); CREATE TABLE chan_nt(x INTEGER NOT NULL);");
  for(const uid of [1,2])await DB.prepare('INSERT INTO characters(user_id,slot,data) VALUES(?,0,?)').bind(uid,JSON.stringify({name:uid===1?'Actor':'Teammate',lvl:100,exp:0,gold:1000,bag:[],viTri:{z:853,x:7008,y:912},vd:{dang:{phong:'vd-853-d9',run:'local-runtime'+(uid===1?'':'-b'),bd:Date.now(),han:1800}}})).run();
  for(const uid of [1,2])await registerActivityFixture(DB,uid);
  const call=async path=>{const r=await mf.dispatchFetch('https://fixture.local'+path);assert.equal(r.status,200,await r.clone().text());return r.json();};
  const initial=await call('/admit');assert.equal(initial.messages,1);await call('/reset');const teammate=await call('/admit-b');assert.equal(teammate.id,initial.id);assert.equal(teammate.running,true);const resumed=await call('/admit');assert.equal(resumed.id,initial.id);assert.equal(resumed.hp,initial.hp);
  console.log('PASS real local DO storage restores admitted production room immediately after JS-instance reset');
  const failed=await call('/fail-hit');assert.match(failed.error,/abort after put/);assert.equal(failed.messages,0);assert.equal(failed.hp,initial.hp);assert.equal(failed.storedHp,initial.hp);
  const hit=await call('/replay-hit');assert.equal(hit.hp,initial.hp-1000);assert.equal(hit.storedHp,hit.hp);assert.equal((await call('/replay-hit')).hp,hit.hp);await call('/reset');assert.equal((await call('/admit')).hp,hit.hp);
  console.log('PASS real DO transaction abort after put rolls back RAM/storage/output; accepted damage survives reset');
  const competing=await Promise.all([call('/hit'),call('/hit')]);assert.ok(competing.every(r=>r.error===''));await call('/reset');assert.equal((await call('/admit')).hp,hit.hp-2000);
  console.log('PASS real DO competing scoped damage events serialize without losing either accepted hit');
  await call('/finish');await call('/reset');assert.equal((await call('/exit')).nv.gold,31000);assert.equal((await call('/exit')).nv.gold,31000);
  assert.equal((await DB.prepare('SELECT count(*) n FROM viem_de').first()).n,1);
  console.log('PASS production room result after reset settles through local D1 exactly once');
}finally{await mf.dispose();}
