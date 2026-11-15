import fs from 'node:fs';
import path from 'node:path';
import {docJson,docPc,bangPc,WEB} from '../chuan-hoa/lib.mjs';
import {Lua} from '../chuan-hoa/lua.mjs';
import {GameMap} from '../../src/game/map.js';
import {nativeText,menu} from './thanh-publisher.mjs';
const full=docJson('assets/web/map/full/index.json'),extra=docJson('assets/data/npc-them.json'),rows=bangPc('settings/npcs.txt').rows,types=docJson('assets/web/npc/npc.json').types;
for(const[id,sale,count]of [[1,49,1],[11,47,1],[78,46,1],[80,44,1],[162,48,1],[176,43,2]]){
 const region=docJson(`_giai-ma-map/ra/${id}/npc-region.json`),source=region.filter(n=>/马贩/.test(n.script));
 if(source.length!==count)throw Error('Unexpected horse NPC source count '+id);
 const meta=full.maps['c'+id],map=new GameMap('c'+id,meta,full.jmo['c'+id],null,{}),alias=`s1:horse-vendor-${id}`;
 const ns=source.map(n=>{
  const res=rows[n.tpl].NpcResType;if(!types[res])throw Error('Missing native horse vendor graphics '+res);
  let x=n.x,y=n.y;
  const wx=(x-meta.client.region[0]*512)*.75,wy=(y-meta.client.region[1]*1024)/2*.75;
  if(!map.walkable(wx,wy)){
   const cell=map.nearestCell(wx,wy,32);if(cell<0)throw Error('Horse vendor has no reachable cell '+id);
   const [a,b]=map.center(cell);x=a/.75+meta.client.region[0]*512;y=b/.75*2+meta.client.region[1]*1024;
  }
  return {tpl:n.tpl,res,name:'Mã phu',x,y,sourceXY:[n.x,n.y],script:alias,scriptGoc:n.script,kind:'talk',nguon:'pc-region'};
 });
 const L=new Lua();let args;L.G.set('Include',{js:()=>{}});L.G.set('Sale',{js:(...v)=>{args=v;}});L.run(docPc(source[0].script));L.call('yes',[]);
 if(args?.length!==1||args[0]!==sale)throw Error('Native horse Sale mismatch '+id);
 const dialog=menu(nativeText(source[0].script,'Say','main'),[['Giao dịch','yes']]);dialog.nodes.yes={t:'act',acts:[['Sale',sale]]};dialog.nativeShop={map:id,sale,source:'server1'};
 // Other city publishers retain independent NPCs before their own records.
 extra.maps[id]=[...ns,...(extra.maps[id]||[]).filter(n=>n.script!==alias)];extra.scripts[alias]=dialog;
 console.log(`Native horse vendor ${id}: ${count} NPCs, Sale${sale}`);
}
const file=path.join(WEB,'assets/data/npc-them.json'),expected=JSON.stringify(extra);
if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==expected)throw Error('Horse vendor publication differs');}
else fs.writeFileSync(file,expected);
