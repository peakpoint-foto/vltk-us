// Deterministic source compiler; reads local source data only, never a service or client request.
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {compilePveNavigation} from '../backend/src/pve-navigation.js';
const root=new URL('../',import.meta.url),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const paths=['assets/web/map/map.json','backend/src/quai-chung-config.json','backend/src/bai-cap.json','backend/src/mob-hp.json'];
const files=paths.map(path=>{const bytes=readFileSync(new URL(path,root));return {path,sha256:hash(bytes),data:JSON.parse(bytes.toString('utf8'))};});
const [meta,profiles,levels,hp]=files.map(f=>f.data),zones={},skipped=[];
if(profiles.sha256!==files[0].sha256)throw new Error('Shared profile map source hash differs; regenerate and audit source profiles first');
const nativePath='assets/data/pve-native/manifest.json',nativeBytes=readFileSync(new URL(nativePath,root)),native=JSON.parse(nativeBytes);
if(native.v!==1||native.sources?.map?.sha256!==files[0].sha256||native.sources?.profiles?.sha256!==files[1].sha256||native.sources?.engine?.sha256!=='0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900')throw new Error('Native NPC sources do not match the audited source profile');
files.push({path:nativePath,sha256:hash(nativeBytes),data:native});
// Audited source evidence is pinned separately from generated output.
const evidencePath='docs/AUDIT-ECONOMY-20261113/native-hp-evidence.json',evidenceBytes=readFileSync(new URL(evidencePath,root)),evidenceHash=hash(evidenceBytes),evidence=JSON.parse(evidenceBytes);
if(evidenceHash!=='03eba6a5e7b7fb3dda0ccbf7c634c61849270f4c16cd0ffccc58ffa57c738997'||evidence.v!==1||evidence.legacyHpSha256!==files[3].sha256||evidence.nativeManifestSha256!==hash(nativeBytes)||evidence.npcsSha256!==native.sources.npcs.sha256||evidence.engine.engineSha256!==native.sources.engine.sha256)throw new Error('Native HP evidence differs from audited placement/HP sources');
const supplemental={v:1,maxLevel:hp.maxLevel,evidenceSha256:evidenceHash,templates:Object.fromEntries(Object.entries(evidence.templates).map(([tpl,row])=>{
  if(hp.mobs[tpl]||row.percent!==100||!Array.isArray(row.hp)||row.hp.length!==hp.maxLevel||row.hp.some(n=>!Number.isSafeInteger(n)||n<1))throw new Error('Invalid supplemental native HP profile');
  return [tpl,row.hp];
}))},supplementOutput=JSON.stringify(supplemental,null,2)+'\n',supplementPath='backend/src/pve-native-hp.json',supplementTarget=new URL(supplementPath,root);
if(process.argv.includes('--check')){if(readFileSync(supplementTarget,'utf8')!==supplementOutput)throw new Error('Supplemental native HP is stale');}
else writeFileSync(supplementTarget,supplementOutput);
files.push({path:evidencePath,sha256:evidenceHash},{path:supplementPath,sha256:hash(supplementOutput)});
const hpSource=hash(JSON.stringify([files[3].sha256,hash(supplementOutput)]));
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
  const ref=native.zones?.[zone.id],file=`assets/data/pve-native/${zone.id}.json`;
  if(!ref||ref.file!==file||!/^[0-9a-f]{64}$/.test(ref.sha256)||!Number.isSafeInteger(ref.bytes)||ref.bytes<=0||ref.bytes>4*1024*1024||!Number.isSafeInteger(ref.count)||ref.count<0||!Number.isSafeInteger(ref.viewportCount)||ref.viewportCount<0||ref.viewportCount>ref.count||!Number.isSafeInteger(ref.regions)||ref.regions<0||!['region-data','missing-native-regions'].includes(ref.status)||(ref.regions===0)!==(ref.status==='missing-native-regions')||(ref.regions===0&&ref.count!==0))throw new Error(`Missing or invalid native NPC source reference for zone${zone.id}`);
  const location=new URL(file,root);
  if(statSync(location).size!==ref.bytes)throw new Error(`Native NPC source size differs for zone${zone.id}`);
  const bytes=readFileSync(location);
  if(hash(bytes)!==ref.sha256)throw new Error(`Native NPC source hash differs for zone${zone.id}`);
  const data=JSON.parse(bytes);
  if(data.v!==1||data.zone!==zone.id||!Array.isArray(data.spawns)||data.spawns.length!==ref.count||Object.keys(data.regions||{}).length!==ref.regions)throw new Error(`Native NPC source count or identity differs for zone${zone.id}`);
  zones[zone.id]={map:String(zone.map),templates,level,navigation,nativeSpawns:{file,sha256:ref.sha256,bytes:ref.bytes,count:ref.count,viewportCount:ref.viewportCount,regions:ref.regions,status:ref.status}};
}
const data={v:1,hpSource,sources:files.map(({path,sha256})=>({path,sha256})),zones,skipped},output=JSON.stringify({...data,hash:hash(JSON.stringify(data))},null,2)+'\n',target=new URL('backend/src/pve-catalog.json',root);
if(process.argv.includes('--check')){
  if(readFileSync(target,'utf8')!==output)throw new Error('PvE catalog is stale; regenerate and review before use');
}else writeFileSync(target,output);
console.log(JSON.stringify({file:fileURLToPath(target),zones:Object.keys(zones).length,skipped:skipped.length,sha256:hash(output),check:process.argv.includes('--check')}));
