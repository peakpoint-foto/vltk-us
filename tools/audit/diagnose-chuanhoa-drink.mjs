// Read-only candidate diagnosis. Temporary instrumented fixtures live only in this worktree.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join,relative,dirname} from 'node:path';
const ownRoot=fileURLToPath(new URL('../../',import.meta.url)),target=process.argv[2];
if(!target)throw Error('Usage: node tools/audit/diagnose-chuanhoa-drink.mjs <read-only candidate root>');
const targetRoot=resolve(target),test=join(targetRoot,'backend/test/chuanhoa.mjs'),testURL=pathToFileURL(test).href;
const sha=value=>createHash('sha256').update(value).digest('hex');
function sourceState(){
 const files=[];
 const scan=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})){const f=join(dir,e.name);if(e.isDirectory())scan(f);else if(e.isFile()&&/\.(?:js|json)$/.test(e.name))files.push(f);}};
 scan(join(targetRoot,'backend/src'));files.sort();
 const backendDigest=sha(JSON.stringify(files.map(f=>[relative(targetRoot,f).replaceAll('\\','/'),sha(readFileSync(f))])));
 const direct=['backend/src/drink.js','backend/src/api/nhip.js','backend/src/chiso.js','backend/test/chuanhoa.mjs'];
 return {backendFiles:files.length,backendDigest,sourceHashes:Object.fromEntries(direct.map(f=>[f,sha(readFileSync(join(targetRoot,f)))]))};
}
const before=sourceState(),head=execFileSync('git',['-c','safe.directory='+targetRoot,'-C',targetRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const marker='await kiem("uống thuốc khi máu đầy:',raw=readFileSync(test,'utf8');
assert.ok(raw.includes(marker),'missing exact target test');
let source=raw.replaceAll('import.meta.url',JSON.stringify(testURL));
source=source.replace(/(from\s+|import\s*\()(["'])(\.[^"']+)\2/g,(_all,prefix,_quote,rel)=>prefix+JSON.stringify(new URL(rel,testURL).href));
const begin=source.indexOf(marker),hAt=source.indexOf('  const h = await lay();',begin)+'  const h = await lay();'.length,end=source.indexOf('\nawait kiem(',begin+1);
assert.ok(hAt>begin&&end>hAt,'fixture structure changed; do not guess insertion points');
const trace="\n  console.log('DRINK_BEFORE '+JSON.stringify({dead:!!h.srv?.chet,hp:h.srv?.mau?.hp,mp:h.srv?.mau?.mp}));";
// This only seeds canonical state in an isolated DB fixture; no client/runtime rule is changed.
const seed="\n  const stats=(await import("+JSON.stringify(pathToFileURL(join(targetRoot,'backend/src/chiso.js')).href)+")).tinhChiso(h);h.srv={...(h.srv||{}),mau:{hp:stats.hpMax,mp:stats.mpMax,t:Date.now()}};delete h.srv.chet;";
const afterTrace="\n{const r=await db.prepare(\"SELECT data FROM characters WHERE user_id=(SELECT id FROM users WHERE ten='chuanhoa1') AND slot=0\").first(),h=JSON.parse(r.data);console.log('DRINK_AFTER '+JSON.stringify({dead:!!h.srv?.chet,hp:h.srv?.mau?.hp,potion5555:h.bag.filter(b=>b.u===5555).reduce((n,b)=>n+b.n,0)}));}\n";
const runs=[];
for(const [mode,addition] of [['original',trace],['isolatedAlive',trace+seed]]){
 const directory=resolve(ownRoot,'backend/test'),temp=join(directory,'.chuanhoa-diagnostic-'+crypto.randomUUID()+'.mjs');let created=false;
 try{
  const instrumented=source.slice(0,hAt)+addition+source.slice(hAt,end)+afterTrace+source.slice(end);
  writeFileSync(temp,instrumented,{flag:'wx'});created=true;
  let output,exit=0,stderr='';
  try{output=execFileSync(process.execPath,['--no-warnings','--import',pathToFileURL(join(ownRoot,'backend/test/register.mjs')).href,temp],{cwd:ownRoot,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024});}
  catch(error){assert.equal(error.status,1,'unexpected fixture execution failure');exit=error.status;output=error.stdout;stderr=error.stderr||'';}
  const lines=output.split(/\r?\n/),line=p=>{const found=lines.find(s=>s.startsWith(p));assert.ok(found,'missing diagnostic '+p);return JSON.parse(found.slice(p.length));};
  const result=lines.find(s=>s.includes('uống thuốc khi máu đầy:'));assert.ok(result,'missing target assertion result: '+stderr.slice(-1000));
  runs.push({mode,fullSuiteExit:exit,before:line('DRINK_BEFORE '),after:line('DRINK_AFTER '),targetPassed:/^\s*ok\s/.test(result),targetResult:result});
 }finally{if(created){assert.equal(dirname(temp),directory);unlinkSync(temp);}}
}
const after=sourceState();assert.deepEqual(after,before,'candidate backend or fixture changed during experiment; discard this evidence');
assert.equal(runs[0].before.dead,true);assert.equal(runs[0].before.hp,0);assert.equal(runs[0].targetPassed,false);assert.equal(runs[0].after.potion5555,1);
assert.equal(runs[1].targetPassed,true);assert.equal(runs[1].after.dead,false);assert.equal(runs[1].after.potion5555,0);
assert.ok(runs.every(r=>r.fullSuiteExit===1),'diagnostic assumptions changed; inspect full suite independently');
const result={kind:'diagnostic-not-suite-green',createdAt:new Date().toISOString(),targetRoot,gitHead:head,sourceStable:true,...before,runs,
 conclusion:'Original full-health case inherits a dead HP0 hero from earlier failed legacy revival. Canonical alive/full-health fixture passes the unchanged potion assertions and consumes one bottle. Both complete legacy runs still fail; no claim all other failures are explained or repaired. No candidate source was written.'};
const output=join(ownRoot,'docs/AUDIT-ECONOMY-20261113/E72-CHUANHOA-DIAGNOSTIC.json');writeFileSync(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
