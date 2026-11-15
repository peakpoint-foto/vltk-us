import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {WEB,docJson,docPc,iniPc,bangPc} from './lib.mjs';
export function sourceEliteSpawns(){
 const ini=iniPc('settings/maplist.ini').List,gold=bangPc('settings/npc/npcgoldtemplate.txt').rows,drops=docJson('backend/src/drops-source.json'),profiles=docJson('backend/src/quai-chung-config.json').zones,maps={};
 for(const id of Object.keys(profiles)){
  const rate=Number(ini[id+'_AutoGoldenNpc']||0),type=Number(ini[id+'_GoldenType']||0),link=drops.elites[id];
  if(!Number.isInteger(rate)||rate<0||rate>1000000||!Number.isInteger(type)||type<0)throw Error('Invalid native elite rate/type '+id);
  if(rate&&(!gold[type-1]||link?.type!==type||link.rolls!==Number(gold[type-1].Treasure)||link.file!==ini[id+'_GoldenDropRate']||!drops.tables[link.file]))throw Error('Missing verified native golden table '+id);
  maps[id]={rate,type};
 }
 return{source:'server1 settings/maplist.ini AutoGoldenNpc/GoldenType; KNpcGold::RandChangeGold 0x80b4890: g_Random(1000000)<rate; verified gold template/drop links',sha256:crypto.createHash('sha256').update(docPc('settings/maplist.ini'),'latin1').update(docPc('settings/npc/npcgoldtemplate.txt'),'latin1').digest('hex'),range:1000000,maps};
}
const file=path.join(WEB,'backend/src/native-elite-spawns.json');
if(process.argv.includes('--sinh')){fs.writeFileSync(file,JSON.stringify(sourceEliteSpawns()));console.log('Published45native QC elite policies');}
else if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==JSON.stringify(sourceEliteSpawns()))throw Error('Native elite policy differs');console.log('45native QC elite policies verified');}
