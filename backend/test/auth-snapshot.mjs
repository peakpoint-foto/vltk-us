import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {makeStrictDB} from './strict-db.mjs';
import {ky,nguoiDung} from '../src/util.js';

const db=makeStrictDB(fileURLToPath(new URL('../schema.sql',import.meta.url)));
db.raw.exec(readFileSync(new URL('../../portal/migrations/0001_portal.sql',import.meta.url),'utf8'));
db.raw.prepare('INSERT INTO users(id,ten,muoi,bam,admin) VALUES(1,?,?,?,0)').run('snapshot','fixture','fixture');
const queries=[],prepare=db.prepare;
db.prepare=query=>{
  function wrap(statement){return {...statement,bind:(...values)=>wrap(statement.bind(...values)),first:async(...args)=>{queries.push(query);return statement.first(...args);}};}
  return wrap(prepare(query));
};
const env={REALM_COMPAT:'1',DB:db,SESSION_KEY:'local-auth-snapshot-fixture'};
const NativeDate=Date,now=Date.parse('2026-11-14T00:00:00Z');
globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
const request=token=>new Request('https://auth-snapshot.test/api/nhip',{headers:token?{Cookie:'phien='+token}:{}});
const token=payload=>ky(env,{u:1,t:now+60000,...payload});
const lock=den=>db.raw.prepare('INSERT INTO khoa_tk(user_id,den) VALUES(1,?) ON CONFLICT(user_id) DO UPDATE SET den=excluded.den').run(den);
try{
  const original=await token({});
  const allowed=await nguoiDung(request(original),env);
  assert.deepEqual({...allowed},{id:1,ten:'snapshot',admin:0,phien_version:0});
  db.raw.prepare('UPDATE users SET admin=1 WHERE id=1').run();
  assert.equal((await nguoiDung(request(original),env)).admin,1,'authorization is read again on the next request');
  for(const until of [null,'','2999-01-01 00:00:00']){
    lock(until);assert.equal(await nguoiDung(request(original),env),null,'active locks deny the same signed session');
  }
  for(const until of ['2000-01-01 00:00:00','2026-11-14 00:00:00']){
    lock(until);assert.ok(await nguoiDung(request(original),env),'past and exactly expired locks do not deny');
  }
  lock('2026-11-14 00:00:01');assert.equal(await nguoiDung(request(original),env),null);
  db.raw.prepare('DELETE FROM khoa_tk WHERE user_id=1').run();
  assert.ok(await nguoiDung(request(original),env),'unlock is observed without waiting for a cache');
  db.raw.prepare('INSERT INTO portal_account_versions(user_id,version) VALUES(1,1)').run();
  assert.equal(await nguoiDung(request(original),env),null,'revocation denies a previously accepted cookie');
  const renewed=await token({v:1});assert.ok(await nguoiDung(request(renewed),env));
  lock(null);assert.equal(await nguoiDung(request(renewed),env),null,'new session versions cannot bypass locks');
  db.raw.prepare('DELETE FROM khoa_tk WHERE user_id=1').run();
  assert.equal(await nguoiDung(request(original),env),null,'unlock does not restore an old version');
  assert.ok(await nguoiDung(request(renewed),env));
  assert.equal(await nguoiDung(request(await token({u:999})),env),null);
  for(const invalid of [undefined,'invalid',await token({t:now-1}),await token({u:'1'})]){
    queries.length=0;assert.equal(await nguoiDung(request(invalid),env),null);assert.equal(queries.length,0);
  }
  await assert.rejects(()=>nguoiDung(request(renewed),{...env,DB:{prepare(){throw Error('auth database unavailable');}}}),/auth database unavailable/);
  queries.length=0;
  const final=await nguoiDung(request(renewed),env);
  assert.deepEqual(Object.keys(final).sort(),['admin','id','phien_version','ten']);
  assert.equal(queries.length,1,'session version and account lock must come from one database read');
  console.log('PASS fresh single-snapshot auth, session revocation, locks, expiry boundaries, shape and failure');
}finally{globalThis.Date=NativeDate;db.raw.close();}
