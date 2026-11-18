import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';

const request = path => new Request('https://local.invalid'+path, {method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
const noDB = {prepare(){throw Error('database reached before realm gate');}};
test('missing realm closes economic API before any database mutation', async () => {
  const r=await worker.fetch(request('/api/do'),{DB:noDB});
  assert.equal(r.status,503);
  assert.equal((await r.json()).code,'realm-config');
});
test('unreviewed activity cannot be reopened by omitted feature flags or client realm', async () => {
  for (const REALM_ID of ['ctc','phlt']) {
    const r=await worker.fetch(request('/api/npc-vang?realm=ctc'),{REALM_ID,DB:noDB});
    assert.equal(r.status,503);
    assert.equal((await r.json()).code,'activity-disabled');
  }
});
test('both WebSocket aliases require a valid server realm before touching rooms', async () => {
  for (const path of ['/ws','/api/ws']) {
    const r=await worker.fetch(new Request('https://local.invalid'+path,{headers:{Upgrade:'websocket'}}),{});
    assert.equal(r.status,503);
  }
});
test('portal password and administration retain their own authentication gate', async () => {
  for (const path of ['/api/portal/password','/api/portal/admin/settings']) {
    const r=await worker.fetch(new Request('https://local.invalid'+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://local.invalid'},body:'{}'}),{REALM_ID:'ctc',DB:noDB});
    assert.equal(r.status,401);
  }
});
