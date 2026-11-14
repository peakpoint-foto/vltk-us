import assert from 'node:assert/strict';
import { TONGKIM } from '../src/phong/tongkim.js';

function fixture() {
  const messages = [], ph = { ket: 0, diem: [0, 0], nguoi: new Map(), tin: [] };
  const member = phe => ({ phe, hp: 900, hpMax: 900, ha: 0, chet: 0 });
  ph.nguoi.set('Attacker', member(0)); ph.nguoi.set('Victim', member(1));
  const attacker = { ten: 'Attacker', uid:1,o:0,characterId:1,zone:380,roomZone:380,tkActor:{uid:1,o:0,cid:1,ver:1,epoch:0,z:380,dead:false},phongTK: ph, chiso: { dmg: [100, 200] }, skills: { 1055: 1 } };
  const victim = { ten: 'Victim', phongTK: ph, ws: { send: raw => messages.push(JSON.parse(raw)) } };
  const room = { ...TONGKIM, env: {}, socks: new Set([attacker, victim]), phatTK() {}, luuDiemTK() {} };
  return { room, ph, attacker, victim, messages };
}
let passed = 0;
function test(name, run) { run(); passed++; console.log('PASS ' + name); }
const packet = { ai: 'Victim', ref:'',frame:{cid:1,epoch:0},v: 1, crit: 0, st: { cg: 999, doc: [999999, 27, 1] } };
for (const [name, setup, change] of [
  ['unlearned skill', () => {}, { ref: '2222' }],
  ['exaggerated damage', () => {}, { v: 999999 }],
  ['missing target', f => f.ph.nguoi.delete('Victim'), {}],
  ['dead target', f => { f.ph.nguoi.get('Victim').chet = 1; }, {}],
  ['missing attacker', f => f.ph.nguoi.delete('Attacker'), {}],
  ['dead attacker', f => { f.ph.nguoi.get('Attacker').chet = 1; }, {}],
  ['same faction', f => { f.ph.nguoi.get('Victim').phe = 0; }, {}],
  ['missing combat stats', f => { delete f.attacker.chiso; }, {}],
  ['exhausted damage budget', f => { f.attacker.gh = { t: Date.now() + 10000, tok: 0 }; }, {}],
  ['ended match', f => { f.ph.ket = 1; }, {}],
]) test('rejected ' + name + ' sends no damage or status effect', () => {
  const f = fixture(); setup(f);
  const before = JSON.stringify([...f.ph.nguoi]);
  f.room.satThuongTK(f.attacker, { ...packet, ...change });
  assert.deepEqual(f.messages, []);
  assert.equal(JSON.stringify([...f.ph.nguoi]), before);
  assert.deepEqual(f.ph.diem, [0, 0]);
});
test('accepted packet forwards server damage, not the client claim', () => {
  const f = fixture(); f.room.satThuongTK(f.attacker, { ...packet, st: null });
  assert.equal(f.ph.nguoi.get('Victim').hp, 750);
  assert.equal(f.messages.length, 1); assert.equal(f.messages[0].v, 150);
  assert.equal(f.messages[0].ai, 'Attacker');
});
test('forwarded damage uses the server cap before receiver absorption', () => {
  const f = fixture(); f.attacker.chiso.dmg = [200000, 200000];
  f.victim.chiso = { sorb: 20, sorbPct: 10 };
  f.ph.nguoi.get('Victim').hp = 200000; f.ph.nguoi.get('Victim').hpMax = 200000;
  f.room.satThuongTK(f.attacker, { ...packet, v: 1, st: null });
  assert.equal(f.messages[0].v, 100000);
  assert.equal(f.ph.nguoi.get('Victim').hp, 200000 - 89982);
});
test('a lethal accepted hit scores once; subsequent corpse hits do not relay', () => {
  const f = fixture(); f.ph.nguoi.get('Victim').hp = 100;
  f.room.satThuongTK(f.attacker, packet); f.room.satThuongTK(f.attacker, packet);
  assert.equal(f.messages.length, 1); assert.equal(f.ph.nguoi.get('Victim').hp, 0);
  assert.equal(f.ph.nguoi.get('Victim').chet, 1);
  assert.equal(f.ph.nguoi.get('Attacker').ha, 1); assert.deepEqual(f.ph.diem, [10, 0]);
});
console.log(`All ${passed} TK admission groups passed`);
