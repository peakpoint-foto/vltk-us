import fs from 'node:fs';
import {isDeepStrictEqual} from "node:util";
import path from 'node:path';
import {docJson,bangPc,pcPath,WEB} from '../chuan-hoa/lib.mjs';import {docFull} from '../chuan-hoa/lib.mjs';
import {GameMap} from '../../src/game/map.js';
const data=docJson('backend/src/thai-cong-cong.json');
const full=docFull();
const meta=full.maps.c176;
const grid=full.jmo.c176;
const map=new GameMap('c176',meta,grid,null,{});
const [sx,sy]=data.sourceXY;
let x=sx,y=sy;
const web=(a,b)=>[(a-meta.client.region[0]*512)*.75,(b-meta.client.region[1]*1024)/2*.75];
if(!map.walkable(...web(x,y))){
 let found=false;
 for(let radius=1;radius<=32&&!found;radius++)for(let dy=-radius;dy<=radius&&!found;dy++)for(let dx=-radius;dx<=radius&&!found;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;
  const nextX=sx+dx*32,nextY=sy+dy*32;
  if(map.walkable(...web(nextX,nextY))){x=nextX;y=nextY;found=true;}
 }
 if(!found)throw Error('Không có ô đi được gần Thái Công Công');
}
if(!pcPath(data.source))throw Error('Thiếu script nguồn');
const extra=docJson('assets/data/npc-them.json');
const npc={tpl:data.tpl,res:bangPc('settings/npcs.txt').rows[data.tpl].NpcResType,name:'Thái Công Công',x,y,sourceXY:data.sourceXY,script:'s1:thai-cong-cong',scriptGoc:'\\'+data.source.replaceAll('/','\\'),kind:'talk',nguon:'pc-lua'};
const npcs=extra.maps[176]||[],index=npcs.findIndex(n=>n.script===npc.script);
extra.maps[176]=index<0?[...npcs,npc]:npcs.map((n,i)=>i===index?npc:n);
extra.scripts[npc.script]={entry:'main',nodes:{main:{t:'say',text:data.dialogs.find(d=>d.stage===0).lines,opts:[['Kết thúc',null]]}}};
const file=path.join(WEB,'assets/data/npc-them.json'),expected=JSON.stringify(extra);
if(process.argv.includes('--kiem')){if(!isDeepStrictEqual(JSON.parse(fs.readFileSync(file,'utf8')),extra))throw Error('Thái Công Công lệch');}
else fs.writeFileSync(file,expected);
console.log('Thái Công Công714 tại Lâm An176, script/vịtrí nguồn vàôđiđược đạt');
