// Real staging data stays inside ignored backups/. Only aggregate evidence is emitted.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync,mkdtempSync,realpathSync} from 'node:fs';
import {resolve,relative,join,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
const privateRoot=realpathSync(resolve('backups/portal-wiki'));
const input=realpathSync(resolve(process.argv[2]||readFileSync(join(privateRoot,'latest-staging-export.txt'),'utf8').trim()));
const environment=process.argv[3]==='production'?'production':'staging';
const migration=environment==='production'?'portal/migrations/0014_cms_revisions.sql':'backend/staging-migrations/0018_cms_revisions.sql';
const relativeInput=relative(privateRoot,input);
if(isAbsolute(relativeInput)||relativeInput==='..'||relativeInput.startsWith('..'+sep))throw new Error('Backup must stay in private directory');
const folder=mkdtempSync(join(privateRoot,'rehearsal-')),dbFile=join(folder,'copy.sqlite');
const db=new DatabaseSync(dbFile),source=readFileSync(input);
const hash=value=>createHash('sha256').update(value).digest('hex');
const tables=['portal_posts','users','characters'];
const before={};let result;
try {
  db.exec(source.toString('utf8'));
  for(const table of tables){
    const columns=db.prepare(`PRAGMA table_info("${table}")`).all().map(c=>c.name);
    const projection=columns.map(c=>'"'+c.replaceAll('"','""')+'"').join(',');
    const query=`SELECT ${projection} FROM "${table}" ORDER BY ${projection}`;
    const rows=db.prepare(query).all();before[table]={query,count:rows.length,hash:hash(JSON.stringify(rows))};
  }
  db.exec(readFileSync(migration,'utf8'));
  result={environment,backupSha256:hash(source),restored:true,migration,tables:{}};
  for(const table of tables){
    const rows=db.prepare(before[table].query).all();const unchanged=before[table].hash===hash(JSON.stringify(rows));
    result.tables[table]={rows:rows.length,unchanged};if(!unchanged)throw new Error('Migration changed existing data');
  }
  result.cmsTables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('portal_roles','portal_post_state','portal_post_revisions','portal_post_entities') ORDER BY name").all().map(r=>r.name);
  if(result.cmsTables.length!==4)throw new Error('Incomplete CMS schema');
  if(db.prepare('PRAGMA foreign_key_check').all().length)throw new Error('Foreign key validation failed');
} finally {db.close();}
// Reopen the persisted copy to verify restoration, not just a transient in-memory query.
const reopened=new DatabaseSync(dbFile,{readOnly:true});
try {
  if(reopened.prepare('SELECT COUNT(*) AS n FROM users').get().n!==before.users.count)throw new Error('Reopened copy mismatch');
  if(reopened.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('portal_roles','portal_post_state','portal_post_revisions','portal_post_entities')").get().n!==4)throw new Error('Reopened schema mismatch');
  if(reopened.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw new Error('Restored copy integrity failed');
}
finally {reopened.close();}
result.reopenedAndIntegrityVerified=true;
writeFileSync(`docs/portal-wiki/evidence/cms-${environment}-migration-copy.json`,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
