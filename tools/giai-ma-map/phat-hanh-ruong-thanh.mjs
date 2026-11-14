import fs from 'node:fs';
import path from 'node:path';
import {docJson,docPc,WEB} from '../chuan-hoa/lib.mjs';
import {Lua} from '../chuan-hoa/lua.mjs';
import {GameMap} from '../../src/game/map.js';
const source=docJson('docs/CHUAN-HOA/city-storage-region.json'),full=docJson('assets/web/map/full/index.json'),data=docJson('assets/data/vat-ban-do.json');
for(const[id,count]of [[1,5],[11,5],[37,4],[53,1],[78,5],[80,5],[100,2],[162,2],[176,3]]){
 if(source[id]?.length!==count)throw Error('Unexpected native storage count '+id);
 const meta=full.maps['c'+id],map=new GameMap('c'+id,meta,full.jmo['c'+id],null,{});
 data.maps[id]=source[id].map(n=>{
  let opened=0,rev;const L=new Lua();L.G.set('OpenBox',{js:()=>opened++});L.G.set('SetRevPos',{js:v=>{rev=v;}});L.run(docPc(n.script));L.call('main',[]);
  if(opened!==1||!Number.isInteger(rev))throw Error('Unexpected storage script '+n.script);
  let{x,y}=n;const wx=(x-meta.client.region[0]*512)*.75,wy=(y-meta.client.region[1]*1024)/2*.75,c=map.nearestCell(wx,wy,6);
  if(c<0)throw Error('Native storage has no reachable approach '+n.script);
  const[a,b]=map.center(c);
  // Keep exact native placement unless the existing interaction range cannot reach it.
  if(Math.hypot(wx-a,(wy-b)*2)>70){x=a/.75+meta.client.region[0]*512;y=b/.75*2+meta.client.region[1]*1024;}
  return {...n,x,y,sourceXY:[n.x,n.y],nativeRevPos:rev,ten:'Rương chứa đồ',viec:'ruong'};
 });
 console.log(`Native storage ${id}: ${count}`);
}
data.from='server1/pak/maps.pak region_s object section + native OpenBox Lua';
const file=path.join(WEB,'assets/data/vat-ban-do.json'),expected=JSON.stringify(data,null,1)+'\n';
if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==expected)throw Error('City storage publication differs');}
else fs.writeFileSync(file,expected);
