import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const modules = process.env.AUDIT_TOOL_MODULES;
if (!modules) throw Error('Set AUDIT_TOOL_MODULES');
const require = createRequire(resolve(modules, '_audit.cjs'));
const WebSocket=require('ws');
const base='https://vltk-web-staging.khoa-vnd92.workers.dev';
const account='qa'+randomBytes(6).toString('hex');
const password=randomBytes(24).toString('hex');
const wrangler = require.resolve(resolve(modules, 'wrangler', 'bin', 'wrangler.js'));
if (process.argv.includes('--check-tools')) {
  assert.equal(typeof WebSocket, 'function');
  console.log('PASS staging QA: ws and Wrangler resolved');
  process.exit(0);
}
let cookie='',ws,created=false,failure;
async function call(path,body,method='POST'){
  const r=await fetch(base+path,{method,signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json',Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json();assert.equal(r.status,200,`${path} status ${r.status} ${JSON.stringify(data)}`);
  return {r,data};
}
function sql(command){return execFileSync(process.execPath,[wrangler,'d1','execute','DB','--remote','--config','backend/wrangler.staging.toml','--command',command],{encoding:'utf8',windowsHide:true,timeout:60000});}
function nextState(){return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{ws.off('message',listener);reject(Error('QC timeout'));},15000);
 const listener=raw=>{const m=JSON.parse(raw);if(m.t==='qc'){clearTimeout(timer);ws.off('message',listener);resolve(m.p);}};
 ws.on('message',listener);
});}
async function send(message){const reply=nextState();ws.send(JSON.stringify(message));return reply;}
try{
 const registered=await call('/api/dang-ky',{ten:account,mk:password});cookie=registered.r.headers.get('set-cookie').split(';')[0];
 await call('/api/nv/0',{hero:{name:'Q'+randomBytes(5).toString('hex'),series:0,sex:'m'}});created=true;
 sql(`UPDATE characters SET data=json_set(data,'$.viTri',json('{"z":319,"x":100,"y":100}'),'$.attr.str',100000000,'$.lvl',75) WHERE user_id=(SELECT id FROM users WHERE ten='${account}') AND slot=0`);
 ws=new WebSocket(base.replace('https:','wss:')+'/api/ws?zone=319',{handshakeTimeout:15000,headers:{Cookie:cookie,Origin:base}});
 await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});
 ws.send(JSON.stringify({t:'vao',o:0,zone:319}));const initial=await send({t:'qcVao'});
 assert.ok(initial.chu,'missing owner');
 const owner=(await call('/api/toi',undefined,'GET')).data.nv[0].name;
 assert.equal(initial.chu,owner,'staging QC room already has another active owner');
 const before=new Set(initial.q.map(r=>r[0]));
 const spawned=await send({t:'qcSinh',ds:[[588,1,0,1,100,100,0,0]]});
 const mob=spawned.q.find(r=>!before.has(r[0]));assert.ok(mob);assert.equal(mob[2],75);assert.ok(mob[4]>1);
 const killed=await send({t:'qcd',d:[[mob[0],1],[mob[0],1]]});assert.ok(!killed.q.some(r=>r[0]===mob[0]));
 const pulse=()=>call('/api/nhip',{o:0,s:{z:319,x:100,y:100}});
 await pulse();const first=(await call('/api/toi',undefined,'GET')).data.nv[0].exp;assert.ok(first>0);
 await pulse();const second=(await call('/api/toi',undefined,'GET')).data.nv[0].exp;assert.equal(second,first);
 const saved=(await call('/api/toi',undefined,'GET')).data.nv[0];
 await call('/api/nv/0',{hero:{...saved,viTri:{z:11,x:999,y:999}}},'PUT');
 assert.equal((await call('/api/toi',undefined,'GET')).data.nv[0].viTri.z,319);
 console.log(JSON.stringify({passed:true,account,mob:mob[0],exp:first,checks:['authenticated WS','server spawn stats','duplicate kill','EXP once across two pulses','PUT location preserved']}));
}catch(error){failure=error;}finally{
 ws?.terminate();
 const errors=[];
 if(created){
  try{await call('/api/nhip',{o:0,s:{z:319,x:100,y:100}});}catch(error){errors.push(error);}
  try{
   await call('/api/nv/0',undefined,'DELETE');
   console.log('PASS removed own staging test character');
  }catch(error){errors.push(error);}
 }
 if(cookie){try{await call('/api/dang-xuat',{});}catch(error){errors.push(error);}}
 if(failure)errors.unshift(failure);
 if(errors.length)throw new AggregateError(errors,'Staging test or cleanup failed');
}
