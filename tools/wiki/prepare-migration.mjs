import {resolve,join} from 'node:path';
import {mkdirSync,mkdtempSync,copyFileSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=resolve('backups/portal-wiki');mkdirSync(root,{recursive:true});
const folder=mkdtempSync(join(root,'migration-only-')),result={};
for(const [environment,name,id,file] of [
  ['staging','vltk-web-staging','cd2055f2-e56a-44ef-b6d4-a8a48ff16a36','backend/staging-migrations/0018_cms_revisions.sql'],
  ['production','vltk-web','ca20f8e0-e28e-4c02-aaf9-d4f0be0703da','portal/migrations/0014_cms_revisions.sql']
]){
  const directory=join(folder,environment);mkdirSync(directory);const filename=file.split('/').at(-1);copyFileSync(file,join(directory,filename));
  const config=join(folder,environment+'.toml');
  writeFileSync(config,`name = "portal-schema-migration"\ncompatibility_date = "2026-01-01"\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "${name}"\ndatabase_id = "${id}"\nmigrations_dir = "${directory.replaceAll('\\','/')}"\n`);
  result[environment]={database:name,config,migration:filename,sha256:createHash('sha256').update(readFileSync(file)).digest('hex')};
}
writeFileSync(join(root,'latest-migration-config.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
