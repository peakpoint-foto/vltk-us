import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p));
const provenance='docs/AUDIT-ONLINE-20261113-2237/xa-phu-source.json';
const source=json(provenance),target='assets/data/npc-them.json',data=json(target);
// Keep existing custom/script-spawned providers. Only restore the three missing towns.
const template=json('assets/data/npcdialog.json').scripts['\\script\\两湖区\\巴陵县\\npc\\巴陵县_驿站车夫对话.lua'];
const actions=['WayPointFun','StationFun','TownPortalFun','StationOnCancel'];
if(!template||actions.some(action=>!template.nodes[action]))throw Error('carriage-dialog-contract');
for(const [path,hash] of Object.entries(source.sources)){
  if(!path.startsWith('assets/')&&!path.startsWith('tools/'))continue;
  if(createHash('sha256').update(read(path)).digest('hex')!==hash)throw Error(`stale-carriage-source:${path}`);
}
for(const id of [1,11,78]){
  const rows=source.maps[id];if(rows?.length!==4)throw Error(`carriage-count:${id}`);
  const entries=data.maps[id]??=[];
  for(const npc of rows){
    const existing=entries.find(n=>n.tpl===npc.tpl&&n.x===npc.x&&n.y===npc.y);
    if(existing){if(existing.script!==npc.script||existing.res!==npc.res)throw Error(`carriage-conflict:${id}`);}
    else entries.push({tpl:npc.tpl,res:npc.res,name:'Xa phu',x:npc.x,y:npc.y,script:npc.script,kind:'talk',nguon:'pc-region',sourceXY:[npc.x,npc.y]});
    const dialogue=structuredClone(template);
    dialogue.nodes.main.text=['Ngươi muốn đi đâu?'];
    dialogue.nodes.main.opts=dialogue.nodes.main.opts.filter(option=>actions.includes(option[1]));
    // Existing Web dispatch handles these shared station functions before dialogue nodes.
    if(data.scripts[npc.script]&&JSON.stringify(data.scripts[npc.script])!==JSON.stringify(dialogue))throw Error(`carriage-dialog-conflict:${id}`);
    data.scripts[npc.script]=dialogue;
  }
}
const lamAn=json('docs/AUDIT-ONLINE-20261113-2237/xa-phu-lam-an-source.json');
if(createHash('sha256').update(read('tools/trich-thoai-xa-phu.mjs')).digest('hex')!==lamAn.sources['tools/trich-thoai-xa-phu.mjs']||!lamAn.services.includes('TownPortalFun'))throw Error('stale-lam-an-dialogue-source');
const station=data.scripts[lamAn.script];
if(!station?.nodes?.main?.opts)throw Error('missing-lam-an-station');
if(!station.nodes.main.opts.some(option=>option[1]==='TownPortalFun'))station.nodes.main.opts.splice(-1,0,structuredClone(template.nodes.main.opts.find(option=>option[1]==='TownPortalFun')));
station.nodes.TownPortalFun??=structuredClone(template.nodes.TownPortalFun);
writeFileSync(new URL(target,root),JSON.stringify(data)+'\n');
console.log('Restored 12 original carriage NPCs in towns 1/11/78 and Lam An portal service; existing providers retained');
