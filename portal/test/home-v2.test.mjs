import test from 'node:test';
import assert from 'node:assert/strict';
import {portalHome} from '../src/home-view.js';
import {home,DEFAULTS} from '../src/view.js';
const options={wikiEnabled:true,schedule:{source:'unavailable',items:[]}};
test('homepage balances newcomers and returning players before character gallery',()=>{
  const html=portalHome(DEFAULTS,[],options);
  assert.ok(html.indexOf('data-home-search')<html.indexOf('data-character-gallery'));
  assert.ok(html.includes('href="/play/"'));assert.ok(html.includes('href="/huong-dan/"'));
  assert.match(html,/Mới nhập giang hồ/);assert.match(html,/Hoạt động sắp tới/);
  assert.doesNotMatch(html,/Chưa đọc được|đang diễn ra|Chưa đăng nhập/);
  assert.equal((html.match(/<img[^>]*\ssrc="\/portal\/public\/characters\//g)||[]).length,2);
});
test('wiki links disappear when disabled; unverified schedules never look configured',()=>{
  const html=portalHome(DEFAULTS,[],{wikiEnabled:false,schedule:{source:'default',items:[{name:'Sự kiện',hours:'20:00',enabled:true,nextStart:'2026-11-14T13:00:00Z'}]}});
  assert.doesNotMatch(html,/href="\/wiki|action="\/wiki/);
  assert.doesNotMatch(html,/20:00/);assert.match(html,/Xem hướng dẫn hoạt động/);
});
test('content escapes user input and old homepage remains selectable',()=>{
  const html=portalHome({...DEFAULTS,announcement:'<script>alert(1)</script>'},[],options);
  assert.doesNotMatch(html,/<script>alert/);
  assert.doesNotMatch(home(DEFAULTS,[]),/data-home-search/);
  assert.match(home(DEFAULTS,[],{v2:true,...options}),/data-home-search/);
});
test('news section does not present guides as announcements; schedules are ordered',()=>{
  const html=portalHome(DEFAULTS,[{type:'guide',title:'Not a news item'}],{wikiEnabled:true,schedule:{source:'configured',items:[{name:'Late event',nextStart:'2026-11-15T10:00:00Z',enabled:true},{name:'Early event',nextStart:'2026-11-14T10:00:00Z',enabled:true},{name:'Disabled event',nextStart:'2026-11-14T09:00:00Z',enabled:false}]}});
  assert.doesNotMatch(html,/Not a news item|Disabled event/);
  assert.ok(html.indexOf('Early event')<html.indexOf('Late event'));
});
