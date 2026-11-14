import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../..',import.meta.url));
// Independent publishers must accept the same published state without reordering
// or removing another publisher's NPCs.
for(const tool of ['phat-hanh-lam-an.mjs','phat-hanh-thai-cong-cong.mjs']){
 const result=spawnSync(process.execPath,['tools/giai-ma-map/'+tool,'--kiem'],{cwd,encoding:'utf8'});
 assert.equal(result.status,0,tool+': '+result.stderr+result.stdout);
}
console.log('OK Lam An service and retained NPC publishers accept the same output');
