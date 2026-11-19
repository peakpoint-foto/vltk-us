import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../backend/src/portal-staging-entry.js';
const origin='https://stage.test';
test('portal staging permits the read-only game selector but never gameplay writes or sockets',async()=>{
  const env={ASSETS:{fetch:async()=>new Response('<html><head></head><body>Game</body></html>')}};
  for(const [path,method] of [['/api/nhip','POST'],['/api/nv/0','POST'],['/api/toi','POST'],['/api/tai-nguyen','POST'],['/api/ws','GET'],['/ws','GET'],['/play/','POST']])assert.equal((await worker.fetch(new Request(origin+path,{method}),env)).status,503);
  const play=await worker.fetch(new Request(origin+'/play/'),env);assert.equal(play.status,200);assert.match(await play.text(),/<base href="\/">/);
  assert.equal((await worker.fetch(new Request(origin+'/api/tai-nguyen'),env)).status,200);
  assert.equal((await worker.fetch(new Request(origin+'/api/toi'),env)).status,401);
});
test('staging can exercise shared lookup reads without allowing unauthenticated access or writes',async()=>{
  const env={PORTAL_WIKI_SHARED_CLIENT_ENABLED:'1'};
  assert.equal((await worker.fetch(new Request(origin+'/api/tra-cuu'),env)).status,401);
  assert.equal((await worker.fetch(new Request(origin+'/api/tra-cuu',{method:'POST'}),env)).status,503);
});
