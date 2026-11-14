import assert from 'node:assert/strict';
import { QUAI_CHUNG } from '../src/phong/quai-chung.js';
const ph = { qc: new Map(), socks: new Set() };
const owner = { ten: 'owner', zone: 319 };
const visitor = { ten: 'visitor', zone: 319 };
const room=QUAI_CHUNG.lay(ph,319);room.chu='owner';
// Keep this permission scenario on a durable ordinary spawn ticket.
room.eliteSlots[0]=0;
const spawn = [[588, 60, 0, 180000, 1, 1, 0, 0]];
QUAI_CHUNG.sinh(ph, 319, spawn, visitor);
assert.equal(ph.qc.get(319).mobs.size, 0, 'visitor must not create shared monsters');
QUAI_CHUNG.sinh(ph, 319, spawn, owner);
assert.equal(ph.qc.get(319).mobs.size, 1, 'owner must retain normal spawning');
const id = [...ph.qc.get(319).mobs.keys()][0];
assert.equal(ph.qc.get(319).mobs.get(id).ta,0);
for (const actor of [visitor, { ...owner, closed: true }, { ...owner, zone: 11 }, { ten: '', zone: 319 }, undefined]) {
  QUAI_CHUNG.bo(ph, 319, [id], actor);
  assert.equal(ph.qc.get(319).mobs.size, 1, 'unauthorized actor must not remove shared monsters');
}
QUAI_CHUNG.bo(ph, 319, [id], owner);
assert.equal(ph.qc.get(319).mobs.size, 0);
console.log('PASS shared-monster spawn/delete rejects unauthorized actors and preserves owner behavior');
