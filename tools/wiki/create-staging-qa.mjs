import {randomBytes} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const origin=process.env.PORTAL_QA_ORIGIN||'https://vltk-web-portal-staging.khoa-vnd92.workers.dev';
if(new URL(origin).hostname!=='vltk-web-portal-staging.khoa-vnd92.workers.dev')throw new Error('QA setup is restricted to dedicated portal staging');
const nonce=randomBytes(4).toString('hex'),credentials={editor:'pedit_'+nonce,admin:'padmin_'+nonce,password:randomBytes(24).toString('base64url')};
mkdirSync('backups/portal-wiki',{recursive:true});
for(const name of [credentials.editor,credentials.admin]){
  const response=await fetch(origin+'/api/dang-ky',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({ten:name,mk:credentials.password})});
  if(!response.ok)throw new Error('Staging QA registration failed with status '+response.status);
}
writeFileSync('backups/portal-wiki/staging-qa.json',JSON.stringify(credentials));
writeFileSync('backups/portal-wiki/grant-staging-qa.sql',`UPDATE users SET admin=1 WHERE ten='${credentials.admin}';\nINSERT INTO portal_roles(user_id,role) SELECT id,'editor' FROM users WHERE ten='${credentials.editor}';\n`);
writeFileSync('backups/portal-wiki/lock-staging-qa.sql',`INSERT INTO khoa_tk(user_id,ly_do,boi,luc) SELECT id,'Portal QA completed','portal-release',datetime('now') FROM users WHERE ten IN ('${credentials.editor}','${credentials.admin}') ON CONFLICT(user_id) DO UPDATE SET den=NULL,ly_do=excluded.ly_do;\nUPDATE users SET admin=0 WHERE ten IN ('${credentials.editor}','${credentials.admin}');\nDELETE FROM portal_roles WHERE user_id IN (SELECT id FROM users WHERE ten IN ('${credentials.editor}','${credentials.admin}'));\n`);
console.log(JSON.stringify({created:2,credentialsFile:resolve('backups/portal-wiki/staging-qa.json'),rolesPending:true}));
