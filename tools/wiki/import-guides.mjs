import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,relative,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createCMSClient,validateGuideBundle,verifiedEntityKeys,readPublicState,planGuideImport,applyGuideImport} from './guide-import.mjs';
const args=process.argv.slice(2),value=name=>args[args.indexOf(name)+1];
let client,authenticated=false;
try{
  if(!args.includes('--origin')||!args.includes('--credentials')||args.some((a,i)=>a.startsWith('--')&&!['--origin','--credentials','--apply'].includes(a)))throw new Error('Use --origin URL --credentials PRIVATE_FILE [--apply]');
  const origin=value('--origin'),privateRoot=realpathSync(resolve('backups/portal-wiki')),credentialsPath=realpathSync(resolve(value('--credentials'))),rel=relative(privateRoot,credentialsPath);
  if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw new Error('Credentials must stay in private backups directory');
  let credentials;try{credentials=JSON.parse(readFileSync(credentialsPath,'utf8'));}catch{throw new Error('Invalid private credentials file');}
  client=createCMSClient(origin,credentials);
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const bundleBytes=readFileSync('portal/docs/cam-nang-v2.json'),bundle=JSON.parse(bundleBytes),proof=JSON.parse(readFileSync('docs/portal-wiki/evidence/content-sources-e2.json','utf8'));
  const catalog=JSON.parse(readFileSync(resolve(proof.releaseRoot,'backend/src/wiki/catalog.generated.json'),'utf8')),options={entityKeys:verifiedEntityKeys(catalog)};
  validateGuideBundle(bundle,options);
  if(proof.status!=='reviewed'||proof.bundleSha256!==hash(bundleBytes))throw new Error('Content review is missing or the bundle changed');
  if(JSON.stringify([...new Set(bundle.guides.flatMap(g=>g.sources))].sort())!==JSON.stringify(proof.sources.map(s=>s.path).sort()))throw new Error('Content source proof is incomplete');
  for(const source of proof.sources)if(hash(readFileSync(resolve(proof.releaseRoot,source.path)))!==source.sha256)throw new Error('Reviewed source changed: '+source.path);
  if(new URL(origin).hostname==='vltk-web.khoa-vnd92.workers.dev'){
    let deployments;try{deployments=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command','npx --no-install wrangler deployments list --config backend/wrangler.toml --json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).replace(/^\uFEFF/,''));}catch{throw new Error('Cannot confirm production version');}
    const active=deployments.sort((a,b)=>a.created_on.localeCompare(b.created_on)).at(-1);
    if(active.versions.length!==1||active.versions[0].version_id!==proof.productionVersion)throw new Error('Production changed after the content review');
  }
  await client.login();authenticated=true;
  const plan=await planGuideImport(bundle,client,options);
  const paths=[...bundle.guides.map(g=>'/huong-dan/'+g.slug+'/'),'/sitemap.xml','/wiki/thuoc/potion%3A1/kim-sang-duoc-tieu/'];
  const publicState=()=>readPublicState(origin,paths);
  const apply=args.includes('--apply'),before=apply?await publicState():null;
  const results=apply?await applyGuideImport(plan,client):plan.map(p=>({slug:p.slug,action:p.action,id:p.body.id,revision:p.body.expectedRevision}));
  const after=apply?await publicState():null;
  if(apply&&JSON.stringify(before)!==JSON.stringify(after))throw new Error('Public output changed during draft import; investigate before continuing');
  const environment=origin.includes('portal-staging.')?'staging':origin.includes('vltk-web.khoa-')?'production':'local';
  const report={origin,applied:apply,complete:true,bundleSha256:proof.bundleSha256,checkedAt:new Date().toISOString(),results,publicUnchanged:apply?true:null,publicBefore:before,publicAfter:after};
  writeFileSync('docs/portal-wiki/evidence/content-import-'+environment+(apply?'':'-plan')+'.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({origin,applied:apply,complete:true,results,publicUnchanged:report.publicUnchanged}));
}catch(e){console.error('Guide import failed: '+e.message);process.exitCode=1;}
finally{if(authenticated)try{await client.logout();}catch{console.error('CMS logout failed; revoke the import account before finishing');process.exitCode=1;}}
