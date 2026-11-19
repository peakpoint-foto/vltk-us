import test from 'node:test';
import assert from 'node:assert/strict';
import {wikiHome,renderWikiEntry} from '../src/wiki-view.js';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {toLegacyCatalog} from '../../backend/src/wiki/legacy.js';
import legacy from '../../backend/src/tra-cuu.json';
test('quick lookup represents every verified group instead of only the first six medicines',()=>{
  const html=wikiHome(wikiCatalog),quick=html.match(/<h2>Tra cứu nhanh<\/h2>([\s\S]+?)<\/section>/)[1];
  for(const name of ['Thuốc','Bản đồ','Quái','Vật phẩm'])assert.ok(quick.includes('<span class="tag">'+name+'</span>'),name);
  assert.equal((quick.match(/<li>/g)||[]).length,6);
});
test('boolean facts are human-readable in wiki and game; monster samples explain their limits',()=>{
  const town=wikiCatalog.entries.find(e=>e.kind==='map'&&e.facts.some(f=>f.value===false));assert.ok(town);
  const html=renderWikiEntry(town);assert.match(html,/<dd>Không<\/dd>/);assert.doesNotMatch(html,/<dd>false<\/dd>/);
  const adapted=toLegacyCatalog(wikiCatalog,legacy),mapped=adapted.nhom.find(g=>g.id==='banDo').muc.find(e=>e.id===town.sourceId);assert.match(mapped.noi.map(b=>b.p).join(' '),/Không/);
  assert.match(renderWikiEntry(wikiCatalog.entries.find(e=>e.kind==='monster')),/cấp 50.*trùm|trùm.*cấp 50/s);
});
test('game adapter retains every legacy ID and appends all newly verified IDs deterministically',()=>{
  const before=JSON.stringify(legacy),a=toLegacyCatalog(wikiCatalog,legacy),b=toLegacyCatalog(wikiCatalog,legacy),kinds={banDo:'map',quai:'monster',thuoc:'medicine',vatPham:'item',huongDan:'guide'};
  for(const group of legacy.nhom){const next=a.nhom.find(g=>g.id===group.id);assert.deepEqual(next.muc.slice(0,group.muc.length).map(m=>m.id),group.muc.map(m=>m.id));assert.equal(new Set(next.muc.map(m=>m.id)).size,next.muc.length);for(const e of wikiCatalog.entries.filter(e=>e.kind===kinds[group.id]))assert.ok(next.muc.some(m=>m.id===e.sourceId),e.key);}
  assert.equal(JSON.stringify(legacy),before);assert.deepEqual(a,b);
});
