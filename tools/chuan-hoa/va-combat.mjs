// Deterministic, read-only source compiler. Run only with explicit reference roots.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const SOURCES={fx:['web','assets/web/fx/fx.json'],items:['web','assets/web/item/items.json'],
  native:['checkout','backend/src/trang-bi-native.json'],gold:['checkout','assets/data/do-vang.json'],
  skills:['web','assets/web/skill/skills.json'],combat:['web','assets/web/vocong/vocong.json'],
  serverWeapons:['server1','settings/clientweaponskill.txt'],serverSkills:['server1','settings/skills.txt']};
const check=value=>{if(!value)throw Error('va-catalog: invalid or mismatched source');};
const pick=(object,fields)=>Object.fromEntries(fields.filter(k=>Object.hasOwn(object,k)).map(k=>[k,structuredClone(object[k])]));
function table(bytes,key,wanted){
  const lines=bytes.toString('latin1').replace(/^\uFEFF/,'').split(/\r?\n/).filter(line=>line.trim());
  const header=lines.shift()?.split('\t');check(header?.includes(key));
  const records=new Map();
  for(const line of lines){const values=line.split('\t'),row=Object.fromEntries(header.map((k,i)=>[k,values[i]])),id=Number(row[key]);
    // skills.txt has unrelated duplicate/empty legacy rows. They are outside
    // this basic lookup proof; referenced rows must remain unique and valid.
    if(wanted&&!wanted.has(id))continue;
    check(Number.isSafeInteger(id)&&id>0&&!records.has(id));records.set(id,row);}
  return records;
}
export function compileVaCombatCatalog(input){
  const raw={},sources=[];
  for(const [key,[root,path]] of Object.entries(SOURCES)){
    check(typeof input?.[key]==='string'||Buffer.isBuffer(input?.[key]));raw[key]=Buffer.from(input[key]);
    sources.push({root,path,sha256:createHash('sha256').update(raw[key]).digest('hex')});
  }
  const parse=key=>{try{return JSON.parse(raw[key].toString('utf8').replace(/^\uFEFF/,''));}catch{throw Error('va-catalog: invalid JSON');}};
  const fx=parse('fx'),items=parse('items'),native=parse('native'),gold=parse('gold'),skills=parse('skills'),combat=parse('combat');
  const mapping=table(raw.serverWeapons,'Id'),serverSkills=table(raw.serverSkills,'SkillId',new Set([1,2,53]));
  check(fx.scale===.75&&combat.scale===.75&&Array.isArray(items.items)&&native.items&&gold.items&&skills.skills&&combat.sk&&combat.mi);
  const profiles=new Map();
  for(const [id,skill] of Object.entries(fx.skill)){
    check(!profiles.has(skill.fx)&&[1,2,53].includes(Number(id))&&Number(serverSkills.get(Number(id))?.AttackRadius)===skill.range);
    const effect=fx.fx[skill.fx];check(effect&&Number.isFinite(skill.range)&&skill.range>0);
    const projectile=effect.fly?{fx:skill.fx,speed:effect.speed*18*.75,lifetime:effect.life/18}:null;
    check(!projectile||[projectile.speed,projectile.lifetime].every(n=>Number.isFinite(n)&&n>0));
    profiles.set(skill.fx,{skill:Number(id),reach:skill.range*.75,projectile});
  }
  check(profiles.size===3&&profiles.has(63)&&profiles.has(64)&&profiles.has(65));
  const weapons={},exceptions=[];
  function add(key,type,particular,look){
    // Twelve gold gauntlets explicitly have null art. World.weaponAtk uses
    // look1 for them; this is a pinned source case, not an unknown-item fallback.
    const nullGauntlet=look===null&&type===0&&particular===6;
    // Ranged type overrides shared art IDs in FxPack.basic. Native row20 is
    // the referenced ranged basic skill, independently of the visible art.
    const lookupLook=type===1?20:nullGauntlet?1:look;
    check(typeof key==='string'&&key.length>0&&!Object.hasOwn(weapons,key)&&[0,1].includes(type)&&Number.isInteger(particular)&&particular>=0&&particular<=(type===1?2:6)&&(nullGauntlet||Number.isSafeInteger(look)&&look>0));
    const effect=type===1?fx.ranged:fx.weapon[lookupLook];
    const profile=profiles.get(effect),nativeSkill=Number(mapping.get(lookupLook)?.SkillId);
    check(profile&&profile.skill===nativeSkill);
    const kind=type===1?100+particular:particular===6?-1:particular;
    weapons[key]={kind,look,lookupLook,...structuredClone(profile)};
    const usual=type===1?320:[2,3].includes(particular)?100:75;
    if(profile.reach!==usual*.75)exceptions.push({key,kind,look,skill:profile.skill,reach:profile.reach,kindDefault:usual*.75});
  }
  for(const item of items.items){
    if(![0,1].includes(item.t))continue;
    const def=Object.hasOwn(native.items,item.k)&&native.items[item.k];
    check(def&&def.detail===item.t&&def.particular===item.p);add(item.k,item.t,item.p,item.id);
  }
  for(const [key,def] of Object.entries(native.items))if(def.detail<2)check(Object.hasOwn(weapons,key));
  for(const [key,item] of Object.entries(gold.items))if([0,1].includes(item.t))add(key,item.t,item.p,item.id);
  const bare={kind:-1,look:1,...structuredClone(profiles.get(fx.weapon[1]))};check(bare.skill===Number(mapping.get(1)?.SkillId));
  const skillRanges={};
  for(const [id,skill] of Object.entries(skills.skills)){
    const ranges=skill.lv?.skill_attackradius?.map(row=>row[0])||[];
    check(ranges.every(n=>Number.isFinite(n)&&n>=0));
    skillRanges[id]={...pick(skill,['series','radius','style','eqt','horse','req','max','target','sub','phys','cost','aura']),attrs:structuredClone(skill.lv||{}),rangeByLevel:ranges};
  }
  const casts=Object.fromEntries(Object.entries(combat.sk).map(([id,cast])=>[id,pick(cast,['style','form','gen','genData','num','kid','kidLv','base','mis','anim','melee','wait','tpc','radius','useAR','ev','evLv','tgt','p'])]));
  const missiles=Object.fromEntries(Object.entries(combat.mi).map(([id,missile])=>[id,pick(missile,['move','follow','colFollow','colR','range','dmgR','dmgInt','life','speed','colVanish','explode','miss','p','multi'])]));
  const basicLookup={scale:fx.scale,weapon:structuredClone(fx.weapon),ranged:fx.ranged,skill:structuredClone(fx.skill),
    fx:Object.fromEntries([...profiles.keys()].map(id=>[id,{fly:!!fx.fx[id].fly,speed:fx.fx[id].speed,life:fx.fx[id].life}]))};
  return {version:1,scale:.75,scope:'web-basic-lookup-and-range-metadata',sources,basicLookup,bare,weapons,exceptions,
    bodyRadius:{normal:16,boss:24},factions:(skills.factions||[]).map(f=>pick(f,['id','key','skills','tiers','books'])),skills:skillRanges,casts,missiles};
}

if(process.argv[1]&&realpathSync(process.argv[1])===realpathSync(fileURLToPath(import.meta.url))){
  const args=process.argv.slice(2),flags={};
  for(let i=0;i<args.length;i++){
    const key=args[i];if(key==='--check'){flags.check=true;continue;}
    check(['--web-reference','--server-reference','--out'].includes(key)&&args[i+1]&&!args[i+1].startsWith('--'));
    flags[key]=args[++i];
  }
  check(flags['--web-reference']&&flags['--server-reference']);
  const roots={web:resolve(flags['--web-reference']),server1:resolve(flags['--server-reference']),checkout:fileURLToPath(new URL('../../',import.meta.url))};
  const input=Object.fromEntries(Object.entries(SOURCES).map(([key,[root,path]])=>[key,readFileSync(join(roots[root],path))]));
  const catalog=compileVaCombatCatalog(input),body=JSON.stringify(catalog)+'\n';
  const out=flags['--out']?resolve(flags['--out']):join(roots.checkout,'backend/src/va-combat-catalog.json');
  if(flags.check)check(readFileSync(out,'utf8')===body);else writeFileSync(out,body);
  console.log(JSON.stringify({checked:!!flags.check,weapons:Object.keys(catalog.weapons).length,exceptions:catalog.exceptions.length,skills:Object.keys(catalog.skills).length,casts:Object.keys(catalog.casts).length,missiles:Object.keys(catalog.missiles).length}));
}
