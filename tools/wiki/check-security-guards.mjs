import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const environment=process.argv[2];
if(!['staging','production'].includes(environment))throw Error('Select staging or production');
const origin=environment==='staging'?'https://vltk-web-portal-staging.khoa-vnd92.workers.dev':'https://vltk-web.khoa-vnd92.workers.dev';
const {request}=await import(pathToFileURL(resolve('_round2_lab/node_modules/playwright/index.mjs')).href);
const client=await request.newContext({baseURL:origin}),guest=await request.newContext({baseURL:origin});
const result={complete:false,origin,cases:[]};let step='request-guards';
try{
  for(const [name,path,headers,body,status] of [
    ['missing-origin','/api/portal/admin/posts',{'Content-Type':'application/json'},'{}',403],
    ['null-origin','/api/portal/admin/posts',{Origin:'null','Content-Type':'application/json'},'{}',403],
    ['foreign-origin','/api/portal/admin/posts',{Origin:'https://foreign.invalid','Content-Type':'application/json'},'{}',403],
    ['mime-spoof','/api/dang-nhap',{Origin:origin,'Content-Type':'text/plain; x=application/json'},'{}',415],
    ['login-byte-limit','/api/dang-nhap',{Origin:origin,'Content-Type':'application/json'},JSON.stringify({ten:'x'.repeat(17000),mk:'invalid-fixture'}),413],
    ['register-byte-limit','/api/dang-ky',{Origin:origin,'Content-Type':'application/json'},JSON.stringify({ten:'x'.repeat(17000),mk:'invalid-fixture'}),413],
    ['login-object-only','/api/dang-nhap',{Origin:origin,'Content-Type':'application/json'},'null',400]
  ]){step=name;const r=await guest.post(path,{headers,data:body,maxRedirects:0,timeout:30000});assert.equal(r.status(),status);result.cases.push({name,status});}
  step='owned-actor-login';let identity;try{identity=JSON.parse(readFileSync('backups/portal-wiki/content-actor-'+environment+'.json','utf8'));}catch{throw Error('Private QA identity unavailable');}
  const login=await client.post('/api/dang-nhap',{headers:{Origin:origin},data:{ten:identity.username,mk:identity.password},maxRedirects:0});assert.equal(login.status(),200);
  const me=await client.get('/api/toi',{maxRedirects:0});assert.equal(me.status(),200);const profile=await me.json();assert.equal(profile.admin,false);assert.ok(profile.nv.every(n=>!n),'Owned identity has no characters');
  const state=await client.storageState(),cookie=state.cookies.find(c=>c.name==='phien');assert.ok(cookie);
  step='owned-actor-logout';const logout=await client.post('/api/dang-xuat',{headers:{Origin:origin},data:{},maxRedirects:0});assert.equal(logout.status(),200);
  assert.equal((await client.get('/api/toi',{maxRedirects:0})).status(),401);
  assert.equal((await guest.get('/api/toi',{headers:{Cookie:'phien='+cookie.value},maxRedirects:0})).status(),401);
  result.cases.push({name:step,status:200,oldCookieRejected:true,noCharacterWrites:true});result.complete=true;console.log(JSON.stringify({complete:true,cases:result.cases.length,origin}));
}catch{result.failedStep=step;console.error('Security origin verification failed at '+step);process.exitCode=1;}
finally{await client.dispose();await guest.dispose();writeFileSync('docs/portal-wiki/evidence/'+environment+'-security-guards.json',JSON.stringify(result,null,2)+'\n');}
