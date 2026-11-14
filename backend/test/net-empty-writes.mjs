import assert from 'node:assert/strict';
globalThis.addEventListener=()=>{};
const {Net}=await import('../../src/game/net.js');
let passed=0,failed=0;
for(const [method,path,writes]of [['DELETE','nv/0',true],['POST','dang-xuat',true],['PUT','fixture',true],['GET','toi',false]]){
  let packet;globalThis.fetch=async(url,options)=>{packet={url,...options};return Response.json({ok:true});};
  try{await Net.call(method,path);assert.equal(packet.method,method);assert.equal(packet.body,undefined);assert.equal(packet.headers?.['Content-Type'],writes?'application/json':undefined);passed++;console.log('PASS bodyless '+method+' '+path+' has appropriate content type');}catch(e){failed++;console.error('FAIL '+method,e.stack);}
}
console.log(`${passed} empty write protocol checks passed; ${failed} failed`);process.exitCode=failed?1:0;
