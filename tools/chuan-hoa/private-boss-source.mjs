import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {WEB,docJson} from './lib.mjs';
export function sourcePrivateBosses(){
 const farms=docJson('backend/src/private-farm-source.json').maps,profiles=docJson('backend/src/quai-chung-config.json').zones,native=docJson('backend/src/native-spawns.json').maps,drops=docJson('backend/src/drops-source.json'),series=docJson('backend/src/npc-series.json').values,maps={};
 for(const[z,p]of Object.entries(farms)){
  const profile=profiles[z],config=native[z],tpl=profile?.boss,drop=drops.maps[z]?.[tpl];
  if(!Number.isSafeInteger(tpl)||tpl<=0||profile.bossEvery!==250||!drop||!drops.tables[drop.file]||!Number.isSafeInteger(drop.rolls)||drop.rolls<0||drop.rolls>24)throw Error('Missing private boss source '+z);
  const placed=!!config.records[tpl]?.length||!!config.dynamic?.[tpl];let level=null,se=null;
  if(!placed){
   const range=config.autoLevel;
   if(+z!==140||tpl!==31||!Array.isArray(range)||range[0]!==range[1]||!Number.isInteger(range[0])||range[0]<1||range[0]>200||config.autoSeries||!Number.isInteger(series[tpl])||series[tpl]<0||series[tpl]>4)throw Error('Unverified private boss fallback '+z);
   level=range[0];se=series[tpl];
  }
  maps[z]={tpl,slot:p.capacity,every:profile.bossEvery,hpMultiplier:6,mode:placed?'native':'fixed-map',level,series:se,file:drop.file,rolls:drop.rolls,key:config.key};
 }
 return{version:1,source:'server1 native placements/dynamic level+series and NormalDropRate/Treasure; map140/31 has no combat placement and explicitly uses fixed native map level+NPC template series; roster/every250/nativeHPx6 are web boss encounter policy, not native schedule',sha256:crypto.createHash('sha256').update(JSON.stringify(maps)).digest('hex'),maps};
}
const file=path.join(WEB,'backend/src/private-boss-source.json');
if(process.argv.includes('--sinh')){fs.writeFileSync(file,JSON.stringify(sourcePrivateBosses()));console.log('Published38private boss encounter policies; gameplay remains inactive');}
else if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==JSON.stringify(sourcePrivateBosses()))throw Error('Private boss source publication differs');console.log('38private boss source policies verified');}
