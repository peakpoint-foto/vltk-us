import assert from 'node:assert/strict';
let passed=0,failed=0;
const test=async(name,fn)=>{try{await fn();passed++;console.log('PASS '+name);}catch(error){failed++;console.log('FAIL '+name+': '+error.message);}};
const api=()=>import('../src/pve-native-distance.js');
const pos=(index=1)=>({index,subworld:0,regionIndex:0,mapX:0,mapY:0,offX:0,offY:0});
const world=()=>({id:0,cellWidth:32,cellHeight:32,regionCount:2,regions:[{regionId:0},{regionId:0x00010001}]});
await test('same-region offset subtraction precedes signed shift and is asymmetric',async()=>{
 const {nativeNpcDistanceSquare:d}=await api(),a=pos(),b=pos(2),w=world();b.offX=1;assert.equal(d(a,b,w,2000),1);assert.equal(d(b,a,w,2000),0);a.offY=-1;b.offY=2047;assert.equal(d(a,b,w,2000),5);
});
await test('same region uses cell dimensions without region row lookup',async()=>{
 const {nativeNpcDistanceSquare:d}=await api(),a=pos(),b=pos(2);a.regionIndex=b.regionIndex=5;a.mapX=3;b.mapX=1;a.mapY=2;assert.equal(d(a,b,{id:0,cellWidth:32,cellHeight:16},2000),5120);
});
await test('cross-region distance uses packed unsigned region IDs and16x32 cells',async()=>{
 const {nativeNpcDistanceSquare:d}=await api(),a=pos(),b=pos(2),w=world();b.regionIndex=1;assert.equal(d(a,b,w,2000),1310720);w.regions[0].regionId=0xffffffff;w.regions[1].regionId=0xfffefffe;assert.equal(d(a,b,w,2000),1310720);a.mapX=1;b.mapY=1;a.offX=-1;assert.equal(d(a,b,w,2000),543**2+992**2);
});
await test('native CalcExp radius is strict below1024 unlike team sharing boundary',async()=>{
 const {nativeNpcDistanceSquare:d}=await api(),a=pos(),b=pos(2),w=world();b.mapX=32;assert.equal(d(a,b,w,2000),1048576);b.offX=-1024;assert.equal(d(a,b,w,2000),1046529);
});
await test('invalid native indices subworlds and negative regions return sentinel',async()=>{
 const {nativeNpcDistanceSquare:d}=await api();for(const index of [-1,0,2000,2147483647]){const a=pos(index);assert.equal(d(a,pos(2),null,2000),-1);assert.equal(d(pos(2),a,null,2000),-1);}const a=pos(),b=pos(2);b.subworld=1;assert.equal(d(a,b,null,2000),-1);b.subworld=0;b.regionIndex=-1;assert.equal(d(a,b,null,2000),-1);
});
await test('overflow sign is native branch-specific and positive wrap remains visible',async()=>{
 const {nativeNpcDistanceSquare:d}=await api(),a=pos(),b=pos(2),w=world();b.mapX=1563;assert.equal(d(a,b,w,2000),-1793367040);b.regionIndex=1;w.regions[1].regionId=0;assert.equal(d(a,b,w,2000),-1);b.mapX=2048;assert.equal(d(a,b,w,2000),0);
});
await test('missing runtime bounds malformed words and absent cross-region context fail explicitly',async()=>{
 const {nativeNpcDistanceSquare:d}=await api(),a=pos(),b=pos(2),w=world();for(const bound of [undefined,0,-1,1.5,2147483648])assert.throws(()=>d(a,b,w,bound));for(const field of ['index','subworld','regionIndex','mapX','mapY','offX','offY']){const bad={...a,[field]:0.5};assert.throws(()=>d(bad,b,w,2000));}assert.throws(()=>d(a,b,{...w,id:1},2000));b.regionIndex=1;assert.throws(()=>d(a,b,{...w,regions:[]},2000));assert.throws(()=>d(a,b,{...w,regionCount:1},2000));assert.throws(()=>d(a,b,{...w,regions:[w.regions[0],{regionId:-1}]},2000));
});
await test('independent wide integer instruction model matches12000 deterministic cases',async()=>{
 const {nativeNpcDistanceSquare:d}=await api();let seed=0x619d25;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed;};const signed=n=>BigInt.asIntN(32,n),mul=(a,b)=>signed(a*b);
 for(let i=0;i<12000;i++){
  const a=pos(),b=pos(2),w=world();a.regionIndex=0;b.regionIndex=i%2;
  for(const p of [a,b])for(const field of ['mapX','mapY','offX','offY'])p[field]=next();w.cellWidth=next();w.cellHeight=next();w.regions[0].regionId=next()>>>0;w.regions[1].regionId=next()>>>0;
  const before=structuredClone({a,b,w});let dx=signed(BigInt(a.mapX)-BigInt(b.mapX)),dy=signed(BigInt(a.mapY)-BigInt(b.mapY));
  if(b.regionIndex!==a.regionIndex){const x=BigInt(w.regions[0].regionId&65535)-BigInt(w.regions[1].regionId&65535),y=BigInt(w.regions[0].regionId>>>16)-BigInt(w.regions[1].regionId>>>16);dx=signed(mul(x,16n)+dx);dy=signed(mul(y,32n)+dy);}
  dx=signed(mul(dx,BigInt(w.cellWidth))+(signed(BigInt(a.offX)-BigInt(b.offX))>>10n));dy=signed(mul(dy,BigInt(w.cellHeight))+(signed(BigInt(a.offY)-BigInt(b.offY))>>10n));const raw=signed(mul(dx,dx)+mul(dy,dy));
  assert.equal(d(a,b,w,2000),b.regionIndex!==a.regionIndex&&raw<0n?-1:Number(raw));assert.deepEqual({a,b,w},before);
 }
});
console.log(`${passed} native distance groups passed; ${failed} failed`);process.exitCode=failed?1:0;
