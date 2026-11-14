import assert from 'node:assert/strict';
import fs from 'node:fs';
import {npcFunction,filterFunctionalNpcs} from '../../src/game/npc-functions.js';
const data=n=>JSON.parse(fs.readFileSync(new URL('../../assets/data/'+n+'.json',import.meta.url)));
const base=data('npcdialog'),extra=data('npc-them'),maps=data('mapnpcs');
const dialogs={...base,scripts:{...base.scripts,...extra.scripts}};
assert.equal(npcFunction({name:'Dã Tẩu',script:'\\script\\Global\\seasonnpc.lua'},dialogs,37),'da-tau');
assert.equal(npcFunction({name:'No script'},dialogs,53),null);
assert.equal(npcFunction({script:'plain'}, {scripts:{plain:{entry:'main',nodes:{main:{t:'talk',text:['hello'],next:'main'}}}}},53),null);
assert.equal(npcFunction({script:'unknown'}, {scripts:{unknown:{entry:'main',nodes:{main:{t:'say',opts:[['noop','missing']]}}}}},53),null);
assert.equal(npcFunction({script:'shop'}, {scripts:{shop:{entry:'main',nodes:{main:{t:'act',acts:[['Sale',39]]}}}}},53),'shop');
assert.equal(npcFunction({script:'dead-code'}, {scripts:{'dead-code':{entry:'main',nodes:{main:{t:'talk'},unused:{t:'act',acts:[['Sale',39]]}}}}},53),null);
assert.equal(npcFunction({dlg:'shaolin'},dialogs,53),'faction');
for(const [zone,rows]of Object.entries(extra.maps))for(const n of rows){
 if(n.script?.includes('-station')||n.script?.includes('-horse')||n.sat||n.mc||n.tay)assert.ok(npcFunction(n,dialogs,+zone),n.name+'/'+zone);
}
const allIds=new Set([...Object.keys(maps.maps),...Object.keys(extra.maps)]);let hidden=0,kept=0;
for(const zone of allIds){const rows=[...(maps.maps[zone]?.talk||[]),...(extra.maps[zone]||[])];const filtered=filterFunctionalNpcs(rows,dialogs,+zone);assert.ok(filtered.every(n=>npcFunction(n,dialogs,+zone)));kept+=filtered.length;hidden+=rows.length-filtered.length;}
assert.ok(hidden>20);assert.ok(kept>100);
assert.ok(filterFunctionalNpcs(maps.maps[53].talk,dialogs,53).some(n=>n.name==='Dã Tẩu'));
console.log(`NPC functions across ${allIds.size} source map ids: ${kept} retained, ${hidden} hidden; cycles/dead code/unknown actions checked`);
