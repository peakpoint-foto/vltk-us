import assert from 'node:assert/strict';
import {SAN_NHIM as Server} from '../src/phong/san-nhim.js';

// Net registers a pagehide listener at module load; this contract test does not
// start a browser session or use the network.
const hadListener = Object.hasOwn(globalThis, 'addEventListener');
const previousListener = globalThis.addEventListener;
globalThis.addEventListener = () => {};
let Client;
try {
  ({SanNhim: Client} = await import('../../src/game/sannhim.js'));
} finally {
  if (hadListener) globalThis.addEventListener = previousListener;
  else delete globalThis.addEventListener;
}

const actor = (u, mau, ai = '') => ({
  u, bai: 37, x: 100 + u, y: 200, he: 0, mau, mauMax: 100,
  nhan: new Map([['qa', 20]]), ai,
});
const fixture = () => ({
  snh: {
    u: 7, v: 4, ket: 0, dem: 2, het: Date.now() + 60_000, seq: 4,
    ds: new Map([
      [1, actor(1, 80)],
      [2, actor(2, 0, 'other')],
      [3, actor(3, 0)],
      [4, actor(4, 25, 'captured')],
    ]),
  },
  snCho: new Map([['qa', {_grants: [{id: 'existing-receipt'}]}]]),
});
const quota = (dem = 2) => Object.freeze({
  dem, toiDa: 3, ngay: 20261114, doiSoat: false,
});
const actorState = ph => JSON.stringify([...ph.snh.ds].map(([id, m]) =>
  [id, {...m, nhan: [...m.nhan]}]));
let passed = 0, failed = 0;
function test(name, run) {
  try { run(); passed++; console.log('PASS', name); }
  catch (error) { failed++; console.error('FAIL', name, error.message); }
}

test('snapshot counts actual wave actors and excludes captured or zero-HP actors', () => {
  const view = Server.bao(fixture(), 'qa', quota());
  assert.equal(view.so, 4);
  assert.equal(view.con, 1);
  assert.equal(view.ds.length, 4, 'captured actors remain in the wave snapshot');
});

test('an empty ended wave exposes numeric zero counts', () => {
  const ph = fixture(); ph.snh.ket = 1; ph.snh.ds.clear();
  const view = Server.bao(ph, 'qa', quota());
  assert.equal(view.so, 0);
  assert.equal(view.con, 0);
  assert.equal(view.ket, 1);
});

test('projection preserves actor state receipts and per-account daily quota', () => {
  const ph = fixture(), beforeActors = actorState(ph);
  const beforeReceipts = structuredClone(ph.snCho), version = ph.snh.v;
  const first = Server.bao(ph, 'qa', quota(1));
  const second = Server.bao(ph, 'other', quota(3));
  assert.deepEqual([first.dem, first.toiDa], [1, 3]);
  assert.deepEqual([second.dem, second.toiDa], [3, 3]);
  assert.equal(actorState(ph), beforeActors);
  assert.deepEqual(ph.snCho, beforeReceipts);
  assert.equal(ph.snh.v, version + 2, 'retain the existing snapshot version contract');
});

test('real client renderer receives numeric wave counts separate from daily quota', () => {
  const state = Server.bao(fixture(), 'qa', quota());
  const view = {
    s: state, w: {zone: {id: 37}}, du: Client.du,
    el: {dataset: {}, style: {}, classList: {toggle() {}}},
  };
  Client.ve.call(view);
  assert.doesNotMatch(view.el.innerHTML, /undefined|NaN/);
  assert.match(view.el.innerHTML, /còn 1\/4 con/);
  assert.match(view.el.innerHTML, /hôm nay 2\/3/);
});

test('capturing the final living actor changes remaining count without shrinking total', () => {
  const ph = fixture(), before = Server.bao(ph, 'qa', quota());
  ph.snh.ds.get(1).mau = 0; ph.snh.ds.get(1).ai = 'qa'; ph.snh.ket = 1;
  const after = Server.bao(ph, 'qa', quota(3));
  assert.equal(before.con, 1);
  assert.equal(after.con, 0);
  assert.equal(after.so, 4);
  assert.equal(after.ds.length, 4);
});

console.log(`${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
