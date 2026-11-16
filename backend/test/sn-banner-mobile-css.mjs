// The mobile Săn Nhím banner must wrap instead of cutting the timer/quota tail.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../../src/game/game.css',import.meta.url),'utf8');
const rule=sel=>{const i=css.indexOf(sel+' {');assert.ok(i>=0,'missing rule '+sel);return css.slice(i,css.indexOf('}',i)+1)};
const base=rule('#snh'),mobile=rule('body.dt #snh');
assert.match(base,/white-space:\s*nowrap/,'desktop banner stays one line');
assert.match(mobile,/white-space:\s*normal/,'mobile banner wraps');
assert.match(mobile,/overflow:\s*visible/,'mobile banner never clips its tail');
assert.match(mobile,/text-overflow:\s*clip/,'mobile banner has no ellipsis cut');
console.log('PASS Sn banner mobile wraps and does not clip the quota tail');
