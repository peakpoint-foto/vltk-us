import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const environment=process.argv[2];if(!['staging','production'].includes(environment))throw Error('Select staging or production');
const phase=process.argv[3]||'cache';if(!['cache','seo','ui','client'].includes(phase))throw Error('Select cache or seo evidence');
const origin=environment==='staging'?'https://vltk-web-portal-staging.khoa-vnd92.workers.dev':'https://vltk-web.khoa-vnd92.workers.dev';
const result={complete:false,origin,reads:[]};let step='warm-cache';
async function get(path,headers={}){for(let attempt=0;attempt<3;attempt++)try{const start=performance.now(),response=await fetch(origin+path,{headers,redirect:'manual',signal:AbortSignal.timeout(15000)});result.reads.push({path,status:response.status,cache:response.headers.get('x-portal-cache'),ms:Math.round(performance.now()-start),colo:response.headers.get('cf-ray')?.split('-').at(-1)});return response;}catch{if(attempt===2)throw Error('Read unavailable');}}
try{
  let hit;for(let attempt=0;attempt<6;attempt++){const response=await get('/wiki/');assert.equal(response.status,200);await response.text();if(response.headers.get('x-portal-cache')==='HIT'){hit=response;break;}await new Promise(done=>setTimeout(done,400));}
  assert.ok(hit);assert.equal(hit.headers.get('set-cookie'),null);assert.match(hit.headers.get('cache-control'),/no-store/);assert.match(hit.headers.get('vary'),/Cookie/);
  step='html-conditional';const same=await get('/wiki/',{'If-None-Match':hit.headers.get('etag')});assert.equal(same.status,304);assert.equal(await same.text(),'');
  step='cookie-bypass';const privateResponse=await get('/wiki/',{Cookie:'cache-probe=1'});assert.equal(privateResponse.status,200);assert.equal(privateResponse.headers.get('x-portal-cache'),'BYPASS');assert.match(privateResponse.headers.get('cache-control'),/private.*no-store/);await privateResponse.text();
  step='query-bypass';const query=await get('/wiki/?cache-probe=1');assert.equal(query.status,200);assert.equal(query.headers.get('x-portal-cache'),'BYPASS');await query.text();result.complete=true;
}catch{result.failedStep=step;console.error('Public cache check failed at '+step);process.exitCode=1;}
finally{writeFileSync('docs/portal-wiki/evidence/'+environment+'-'+phase+'-public.json',JSON.stringify(result,null,2)+'\n');}
if(result.complete)console.log(JSON.stringify({complete:true,origin,reads:result.reads.length}));
