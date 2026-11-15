// Derive cast admission metadata from the SAME normalized source used by the web
// client, including its explicit balance patches. This is not a native combat simulator.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {VoCongPack,suaVoCong,kindOf,lvAttrs} from '../../src/game/vocong.js';
import {compilePrivateCastEnvelope} from './private-cast-envelope.mjs';
const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root));
const inputs=['assets/web/skill/skills.json','assets/web/vocong/vocong.json','backend/src/skill-gioi-han.json','src/game/vocong.js','tools/chuan-hoa/private-cast-envelope.mjs','backend/src/private-combat-limits.js','backend/src/private-farm-source.json'];
const hashes=Object.fromEntries(inputs.map(p=>[p,createHash('sha256').update(read(p)).digest('hex')]));
const db=suaVoCong(JSON.parse(read(inputs[0])).skills),pack=JSON.parse(read(inputs[1])),limits=JSON.parse(read(inputs[2]));
const envelope=compilePrivateCastEnvelope(db,new VoCongPack('',structuredClone(pack)),JSON.parse(read(inputs[0])).factions,Math.max(...Object.values(JSON.parse(read(inputs[6])).maps).map(m=>m.capacity+1)));
const skills={};
for(const [id,g]of Object.entries(limits.chieu)){
 const s=db[id],k=pack.sk[id];if(!s)throw Error('Missing skill '+id);
 if(!k){skills[id]={available:false,max:g.max,req:g.req};continue;}
 const levels=[];
 for(let level=1;level<=g.max;level++){
  const a=lvAttrs(s,level),cost=a.skill_cost_v?.[0]||0,range=(a.skill_attackradius?.[0]||s.radius||75)*0.75,frames=a.skill_mintimepercast_v?.[0]||k.tpc||0;
  if(![cost,range,frames].every(Number.isFinite)||cost<0||range<=0||frames<0)throw Error('Invalid cast attributes '+id+'/'+level);
  levels.push({cost,range,cooldownMs:frames/18*1000,envelope:envelope(+id,level)});
 }
 skills[id]={available:true,max:g.max,req:g.req,kind:kindOf(s,db),costType:s.cost?.type||0,eqt:s.eqt??-2,horse:s.horse||0,phys:!!s.phys,form:k.form,levels};
}
const output=JSON.stringify({v:1,source:hashes,skills})+'\n',target=new URL('backend/src/private-skill-policy.json',root);
if(process.argv.includes('--sinh'))fs.writeFileSync(target,output);
else if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output)throw Error('Private cast catalog is stale; run '+fileURLToPath(import.meta.url)+' --sinh');
console.log('Private cast policy: '+Object.keys(skills).length+' roots, '+Object.values(skills).filter(s=>!s.available).length+' unavailable; generated parity OK');
