import test from 'node:test';
import assert from 'node:assert/strict';
import {sameOriginWrite,readJsonObject,JSON_BODY_MAX_BYTES,JSON_BODY_MAX_CHARS} from '../src/request-policy.js';
const origin='https://portal.test';
const request=(headers={},path='/api/portal/admin/posts',body='{}')=>new Request(origin+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body});
test('portal writes require an exact Origin or same-origin Fetch Metadata',()=>{
  for(const path of ['/api/portal/password','/api/portal/admin/posts','/api/portal/admin/upload']){
    assert.equal(sameOriginWrite(request({},path)).status,403);
    for(const source of ['null','','https://evil.test','https://portal.test.evil.test'])assert.equal(sameOriginWrite(request({Origin:source},path)).status,403);
    for(const site of ['cross-site','same-site','none'])assert.equal(sameOriginWrite(request({'Sec-Fetch-Site':site},path)).status,403);
    assert.equal(sameOriginWrite(request({'Sec-Fetch-Site':'same-origin'},path)),null);
    assert.equal(sameOriginWrite(request({Origin:origin},path)),null);
  }
  assert.equal(sameOriginWrite(request({Origin:origin,'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal(sameOriginWrite(new Request(origin+'/wiki/')),null);
});
test('media types match their essence, not a parameter or substring; game JSON stays compatible',()=>{
  for(const type of ['text/plain; x=application/json','application/json-spoof','text/plain','application/x-www-form-urlencoded','multipart/form-datax'])assert.equal(sameOriginWrite(request({Origin:origin,'Content-Type':type})).status,415);
  for(const type of ['application/json','Application/JSON; charset=UTF-8'])assert.equal(sameOriginWrite(request({Origin:origin,'Content-Type':type})),null);
  assert.equal(sameOriginWrite(request({Origin:origin,'Content-Type':'multipart/form-data; boundary=fixture'},'/api/portal/admin/upload')),null);
  assert.equal(sameOriginWrite(request({Origin:origin,'Content-Type':'multipart/form-data; boundary=fixture'})).status,415);
  for(const path of ['/api/nhip','/api/dang-nhap','/api/dang-ky']){
    assert.equal(sameOriginWrite(request({},path)),null,'legacy non-browser JSON contract');
    assert.equal(sameOriginWrite(request({'Content-Type':'text/plain; x=application/json'},path)).status,415);
  }
});
test('bounded JSON accepts a full Vietnamese article and rejects non-object roots',async()=>{
  const body={content:'ượ'.repeat(50000)};assert.deepEqual(await readJsonObject(request({Origin:origin},undefined,JSON.stringify(body))),body);
  for(const raw of ['null','[]','"string"','2','true','{broken'])await assert.rejects(readJsonObject(request({},undefined,raw)),e=>e.status===400&&!e.message.includes(raw));
  await assert.rejects(readJsonObject(request({'Content-Type':'text/plain; x=application/json'})),e=>e.status===415);
});
test('JSON reader cancels oversized streams without Content-Length and on declared oversize',async()=>{
  let pulls=0,cancelled=false;const body=new ReadableStream({pull(c){pulls++;c.enqueue(new Uint8Array(64*1024));},cancel(){cancelled=true;}},{highWaterMark:0});
  await assert.rejects(readJsonObject(new Request(origin,{method:'POST',headers:{'Content-Type':'application/json'},body,duplex:'half'})),e=>e.status===413);assert.equal(cancelled,true);assert.ok(pulls<=Math.floor(JSON_BODY_MAX_BYTES/(64*1024))+1);
  let earlyCancelled=false;const early=new ReadableStream({cancel(){earlyCancelled=true;}});
  await assert.rejects(readJsonObject(new Request(origin,{method:'POST',headers:{'Content-Type':'application/json','Content-Length':String(JSON_BODY_MAX_BYTES+1)},body:early,duplex:'half'})),e=>e.status===413);assert.equal(earlyCancelled,true);
  await assert.rejects(readJsonObject(request({},undefined,JSON.stringify({content:'x'.repeat(JSON_BODY_MAX_CHARS)}))),e=>e.status===413);
});
test('bad length, encoding and read failures produce controlled errors without input details',async()=>{
  await assert.rejects(readJsonObject(request({'Content-Length':'-1'})),e=>e.status===400);
  await assert.rejects(readJsonObject(new Request(origin,{method:'POST',headers:{'Content-Type':'application/json'},body:new Uint8Array([0xc3,0x28])})),e=>e.status===400);
  const body=new ReadableStream({start(c){c.error(new Error('private upstream body details'));}});
  await assert.rejects(readJsonObject(new Request(origin,{method:'POST',headers:{'Content-Type':'application/json'},body,duplex:'half'})),e=>e.status===400&&!e.message.includes('private'));
});
