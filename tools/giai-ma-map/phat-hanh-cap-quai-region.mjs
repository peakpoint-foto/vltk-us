import fs from 'node:fs';
import path from 'node:path';
import {docJson,iniPc,WEB} from '../chuan-hoa/lib.mjs';
const snapshot=docJson('docs/CHUAN-HOA/map-native-record-levels.json'),list=docJson('assets/data/maplist.json'),zones=docJson('assets/web/map/map.json').zones,native=iniPc('settings/maplist.ini','gbk').List;
const output={source:snapshot.source,maps:{}};
for(const[id,data]of Object.entries(snapshot.maps)){
 if(Number(native[id+'_NpcAutoLevelFlag'])===1||list.maps[id].autoLevel)throw Error('Map has automatic level override '+id);
 if(native[id]!==data.path)throw Error('Native map path differs '+id);
 const zone=zones.find(z=>z.id===Number(id));if(!zone?.m?.length)throw Error('Missing web mob roster '+id);
 const levels={};for(const tpl of [...new Set([...zone.m,zone.boss].filter(Boolean))]){
  const rows=data.levels[tpl];if(!rows?.length||rows.some(([lv,n])=>!Number.isInteger(lv)||lv<1||lv>200||!Number.isInteger(n)||n<1))throw Error('Missing/invalid native mob level '+id+'/'+tpl);
  levels[tpl]=rows;
 }
 const normal=zone.m.flatMap(tpl=>levels[tpl].map(([lv])=>lv)),range=[Math.min(...normal),Math.max(...normal)];
 list.maps[id].spawnLevels=levels;list.maps[id].sourceLevelRange=range;output.maps[id]=levels;
 console.log('Native record levels',id,range,JSON.stringify(levels));
}
for(const[file,value]of [['assets/data/maplist.json',list],['backend/src/map-native-levels.json',output]]){
 const target=path.join(WEB,file),expected=JSON.stringify(value);
 if(process.argv.includes('--kiem')){if(fs.readFileSync(target,'utf8')!==expected)throw Error('Publication differs '+file);}
 else fs.writeFileSync(target,expected);
}
