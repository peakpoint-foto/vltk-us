import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupRef,findLookup} from '../../src/game/lookup-ref.js';
import {HuongDan} from '../../src/game/huongdan.js';
import {Hud} from '../../src/game/hud.js';
import legacy from '../../backend/src/tra-cuu.json';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
import {toLegacyCatalog} from '../../backend/src/wiki/legacy.js';

test('every game lookup item resolves within its own group despite repeated raw IDs',()=>{
  for(const catalog of [legacy,toLegacyCatalog(wikiCatalog,legacy)]){
    const hd=Object.create(HuongDan.prototype);hd.TC=catalog;
    for(const group of catalog.nhom)for(const item of group.muc){
      const [actualGroup,actualItem]=hd.timMuc(lookupRef(group.id,item.id));
      assert.equal(actualGroup,group);assert.equal(actualItem,item);
    }
  }
});
test('legacy callers still resolve unqualified IDs and malformed scoped references fail closed',()=>{
  const catalog=toLegacyCatalog(wikiCatalog,legacy);
  assert.equal(findLookup(catalog,'potion:1')[0].id,'thuoc');
  assert.equal(findLookup(catalog,'37')[0].id,'banDo');
  assert.deepEqual(findLookup(catalog,lookupRef('missing','37')),[null,null]);
  assert.deepEqual(findLookup(catalog,lookupRef('quai','missing')),[null,null]);
  assert.deepEqual(findLookup(null,lookupRef('quai','37')),[null,null]);
});
test('scoped lookup references round-trip punctuation and cannot alias another raw ID',()=>{
  const group={id:'group:"/💠',muc:[{id:'item:"/🗺️'}]},catalog={nhom:[group]};
  const reference=lookupRef(group.id,group.muc[0].id);
  assert.equal(findLookup(catalog,reference)[1],group.muc[0]);
  assert.deepEqual(findLookup(catalog,reference.slice(0,-1)),[null,null]);
});
test('game cursors resolve against the HUD module base (deploy-safe), not the document base',()=>{
  // hud.js: BASE = new URL("../../assets/ui/hud/", import.meta.url) — sửa B1 18/11 để /play không 404.
  const previousDocument=globalThis.document;
  globalThis.document={baseURI:'https://game.test/play/'};
  try{
    const base=new URL('../../assets/ui/hud/',new URL('../../src/game/hud.js',import.meta.url));
    const css=Hud.prototype.cursorCss.call({M:{cursors:[{file:'cursor/0.png',hx:0,hy:0}]}},0);
    assert.ok(css.includes(new URL('cursor/0.png',base).href),css);
    assert.ok(!css.includes('/play/assets/'),'không được quay lại đường dẫn theo trang /play');
  }finally{globalThis.document=previousDocument;}
});
test('mobile selection remains the active item when switching back to desktop',()=>{
  const hd=Object.create(HuongDan.prototype),reference=lookupRef('quai','37');
  Object.assign(hd,{TC:toLegacyCatalog(wikiCatalog,legacy),tab:1,muc:{1:lookupRef('banDo','37')},api:{P:{audio:{ui(){}}}},dt:{querySelector:()=>({scrollTop:0})},veDt(){}});
  hd._bamDt({target:{closest:()=>({dataset:{muc:reference}})}});
  assert.equal(hd.timMuc(hd.muc[1])[1].ten,'Hắc Diệp Hầu');
});
