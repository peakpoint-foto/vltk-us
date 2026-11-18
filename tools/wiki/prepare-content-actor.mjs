// A temporary editor identity for an attributable import, never a game administrator.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const environment=process.argv[2];
if(!['staging','production'].includes(environment))throw new Error('Select staging or production');
const origin=environment==='staging'?'https://vltk-web-portal-staging.khoa-vnd92.workers.dev':'https://vltk-web.khoa-vnd92.workers.dev';
mkdirSync('backups/portal-wiki',{recursive:true});
const prefix='backups/portal-wiki/content-actor-'+environment,file=prefix+'.json';
let credentials;try{credentials=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{username:'content_'+randomBytes(6).toString('hex'),password:randomBytes(32).toString('base64url'),created:false};}catch{throw new Error('Invalid private import identity file');}
if(!/^content_[a-f0-9]{12}$/.test(credentials.username)||typeof credentials.password!=='string'||credentials.password.length<32)throw new Error('Invalid import identity file');
writeFileSync(file,JSON.stringify(credentials));
const target=`SELECT id FROM users WHERE ten='${credentials.username}'`;
writeFileSync(prefix+'-grant.sql',`DELETE FROM khoa_tk WHERE user_id IN (${target});\nINSERT INTO portal_roles(user_id,role) SELECT id,'editor' FROM users WHERE ten='${credentials.username}' ON CONFLICT(user_id) DO UPDATE SET role='editor';\nINSERT INTO portal_audit(user_id,action,target) SELECT id,'content.import.access.grant','phase-E2' FROM users WHERE ten='${credentials.username}';\n`);
writeFileSync(prefix+'-lock.sql',`INSERT INTO khoa_tk(user_id,ly_do,boi,luc) SELECT id,'Content import completed','portal-release',datetime('now') FROM users WHERE ten='${credentials.username}' ON CONFLICT(user_id) DO UPDATE SET den=NULL,ly_do=excluded.ly_do;\nDELETE FROM portal_roles WHERE user_id IN (${target});\nINSERT INTO portal_account_versions(user_id,version) SELECT id,1 FROM users WHERE ten='${credentials.username}' ON CONFLICT(user_id) DO UPDATE SET version=version+1;\nINSERT INTO portal_audit(user_id,action,target) SELECT id,'content.import.access.revoke','phase-E2' FROM users WHERE ten='${credentials.username}';\n`);
if(!credentials.created){
  let response;try{response=await fetch(origin+'/api/dang-ky',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({ten:credentials.username,mk:credentials.password})});}catch{throw new Error('Import registration network failure; keep the private identity file and investigate before retrying');}
  if(!response.ok)throw new Error('Import identity registration returned HTTP '+response.status+'; keep the private file and investigate before retrying');
  credentials.created=true;writeFileSync(file,JSON.stringify(credentials));
}
console.log(JSON.stringify({environment,credentialsFile:file,grantFile:prefix+'-grant.sql',lockFile:prefix+'-lock.sql',rolesPending:true}));
