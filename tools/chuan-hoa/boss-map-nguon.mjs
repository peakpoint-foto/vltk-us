import fs from 'node:fs';
import path from 'node:path';
import {Lua} from './lua.mjs';
import {CO,WEB,docPc,docJson,tcvn} from './lib.mjs';
const SCRIPTS=[['makehelianpiao',19,568,2],['makezhonglingxiu',224,567,2],['makegubo',225,566,0],['makeyelvpili',226,563,3],['makeduanmurui',227,565,3]];
export function sourceBossSpawns(){
 const regions=docJson('docs/CHUAN-HOA/map-native-spawn-records.json').maps;
 const entries=SCRIPTS.map(([file,map,tpl,series])=>{
  const source=`script/missions/boss/${file}.lua`,script=docPc(source);if(!script)throw Error('Missing boss script '+source);
  function run(index){
   const L=new Lua(),calls=[],maps=[],news=[];
   L.G.set('SubWorldID2Idx',{js:id=>{maps.push(id);return index;}});
   L.G.set('AddNpcEx',{js:(...args)=>{calls.push(args);return 100;}});
   L.G.set('AddGlobalNews',{js:text=>{news.push(text);}});
   L.run(script);L.call('main',[]);return {calls,maps,news};
  }
  const loaded=run(77),absent=run(-1);
  if(loaded.maps.length!==1||loaded.maps[0]!==map||loaded.calls.length!==1||absent.calls.length||absent.news.length||absent.maps.length!==1||absent.maps[0]!==map)throw Error('Native map/spawn control changed '+source);
  const args=loaded.calls[0];
  if(args.length!==9||args[0]!==tpl||args[1]!==95||args[2]!==series||args[3]!==77||args[6]!==1||args[8]!==1||typeof args[7]!=='string')throw Error('Native boss parameters changed '+source);
  const[x,y]=args.slice(4,6),rect=regions[map]?.rect;
  if(!rect||!Number.isInteger(x)||!Number.isInteger(y)||x<rect[0]*512||x>=(rect[2]+1)*512||y<rect[1]*1024||y>=(rect[3]+1)*1024)throw Error('Boss source coordinates outside native map '+source);
  return {map,tpl,level:args[1],series:args[2],sourceXY:[x,y],name:tcvn(args[7]).trim(),source,nativeTail:[args[6],args[8]]};
 });
 return {source:'server1 script/missions/boss/make*.lua; execute main/AddNpcEx, with loaded and absent map branches',scope:'Lua spawn prototypes only; active schedule not established; web cadence retained',entries};
}
const file=path.join(WEB,'docs/CHUAN-HOA/native-boss-spawns.json');
if(CO.sinh){fs.writeFileSync(file,JSON.stringify(sourceBossSpawns()));console.log('Five source Lua boss prototypes published');}
else if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==JSON.stringify(sourceBossSpawns()))throw Error('Boss prototype publication differs');console.log('Five source Lua boss prototypes verified');}
