// Deterministic source compiler; reads local source data only, never a service or client request.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {compilePveNavigation} from '../backend/src/pve-navigation.js';
const root=new URL('../',import.meta.url),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const paths=['assets/web/map/map.json','backend/src/quai-chung-config.json','backend/src/bai-cap.json','backend/src/mob-hp.json'];
const files=paths.map(path=>{const bytes=readFileSync(new URL(path,root));return {path,sha256:hash(bytes),data:JSON.parse(bytes.toString('utf8'))};});
const [meta,profiles,levels,hp]=files.map(f=>f.data),zones={},skipped=[];
if(profiles.sha256!==files[0].sha256)throw new Error('Shared profile map source hash differs; regenerate and audit source profiles first');
for(const zone of [...meta.zones].sort((a,b)=>a.id-b.id)){
  const skip=reason=>skipped.push({zone:zone.id,reason});
  if(!['chính','phụ'].includes(zone.kind)){skip('non-field-context');continue;}
  const profile=profiles.zones[zone.id],map=meta.maps[zone.map],j=map&&meta.jmo[map.jmo];
  if(!profile?.normal?.length){skip('missing-server-roster');continue;}
  if(!map||!j){skip('missing-geometry');continue;}
  const templates=[...new Set(profile.normal)].sort((a,b)=>a-b),sourceTemplates=[...new Set(zone.m||[])].sort((a,b)=>a-b),level=levels.bai[zone.id]||[zone.lo,zone.hi];
  if(JSON.stringify(templates)!==JSON.stringify(sourceTemplates)){skip('roster-source-mismatch');continue;}
  if(!Array.isArray(level)||level.length!==2||!level.every(n=>Number.isInteger(n)&&n>=1&&n<=hp.maxLevel)||level[0]>level[1]){skip('missing-native-level');continue;}
  const known=templates.every(tpl=>{
    const mob=hp.mobs[String(tpl)];
    return Number.isSafeInteger(tpl)&&tpl>0&&mob?.life?.length&&mob.life.every(index=>{const pool=hp.pool[String(index)];return Array.isArray(pool)&&pool.length>=level[1]&&pool.slice(level[0]-1,level[1]).every(n=>Number.isSafeInteger(n)&&n>0);});
  });
  if(!known){skip('missing-native-hp');continue;}
  const navigation={w:map.w,h:map.h,gw:j.gw,gh:j.gh,cw:j.cw,ch:j.ch,obs:j.obs,...(j.an!==undefined?{an:j.an}:{}),...(map.giu!==undefined?{giu:map.giu}:{})};
  try{if(compilePveNavigation(navigation).spawnCells.length<16){skip('insufficient-spawn-cells');continue;}}catch{skip('invalid-geometry');continue;}
  zones[zone.id]={map:String(zone.map),templates,level,navigation};
}
const data={v:1,sources:files.map(({path,sha256})=>({path,sha256})),zones,skipped},output=JSON.stringify({...data,hash:hash(JSON.stringify(data))},null,2)+'\n',target=new URL('backend/src/pve-catalog.json',root);
if(process.argv.includes('--check')){
  if(readFileSync(target,'utf8')!==output)throw new Error('PvE catalog is stale; regenerate and review before use');
}else writeFileSync(target,output);
console.log(JSON.stringify({file:fileURLToPath(target),zones:Object.keys(zones).length,skipped:skipped.length,sha256:hash(output),check:process.argv.includes('--check')}));
