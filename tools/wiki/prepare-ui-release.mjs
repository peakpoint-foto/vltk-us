import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,realpathSync,lstatSync,mkdtempSync,mkdirSync} from 'node:fs';
import {resolve,join,dirname,relative,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyRuntimeTree} from './verify-runtime-tree.mjs';
const git=args=>execFileSync('git',args,{encoding:'utf8'}).trim();
const baseline='5406ba5',previousProduction='4cc38fa8-08b7-4dbf-92b8-2b09ad271012';
const runtime=["backend/src/wiki/catalog.generated.json","backend/src/wiki/facts.js","backend/src/wiki/legacy.js","portal/src/wiki-view.js","portal/src/public-cache.js","portal/src/view.js","portal/src/cms-view.js","portal/src/asset-version.js","portal/public/app.js","portal/public/cms.js","portal/public/ui.css","portal/public/portal.css","backend/wrangler.toml","backend/wrangler.portal-staging.toml"];
execFileSync('git',['diff','--quiet','HEAD','--',...runtime]);execFileSync('git',['merge-base','--is-ancestor',baseline,'HEAD']);
const changed=git(['diff','--name-only',baseline,'HEAD','--','backend/src','src','assets','portal/src','portal/public','backend/wrangler.toml','backend/wrangler.portal-staging.toml','_headers','.assetsignore','index.html','game.html']).split('\n').filter(Boolean);
if(changed.some(p=>!runtime.includes(p)))throw Error('Unexpected runtime change beyond reviewed portal UI and wiki scope');
const proof=JSON.parse(readFileSync('docs/portal-wiki/evidence/seo-release-payload.json','utf8'));
const artifact=realpathSync(readFileSync('backups/portal-wiki/latest-release.txt','utf8').trim());
if(artifact!==realpathSync(proof.artifact)||proof.productionVersion!==previousProduction||!proof.revision.startsWith(baseline))throw Error('SEO release baseline changed');
function productionVersion(){const list=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command','npx --no-install wrangler deployments list --config backend/wrangler.toml --json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).replace(/^\uFEFF/,''));const active=list.sort((a,b)=>a.created_on.localeCompare(b.created_on)).at(-1);if(active.versions.length!==1||active.versions[0].percentage!==100||active.versions[0].version_id!==previousProduction)throw Error('Production changed; reconcile before deploy');return active;}
productionVersion();
const comparison=mkdtempSync(join(realpathSync('backups/portal-wiki'),'ui-baseline-')),entries=git(['ls-tree',baseline]).split('\n');
const rootFiles=entries.filter(line=>/^[0-9]+ blob /.test(line)).map(line=>line.split('\t')[1]),directories=entries.filter(line=>/^[0-9]+ tree /.test(line)).map(line=>line.split('\t')[1]);
const archive=join(comparison,'baseline.tar'),expectedRoot=join(comparison,'tree');
execFileSync('git',['archive','--format=tar','--output='+archive,baseline,'--','backend/src','backend/wrangler.toml','backend/wrangler.portal-staging.toml','src','assets','portal/src','portal/public',...rootFiles]);mkdirSync(expectedRoot);execFileSync('tar',['-xf',archive,'-C',expectedRoot]);
const untouched=verifyRuntimeTree({expectedRoot,actualRoot:artifact,overlayFiles:runtime,allowedRootDirectories:directories,retainedPublicFiles:JSON.parse(readFileSync('docs/portal-wiki/evidence/security-release-payload.json','utf8')).retainedPublicFiles});
for(const file of runtime){
  if(!/^100(?:644|755) blob /.test(git(['ls-tree','HEAD','--',file]))||!lstatSync(resolve(file)).isFile())throw Error('Runtime sources must be committed regular files');
  const dest=resolve(artifact,file),rel=relative(artifact,dest),parent=realpathSync(dirname(dest)),parentRel=relative(artifact,parent);
  if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(parentRel)||parentRel==='..'||parentRel.startsWith('..'+sep)||relative(dirname(dest),parent)!==''||lstatSync(dest,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Unsafe overlay path');
}
productionVersion();
const overlay=join(comparison,'reviewed.tar');execFileSync('git',['archive','--format=tar','--output='+overlay,'HEAD','--',...runtime]);execFileSync('tar',['-xf',overlay,'-C',artifact]);
for(const file of runtime)if(!execFileSync('git',['show','HEAD:'+file]).equals(readFileSync(join(artifact,file))))throw Error('Committed overlay mismatch: '+file);
const result={revision:git(['rev-parse','HEAD']),baseline,previousProduction,artifact,untouched,runtime:runtime.map(path=>({path,sha256:createHash('sha256').update(readFileSync(join(artifact,path))).digest('hex')}))};
writeFileSync('docs/portal-wiki/evidence/ui-release-payload.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({revision:result.revision,files:runtime.length,verifiedUntouched:untouched.verifiedFiles}));
