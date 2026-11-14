import assert from 'node:assert/strict';
import fs from 'node:fs';
const main=fs.readFileSync('src/game/main.js','utf8'),auto=fs.readFileSync('src/game/trothu.js','utf8');
assert.ok(!main.includes('qcPct'),'cloud QC has no implemented flat EXP/money multiplier');
assert.ok(!auto.includes('qcPct'),'assistant must not promise a nonexistent bonus');
assert.ok(main.includes('EXP theo sát thương'),'transport explains actual shared EXP policy');
assert.ok(auto.includes('EXP theo sát thương'),'assistant explains actual shared EXP policy');
console.log('Shared training labels no longer advertise an unimplemented flat reward multiplier');
