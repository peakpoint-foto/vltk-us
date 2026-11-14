import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),json=p=>JSON.parse(read(p));
const base=json('assets/web/map/map.json'),full=json('assets/web/map/full/index.json'),them=json('assets/data/npc-them.json'),dialog=json('assets/data/npcdialog.json');
const main=read('src/game/main.js'),contract=main.match(/function zoneNpcs\(zone\) \{[\s\S]*?\n\}/)?.[0];assert.ok(contract);
const P={maps:{...base,maps:{...base.maps,...full.maps}},mapNpcs:json('assets/data/mapnpcs.json'),npcThem:them};
const scripts={...dialog.scripts,...them.scripts},zones=[...base.zones,...full.zones.filter(z=>!base.zones.some(b=>b.map===z.map))];
const missing=[];
for(const zone of zones.filter(z=>['thành','thôn'].includes(z.kind))){
  const npcs=Function('P','zone','laPh','laTk',contract+';return zoneNpcs(zone);')(P,zone,()=>false,()=>false);
  const providers=npcs.filter(n=>Object.values(scripts[n.script]?.nodes||{}).some(node=>node.opts?.some(option=>['WayPointFun','StationFun','TownPortalFun'].includes(option[1]))));
  if(!providers.length)missing.push(zone.id);
}
assert.deepEqual(missing,[],'every offered town must have an actual visible carriage provider before enabling strict travel authority');
console.log('PASS actual client zoneNpcs/dialog provider coverage across all offered towns');
