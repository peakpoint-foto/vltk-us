import {filterFunctionalNpcs} from '../../src/game/npc-functions.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),json=p=>JSON.parse(read(p));
const base=json('assets/web/map/map.json'),full=json('assets/web/map/full/index.json'),them=json('assets/data/npc-them.json'),dialog=json('assets/data/npcdialog.json');
const main=read('src/game/main.js'),contract=main.match(/function zoneNpcs\(zone\) \{[\s\S]*?\n\}/)?.[0];assert.ok(contract);
const P={maps:{...base,maps:{...base.maps,...full.maps}},mapNpcs:json('assets/data/mapnpcs.json'),npcThem:them};
const scripts={...dialog.scripts,...them.scripts},zones=[...base.zones,...full.zones.filter(z=>!base.zones.some(b=>b.map===z.map))];
P.npcDlg={...dialog,scripts};
const missing=[];
const original=json('docs/AUDIT-ONLINE-20261113-2237/xa-phu-source.json');
for(const zone of zones.filter(z=>['thành','thôn'].includes(z.kind))){
  const npcs=Function('P','zone','laPh','laTk','filterFunctionalNpcs',contract+';return zoneNpcs(zone);')(P,zone,()=>false,()=>false,filterFunctionalNpcs);
  const providers=npcs.filter(n=>Object.values(scripts[n.script]?.nodes||{}).some(node=>node.opts?.some(option=>['WayPointFun','StationFun','TownPortalFun'].includes(option[1]))));
  if(!providers.length)missing.push(zone.id);
  if(zone.id===176)assert.ok(providers.every(n=>scripts[n.script].nodes.main.opts.some(option=>option[1]==='TownPortalFun')),'Lam An must restore the original shared-station return service');
  if([1,11,78].includes(zone.id)){
    const image=P.maps.maps[zone.map],scale=P.maps.scale,[rx,ry]=image.client.region;
    for(const source of original.maps[zone.id]){
      const candidates=them.maps[zone.id].filter(row=>(row.scriptGoc||row.script)===source.script&&row.res===source.res&&(row.sourceXY||[row.x,row.y])[0]===source.x&&(row.sourceXY||[row.x,row.y])[1]===source.y);
      assert.equal(candidates.length,1,'one published NPC per native source identity');
      const published=candidates[0],x=(published.x-rx*512)*scale,y=(published.y-ry*1024)/2*scale;
      const matches=providers.filter(n=>n.script===published.script&&n.type===published.res&&n.x===x&&n.y===y);
      assert.equal(matches.length,1,`published carriage must render exactly once at its corrected point: ${zone.id}`);
      for(const action of ['WayPointFun','StationFun','TownPortalFun'])assert.ok(scripts[published.script].nodes.main.opts.some(option=>option[1]===action));
    }
  }
}
assert.deepEqual(missing,[],'every offered town must have an actual visible carriage provider before enabling strict travel authority');
console.log('PASS actual client zoneNpcs/dialog provider coverage across all offered towns');
