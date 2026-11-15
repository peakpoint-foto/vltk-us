import fs from 'node:fs';
import path from 'node:path';
import {docJson,docPc,iniPc,WEB} from './lib.mjs';
import {Lua} from './lua.mjs';
export function sourceCityStorage(){
 const crates=docJson('assets/data/vat-ban-do.json'),full=docJson('assets/web/map/full/index.json'),revive=docJson('assets/data/revive.json'),ini=iniPc('settings/revivepos.ini'),sites=[];
 for(const[map,count]of [[1,5],[11,5],[37,4],[53,1],[78,5],[80,5],[100,2],[162,2],[176,3]]){
  const rows=crates.maps[map],meta=full.maps['c'+map];if(rows?.length!==count||!meta?.client?.region)throw Error('Storage map/count changed '+map);
  for(const crate of rows){
   const calls=[],L=new Lua();L.G.set('OpenBox',{js:(...args)=>calls.push(['open',...args])});L.G.set('SetRevPos',{js:(...args)=>calls.push(['rev',...args])});L.run(docPc(crate.script));L.call('main',[]);
   if(calls.length!==2||calls[0].length!==1||calls[0][0]!=='open'||calls[1].length!==2||calls[1][0]!=='rev')throw Error('Native storage actions changed '+crate.script);
   const id=calls[1][1],xy=ini[map]?.[id]?.split(',').map(Number);
   if(!Number.isInteger(id)||id<0||crate.nativeRevPos!==id||xy?.length!==2||!xy.every(Number.isFinite)||JSON.stringify(xy)!==JSON.stringify(revive.maps[map]?.[id]))throw Error('Native revival point differs '+map+'/'+id);
   const[rx,ry]=meta.client.region;
   sites.push({map,script:crate.script,x:(crate.x-rx*512)*full.scale,y:(crate.y-ry*1024)/2*full.scale,revival:{map,id}});
  }
 }
 if(sites.length!==32||new Set(sites.map(s=>s.map+'\n'+s.script)).size!==32)throw Error('Storage identities changed');
 return {source:'server1 storage OpenBox/SetRevPos(one argument=current map) + settings/revivepos.ini; web storage placements',radius:220,sites};
}
const file=path.join(WEB,'backend/src/city-storage.json');
if(process.argv.includes('--sinh')){fs.writeFileSync(file,JSON.stringify(sourceCityStorage()));console.log('32 native city crate revival registrations published');}
else if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==JSON.stringify(sourceCityStorage()))throw Error('Storage revival publication differs');console.log('32 native city crate revival registrations verified');}
