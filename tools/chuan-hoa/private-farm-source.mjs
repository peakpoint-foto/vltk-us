import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {WEB,docJson,bangPc} from './lib.mjs';
import {GH} from '../../backend/src/gioihan.js';
export function sourcePrivateFarms(){
 const zones=docJson('assets/web/map/map.json').zones,maplist=docJson('assets/data/maplist.json').maps,profiles=docJson('backend/src/quai-chung-config.json').zones,native=docJson('backend/src/native-spawns.json').maps,elite=docJson('backend/src/native-elite-spawns.json').maps,gold=bangPc('settings/npc/npcgoldtemplate.txt').rows,drops=docJson('backend/src/drops-source.json'),maps={};
 for(const z of zones){
  if(!['chính','phụ'].includes(z.kind)||z.chiThuyen||!z.m?.length)continue;
  const source=native[z.id],policy=elite[z.id],profile=profiles[z.id],capacity=GH.quai.bai?.[z.id]?.soQuai??GH.quai.soQuai;
  if(!source?.key||!policy||!profile||!Number.isInteger(capacity)||capacity<1||capacity>60)throw Error('Missing private source policy '+z.id);
  const normal=profile.normal.map(tpl=>{
   const rows=source.records[tpl],link=drops.maps[z.id]?.[tpl];
   if(!rows?.length||source.dynamic?.[tpl]||!link||!drops.tables[link.file]||!Number.isSafeInteger(link.rolls)||link.rolls<0)throw Error('Missing ordinary native roster/drop '+z.id+'/'+tpl);
   const weight=rows.reduce((n,r)=>n+r[2],0);if(!Number.isSafeInteger(weight)||weight<=0)throw Error('Invalid native placement count');return[tpl,weight];
  });
  if(new Set(normal.map(r=>r[0])).size!==normal.length)throw Error('Duplicate normal template');
  const lifePercent=Number(gold[policy.type-1]?.Life||100);
  if(policy.rate&&(!Number.isInteger(lifePercent)||lifePercent<=0))throw Error('Invalid golden Life');
  const levels=maplist[z.id]?.autoLevel||maplist[z.id]?.sourceLevelRange;
  if(!Array.isArray(levels)||levels.length!==2||!levels.every(Number.isInteger)||levels[0]<1||levels[1]<levels[0])throw Error('Missing native private entry level '+z.id);
  maps[z.id]={capacity,entryLevel:levels[0],normal,golden:{...policy,lifePercent},key:source.key};
 }
 return{version:1,source:'server1 native placement counts restricted to the existing validated normal roster; joint level/series+map overrides, AutoGoldenNpc/GoldenType/Life; web capacity from GH.quai (backend overrides respected); boss/event/city/boat producers excluded',sha256:crypto.createHash('sha256').update(JSON.stringify(maps)).digest('hex'),maps};
}
const file=path.join(WEB,'backend/src/private-farm-source.json');
if(process.argv.includes('--sinh')){fs.writeFileSync(file,JSON.stringify(sourcePrivateFarms()));console.log('Published38private farm source policies; gameplay remains inactive');}
else if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==JSON.stringify(sourcePrivateFarms()))throw Error('Private farm source publication differs');console.log('38private farm source policies verified');}
