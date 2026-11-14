// Portal-only release over the game revision verified against production.
// Never copies the dirty source tree or private backups into the payload.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve,join,relative,isAbsolute,sep} from 'node:path';
import {mkdirSync,mkdtempSync,cpSync,readFileSync,writeFileSync,lstatSync} from 'node:fs';
const source=resolve('.'),base='7b85c2b78a8c05741607ae9ccd79a72ff00121cf';
const git=args=>execFileSync('git',args,{cwd:source});
const revision=git(['rev-parse','HEAD']).toString().trim();
const verification=JSON.parse(readFileSync('docs/portal-wiki/evidence/production-base-verification.json','utf8'));
if(!verification.ok||verification.base!==base)throw new Error('Production backend source has not been reconciled');
let deployments;
try{deployments=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command','npx --no-install wrangler deployments list --config backend/wrangler.toml --json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));}catch{throw new Error('Cannot confirm current production deployment');}
const active=deployments.sort((a,b)=>a.created_on.localeCompare(b.created_on)).at(-1);
if(active.versions.length!==1||active.versions[0].version_id!==verification.version)throw new Error('Production backend changed after source verification');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const production='https://vltk-web.khoa-vnd92.workers.dev';
async function download(url){
  let failure;
  for(let attempt=0;attempt<3;attempt++)try{return await fetch(url,{signal:AbortSignal.timeout(15000)});}catch(e){failure=e;}
  throw failure;
}
const gameChecks=[];
for(const path of ['src/game/main.js','src/game/net.js']){
  const response=await download(production+'/'+path+'?portal-release-check='+Date.now());
  const remote=Buffer.from(await response.arrayBuffer()),expected=git(['show',base+':'+path]);
  if(!response.ok||hash(remote)!==hash(expected))throw new Error('Production game revision changed; reconcile the release base before deploying');
  gameChecks.push({path,sha256:hash(remote)});
}
const parent=resolve('../.audit-release');mkdirSync(parent,{recursive:true});
const target=mkdtempSync(join(parent,'portal-phase-'));
const within=relative(parent,target);if(isAbsolute(within)||within==='..'||within.startsWith('..'+sep))throw new Error('Release path escaped workspace');
const privateRoot=resolve('backups/portal-wiki');mkdirSync(privateRoot,{recursive:true});
const baseTar=join(privateRoot,'portal-base-'+Date.now()+'.tar'),overlayTar=join(privateRoot,'portal-overlay-'+Date.now()+'.tar');
git(['archive','--format=tar','--output='+baseTar,base]);execFileSync('tar',['-xf',baseTar,'-C',target]);
const overlay=['portal','backend/src/wiki','backend/src/api/tracuu.js','_headers','.assetsignore','index.html','game.html'];
git(['archive','--format=tar','--output='+overlayTar,revision,'--',...overlay]);execFileSync('tar',['-xf',overlayTar,'-C',target]);
for(const path of ['assets/ui','assets/web','portal/public']){
  cpSync(resolve(source,path),resolve(target,path),{recursive:true,filter:from=>{if(lstatSync(from).isSymbolicLink())throw new Error('Static assets must not contain symlinks');return true;}});
}
// Copying public assets must not replace a tracked code file with a dirty variant.
for(const path of git(['ls-tree','-r','--name-only',revision,'--','portal/public']).toString().trim().split('\n').filter(Boolean))writeFileSync(resolve(target,path),git(['show',revision+':'+path]));
// Preserve the game DO namespaces/migration tags and absence of cron in the live base.
const prodConfig=git(['show',base+':backend/wrangler.toml']).toString()
  .replace('"/huong-dan",','"/wiki", "/wiki/*", "/huong-dan",')
  .replace('[vars]','[vars]\nPORTAL_V2_ENABLED = "1"\nPORTAL_WIKI_ENABLED = "1"\nPORTAL_CMS_V2_ENABLED = "1"\nPORTAL_WIKI_SHARED_CLIENT_ENABLED = "0"');
writeFileSync(join(target,'backend/wrangler.toml'),prodConfig);
// Dedicated staging origin; block game writes and scheduled jobs on the shared staging DB.
const wrapper=`import worker,{Phong,PveWorld} from './index.js';\nexport {Phong,PveWorld};\nexport default {fetch(request,env,ctx){const p=new URL(request.url).pathname;if((p.startsWith('/api/')&&!p.startsWith('/api/portal/')&&!['/api/dang-nhap','/api/dang-ky','/api/dang-xuat','/api/toi','/api/health'].includes(p))||p==='/play'||p.startsWith('/play/'))return new Response('Portal staging only',{status:503});return worker.fetch(request,env,ctx);}};\n`;
writeFileSync(join(target,'backend/src/portal-staging-entry.js'),wrapper);
const stageConfig=prodConfig.replace('name = "vltk-web"','name = "vltk-web-portal-staging"').replace('main = "src/index.js"','main = "src/portal-staging-entry.js"').replace('database_name = "vltk-web"','database_name = "vltk-web-staging"').replace('ca20f8e0-e28e-4c02-aaf9-d4f0be0703da','cd2055f2-e56a-44ef-b6d4-a8a48ff16a36').replace('bucket_name = "vltk-media"','bucket_name = "vltk-media-staging"').replace(/\[triggers\]\s*crons\s*=\s*\[[^\]]*\]/,'');
writeFileSync(join(target,'backend/wrangler.portal-staging.toml'),stageConfig);
const report={revision,gameBase:base,gameChecks,releaseDirectory:target,stagingWorker:'vltk-web-portal-staging',productionWorker:'vltk-web',generatedAt:new Date().toISOString()};
writeFileSync('docs/portal-wiki/evidence/release-payload.json',JSON.stringify(report,null,2)+'\n');
writeFileSync(join(privateRoot,'latest-release.txt'),target);
console.log(JSON.stringify(report));
