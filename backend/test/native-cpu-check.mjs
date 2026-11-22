import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {startNativeCpu,summarizeCpu} from './native-cpu-profile.mjs';
const recursive=summarizeCpu({startTime:0,endTime:100,nodes:[{id:1,callFrame:{functionName:'root',url:'',lineNumber:0},children:[2]},{id:2,callFrame:{functionName:'recur',url:'a.js',lineNumber:1},children:[3]},{id:3,callFrame:{functionName:'recur',url:'a.js',lineNumber:1}}],samples:[3],timeDeltas:[100]});
assert.equal(recursive.inclusive.find(r=>r.name==='recur').inclusiveUs,100);
assert.equal(recursive.self.find(r=>r.name==='recur').selfUs,100);
const server=createServer((request,response)=>{response.writeHead(request.url==='/json'?200:500);response.write('[');});
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  await assert.rejects(startNativeCpu({getInspectorURL:async()=>new URL('ws://127.0.0.1:'+server.address().port)},'blocked'),error=>['TimeoutError','AbortError'].includes(error.name));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
const require=createRequire(join(resolve(process.env.AUDIT_TOOL_MODULES),'_cpu.cjs'));
const {Miniflare}=require('miniflare');
const {convertV4MiniflareOptions}=await import('./miniflare-runtime.mjs');
const mf=new Miniflare(convertV4MiniflareOptions({cf:false,port:0,inspectorPort:0,workers:[{name:'cpu-check',modules:true,script:'function burn(){let x=0;for(let i=0;i<3000000;i++)x+=Math.sqrt(i);return x;}export default{fetch(){return new Response(String(burn()));}}',compatibilityDate:'2026-01-01'}]}));
let cpu;
try{await mf.ready;cpu=await startNativeCpu(mf,'cpu-check');for(let i=0;i<4;i++)await(await mf.dispatchFetch('https://cpu.test')).arrayBuffer();const profile=await cpu.stop(),summary=summarizeCpu(profile);assert.ok(summary.samples>0);assert.ok(profile.nodes.some(n=>n.callFrame.functionName==='burn'));assert.ok(summary.self.some(r=>r.selfUs>0));console.log('PASS native profiler enable/start/stop, worker samples and CPU summary');}finally{await cpu?.stop();await mf.dispose();}
