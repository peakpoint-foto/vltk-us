import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,realpathSync,lstatSync,mkdtempSync,mkdirSync} from 'node:fs';
import {resolve,join,dirname,relative,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyRuntimeTree,runtimeInventory,retainedMedia} from './verify-runtime-tree.mjs';
const git=args=>execFileSync('git',args,{encoding:'utf8'}).trim(),baseline='360c7c0';
const runtime=['portal/src/request-policy.js','portal/src/server.js','backend/src/api/taikhoan.js','backend/src/index.js','backend/src/portal-staging-entry.js','src/game/net.js','src/game/main.js','src/game/logout-selector.js','backend/wrangler.toml','backend/wrangler.portal-staging.toml','_headers','.assetsignore'];
execFileSync('git',['diff','--quiet','HEAD','--',...runtime]);
execFileSync('git',['merge-base','--is-ancestor',baseline,'HEAD']);
const changed=git(['diff','--name-only',baseline,'HEAD','--','portal/src','portal/public','backend/src','src/game','backend/wrangler.toml','backend/wrangler.portal-staging.toml','_headers','.assetsignore']).split('\n').filter(Boolean);
if(changed.some(p=>!runtime.includes(p)))throw Error('Unexpected runtime change outside the reviewed security scope');
const proof=JSON.parse(readFileSync('docs/portal-wiki/evidence/release-payload.json','utf8'));
const artifact=realpathSync(readFileSync('backups/portal-wiki/latest-release.txt','utf8').trim());
if(artifact!==realpathSync(proof.releaseDirectory))throw Error('Release directory changed');
const deployments=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command','npx --no-install wrangler deployments list --config backend/wrangler.toml --json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).replace(/^\uFEFF/,''));
const active=deployments.sort((a,b)=>a.created_on.localeCompare(b.created_on)).at(-1);
if(active.versions.length!==1||active.versions[0].version_id!=='51249cd0-ab3a-4a14-9b4a-7d2b97c1eff5')throw Error('Production changed; reconcile before security release');
const comparison=mkdtempSync(join(realpathSync('backups/portal-wiki'),'security-baseline-'));
const entries=git(['ls-tree',baseline]).split('\n'),rootFiles=entries.filter(line=>/^[0-9]+ blob /.test(line)).map(line=>line.split('\t')[1]),rootDirectories=entries.filter(line=>/^[0-9]+ tree /.test(line)).map(line=>line.split('\t')[1]);
const baselineArchive=join(comparison,'baseline.tar'),baselineRoot=join(comparison,'tree');
execFileSync('git',['archive','--format=tar','--output='+baselineArchive,baseline,'--','backend/src','src','assets','portal/src','portal/public',...rootFiles]);
mkdirSync(baselineRoot);execFileSync('tar',['-xf',baselineArchive,'-C',baselineRoot]);
const known=new Set(runtimeInventory(baselineRoot)),retainedPublicFiles=[];
for(const path of runtimeInventory(artifact).filter(p=>!known.has(p)&&!runtime.includes(p)&&!retainedMedia(p))){
  if(!/^(?:assets\/(?!data\/)|portal\/public\/)/.test(path)||!path.split('/').every(s=>/^[A-Za-z0-9_.-]+$/.test(s)))throw Error('Unexpected active artifact path: '+path);
  let response;for(let attempt=0;attempt<3;attempt++){try{response=await fetch('https://vltk-web.khoa-vnd92.workers.dev/'+path,{redirect:'error',signal:AbortSignal.timeout(30000)});break;}catch{if(attempt===2)throw Error('Live asset proof unavailable: '+path);}}
  if(response.status!==200||response.headers.get('content-type')?.includes('text/html'))throw Error('Live asset proof rejected: '+path);
  const bytes=Buffer.from(await response.arrayBuffer()),local=readFileSync(join(artifact,path));if(!bytes.equals(local))throw Error('Retained public asset differs from production: '+path);
  retainedPublicFiles.push({path,sha256:createHash('sha256').update(bytes).digest('hex')});
}
const untouched=verifyRuntimeTree({expectedRoot:baselineRoot,actualRoot:artifact,overlayFiles:runtime,allowedRootDirectories:rootDirectories,retainedPublicFiles});
for(const file of runtime){if(!/^100(?:644|755) blob /.test(git(['ls-tree','HEAD','--',file]))||!lstatSync(resolve(file)).isFile())throw Error('Runtime sources must be regular files');const destination=resolve(artifact,file),rel=relative(artifact,destination);if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw Error('Unsafe runtime path');const canonical=realpathSync(dirname(destination)),parent=relative(artifact,canonical);if(isAbsolute(parent)||parent==='..'||parent.startsWith('..'+sep)||relative(dirname(destination),canonical)!=='')throw Error('Unsafe runtime parent');if(lstatSync(destination,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Runtime destination must not be a symlink');}
const archive=resolve('backups/portal-wiki/security-runtime-'+Date.now()+'.tar');
execFileSync('git',['archive','--format=tar','--output='+archive,'HEAD','--',...runtime]);execFileSync('tar',['-xf',archive,'-C',artifact]);
for(const file of runtime){const expected=execFileSync('git',['show','HEAD:'+file]),actual=readFileSync(join(artifact,file));if(!expected.equals(actual))throw Error('Frozen runtime mismatch: '+file);}
const result={revision:git(['rev-parse','HEAD']),branch:git(['branch','--show-current']),baseline,previousProduction:active.versions[0].version_id,artifact,untouched,retainedPublicFiles,runtime:runtime.map(path=>({path,sha256:createHash('sha256').update(readFileSync(join(artifact,path))).digest('hex')})),reviewedChanges:'Request validation, logout transport/selector and read-only staging profile'};
writeFileSync('docs/portal-wiki/evidence/security-release-payload.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({revision:result.revision,artifact,files:runtime.length}));
