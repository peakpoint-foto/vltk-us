import {join} from 'node:path';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root)),hash=b=>createHash('sha256').update(b).digest('hex');
const historical=JSON.parse(read('docs/AUDIT-ONLINE-20261113-2237/xa-phu-source.json'));
const source=JSON.parse(read('docs/FINAL-INTEGRATION-20261114/group3-carriage-source.json'));
for(const [id,rows] of Object.entries(historical.maps))assert.deepEqual(source.maps[id],rows,'native carriage extraction unchanged in existing town '+id);
assert.deepEqual(Object.keys(source.maps).filter(id=>!Object.hasOwn(historical.maps,id)).sort(),['100','162','80']);
for(const [path,expected] of Object.entries(source.sources)){
  const actual=path==='maps.pak'?'../server clone/server1/pak/maps.pak':path==='maps.pak.txt'?'../server clone/server1/pak/maps.pak.txt':path==='npcs.txt'?'../server clone/server1/settings/npcs.txt':path;
  assert.equal(hash(read(actual)),expected,'source drift '+path);
}
const known=JSON.parse(read('assets/data/mapnpcs.json')),sprites=JSON.parse(read('assets/web/npc/npc.json'));
for(const id of ['37','53']){
  const old=known.maps[id].talk.filter(n=>/车夫/.test(n.script||''));assert.equal(source.maps[id].length,old.length);
  for(const npc of old)assert.ok(source.maps[id].some(raw=>['tpl','res','x','y','script'].every(key=>raw[key]===npc[key])),'known NPC mismatch '+id);
}
for(const npc of Object.values(source.maps).flat()){
  const resource=sprites.types[npc.res];assert.ok(resource,'missing NPC resource '+npc.res);
  const file=resource.acts.stand1.file;assert.ok(sprites.files[file]);assert.ok(existsSync(new URL('assets/web/npc/'+file,root))||(process.env.JX_STATIC_PAYLOAD&&existsSync(join(process.env.JX_STATIC_PAYLOAD,'assets/web/npc',file))),'missing stand sprite in candidate and pinned payload '+file);
}
assert.equal(source.maps['1'].length+source.maps['11'].length+source.maps['78'].length,12);
const lamAn=JSON.parse(read('docs/AUDIT-ONLINE-20261113-2237/xa-phu-lam-an-source.json'));
for(const [path,expected] of Object.entries(lamAn.sources))assert.equal(createHash('sha256').update(readFileSync(new URL(path,root))).digest('hex'),expected,'Lam An original dialogue source drift '+path);
console.log('PASS original PACK/index/template/parser and Lam An Lua hashes, known-carriage parity and all emitted stand resources');
