// Uses the existing Wrangler authentication without logging or persisting its token.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve,join,dirname,relative,isAbsolute,sep} from 'node:path';
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
function metadata(command){
  let raw;try{raw=execFileSync('powershell.exe',['-NoProfile','-Command',command],{encoding:'utf8',stdio:['pipe','pipe','pipe']});}catch{throw new Error('Wrangler metadata command failed');}
  try{return JSON.parse(raw);}catch{throw new Error('Wrangler metadata was not JSON');}
}
const auth=metadata('npx --no-install wrangler auth token --json'),profile=metadata('npx --no-install wrangler whoami --json');
if(profile.accounts?.length!==1||!auth.token)throw new Error('Cannot select the configured Cloudflare account');
const account=profile.accounts[0].id;if(!/^[a-f0-9]{32}$/.test(account))throw new Error('Invalid account metadata');
const latest=()=>metadata('npx --no-install wrangler deployments list --config backend/wrangler.toml --json').sort((a,b)=>a.created_on.localeCompare(b.created_on)).at(-1);
const before=latest();if(before.versions.length!==1||before.versions[0].percentage!==100)throw new Error('Expected one production version');
const headers={Authorization:'Bearer '+auth.token};
const response=await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/vltk-web`,{headers,signal:AbortSignal.timeout(30000)});
if(!response.ok)throw new Error('Runtime download HTTP '+response.status);
const root=resolve('backups/portal-wiki');mkdirSync(root,{recursive:true});const directory=mkdtempSync(join(root,'live-code-')),modules=[];
const hash=b=>createHash('sha256').update(b).digest('hex');
if((response.headers.get('Content-Type')||'').includes('multipart')){
  const form=await response.formData();
  for(const [name,value] of form){
    const file=resolve(directory,name),rel=relative(directory,file);if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep))throw new Error('Invalid runtime module path');
    mkdirSync(dirname(file),{recursive:true});const bytes=typeof value==='string'?Buffer.from(value):Buffer.from(await value.arrayBuffer());writeFileSync(file,bytes);modules.push({name,bytes:bytes.length,sha256:hash(bytes)});
  }
} else {const bytes=Buffer.from(await response.arrayBuffer());writeFileSync(join(directory,'index.js'),bytes);modules.push({name:'index.js',bytes:bytes.length,sha256:hash(bytes)});}
const after=latest();if(after.id!==before.id)throw new Error('Production changed during runtime capture');
const report={deployment:before.id,version:before.versions[0].version_id,modules,capturedAt:new Date().toISOString()};
writeFileSync(join(root,'latest-runtime.txt'),directory);writeFileSync('docs/portal-wiki/evidence/production-runtime-capture.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
