import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {docJson,iniPc,WEB} from '../chuan-hoa/lib.mjs';
const source=docJson('docs/CHUAN-HOA/map-native-spawn-records.json'),list=docJson('assets/data/maplist.json'),zones=docJson('assets/web/map/map.json').zones,ini=iniPc('settings/maplist.ini','gbk').List;
if(source.missingMaps.length)throw Error('Native map sources missing; audit before publication');
if(JSON.stringify(source.excludedZones)!==JSON.stringify([{id:3360,source:336,reason:'web-bank-alias'}]))throw Error('Web aliases changed; audit before publication');
const expectedMissing=new Set(['140/31','225/566','226/563','227/565','19/568','224/567']),missing=new Set(),out={source:source.source,maps:{}};
const bosses=docJson('docs/CHUAN-HOA/native-boss-spawns.json').entries;
if(bosses.length!==5||new Set(bosses.map(b=>b.map+'/'+b.tpl)).size!==5)throw Error('Unexpected dynamic boss prototype catalog');
const usedBosses=new Set();
for(const[id,map]of Object.entries(source.maps)){
 if(ini[id]!==map.path)throw Error('Native map path differs '+id);
 const zone=id==='53'?{m:[31,42,43],boss:null}:zones.find(z=>String(z.id)===id),entry=list.maps[id];if(!zone?.m?.length||!entry)throw Error('Missing web zone '+id);
 if(id==='53'&&entry.type!=='Country')throw Error('Ba Lang must remain native Country');
 const autoLevel=Number(ini[id+'_NpcAutoLevelFlag'])===1?[Number(ini[id+'_NpcAutoLevelMin']),Number(ini[id+'_NpcAutoLevelMax'])]:null;
 if(JSON.stringify(autoLevel)!==JSON.stringify(entry.autoLevel))throw Error('Client autoLevel differs '+id);
 const autoSeries=Number(ini[id+'_NpcSeriesAuto'])===1?['Metal','Wood','Water','Fire','Earth'].map(s=>Number(ini[id+'_NpcSeries'+s]||0)):null;
 if(autoSeries?.some(n=>!Number.isInteger(n)||n<0))throw Error('Invalid native series weights '+id);
 const records={},unsupported=[],dynamic={};
 for(const tpl of [...new Set([...zone.m,zone.boss].filter(Boolean))]){
  const rows=map.records[tpl];
  if(!rows){
   if(zone.m.includes(tpl))throw Error('Normal mob has no native placement '+id+'/'+tpl);
   missing.add(id+'/'+tpl);
   const boss=bosses.find(b=>b.map===Number(id)&&b.tpl===tpl);
   if(boss){
    if(boss.level!==95||!Number.isInteger(boss.series)||boss.series<0||boss.series>4)throw Error('Invalid dynamic boss prototype '+id+'/'+tpl);
    dynamic[tpl]=boss;usedBosses.add(id+'/'+tpl);
   }else unsupported.push(tpl);
   continue;
  }
  if(rows.some(([lv,se,n])=>!Number.isInteger(lv)||lv<1||lv>200||!Number.isInteger(se)||se<0||se>4||!Number.isInteger(n)||n<1))throw Error('Invalid paired spawn data '+id+'/'+tpl);
  records[tpl]=rows;
 }
 const cfg={autoLevel,autoSeries,records,unsupported};
 if(Object.keys(dynamic).length)cfg.dynamic=dynamic;
 if(id==='53')cfg.townMobs=[31,42,43];
 cfg.key=createHash('sha256').update(JSON.stringify(cfg)).digest('hex');
 entry.nativeSpawns=cfg;out.maps[id]=cfg;
}
if(missing.size!==expectedMissing.size||[...missing].some(x=>!expectedMissing.has(x)))throw Error('Native boss placement gaps changed; audit source producers');
if(usedBosses.size!==bosses.length)throw Error('Unused boss prototype; audit map roster');
for(const[file,data]of [['assets/data/maplist.json',list],['backend/src/native-spawns.json',out]]){
 const target=path.join(WEB,file),expected=JSON.stringify(data);
 if(process.argv.includes('--kiem')){if(fs.readFileSync(target,'utf8')!==expected)throw Error('Publication differs '+file);}
 else fs.writeFileSync(target,expected);
}
console.log(`Native paired spawn publication: ${Object.keys(out.maps).length} maps; five Lua boss prototypes; one unresolved boss`);
