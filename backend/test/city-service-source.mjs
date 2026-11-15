import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../..',import.meta.url));
const full=JSON.parse(fs.readFileSync(path.join(root,'assets/web/map/full/index.json')));
for(const id of [1,11,78,37,53]){
 const folder=path.join(root,'_giai-ma-map/ra',String(id));fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'index-entry.json'),JSON.stringify(full.maps['c'+id]));
 const result=spawnSync('python',['-X','utf8','tools/giai-ma-map/trich-lam-an-npc.py','--city',String(id)],{cwd:root,encoding:'utf8'});
 assert.equal(result.status,0,`Extract native NPCs for city ${id}: ${result.stderr}`);
 const rows=JSON.parse(fs.readFileSync(path.join(folder,'npc-region.json')));
 assert.ok(rows.length>0);
 for(const pattern of [/车夫/,/铁匠/,/药店|药铺/,/杂货/])assert.ok(rows.some(r=>pattern.test(r.script)),`city ${id} lacks source ${pattern}`);
 console.log('OK native city NPC extraction',id,rows.length);
}
