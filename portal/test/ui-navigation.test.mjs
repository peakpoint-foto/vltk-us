import test from 'node:test';
import assert from 'node:assert/strict';
import {shell} from '../src/view.js';
import {renderWikiEntry} from '../src/wiki-view.js';
import {cmsPage} from '../src/cms-view.js';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';

test('deep wiki routes retain the active section and skip destination accepts keyboard focus',async()=>{
  const response=shell({title:'Test',body:'Example',path:'/wiki/ban-do/140/duoc-vuong-coc/',wikiEnabled:true});
  const html=await response.text();
  assert.match(html,/<a href="\/wiki\/" aria-current="page">Wiki/);
  assert.match(html,/<main id="main" tabindex="-1">/);
});
test('wiki article contents link only to present, unique accessible sections',()=>{
  const entry=wikiCatalog.entries.find(e=>e.kind==='map'),html=renderWikiEntry(entry,[wikiCatalog.entries.find(e=>e.kind==='monster')]);
  assert.match(html,/aria-label="Mục lục bài tra cứu"/);
  for(const id of ['wiki-facts','wiki-related','wiki-source']){
    assert.match(html,new RegExp('href="#'+id+'"'));
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
  }
  assert.doesNotMatch(html,/href="#wiki-guides"/);
});
test('CMS initially renders Vietnamese statuses before any edit or filtering',()=>{
  const html=cmsPage([{id:1,title:'Bài mẫu',status:'published',revision:1}],'admin');
  assert.match(html,/<span>Đã đăng<\/span>/);
  assert.doesNotMatch(html,/<span>published<\/span>/);
});
