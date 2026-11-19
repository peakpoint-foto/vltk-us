import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSearch,searchCatalog} from '../../backend/src/wiki/search.js';
const entries=[{key:'item:2',kind:'item',name:'Thổ địa phù',aliases:['bùa về thành'],summary:'Di chuyển'},{key:'item:1',kind:'item',name:'Đường Môn',aliases:[],summary:'Thổ địa phù'}];
test('Vietnamese normalization and deterministic name-before-description ranking',()=>{
  assert.equal(normalizeSearch('  ĐƯỜNG   MÔN '),'duong mon');
  assert.equal(searchCatalog({entries},{q:'tho dia phu',page:1}).items[0].key,'item:2');
  assert.equal(searchCatalog({entries},{q:'bua ve thanh',page:1}).items.length,1);
});
test('search limits input, pagination and groups; empty query lists entries',()=>{
  for(const params of [{q:'x'.repeat(121)},{page:0},{page:1.5},{page:1,kind:'admin'},{pageSize:100}])assert.throws(()=>searchCatalog({entries},params),/Tìm kiếm/);
  assert.equal(searchCatalog({entries},{q:'',page:1}).total,2);
  assert.equal(searchCatalog({entries},{q:'',page:2}).items.length,0);
});
