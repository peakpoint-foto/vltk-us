import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalog, verifySources } from './adapters.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const manifest=JSON.parse(readFileSync(resolve(root,'tools/wiki/source-manifest.json'),'utf8'));
const files=new Map();
for(const source of manifest.sources){
  const path=resolve(root,source.path);
  const rel=relative(root,path);
  if(rel.startsWith('..')||resolve(path)===root)throw new Error('source outside workspace');
  files.set(source.path,readFileSync(path));
}
verifySources(manifest,files);
const sources={medicines:JSON.parse(files.get('assets/data/thuoc.json')),heal:JSON.parse(files.get('backend/src/thuoc-heal.json'))};
const catalog=buildCatalog({sources,manifest,generatedAt:new Date().toISOString()});
const target=resolve(root,'backend/src/wiki/catalog.generated.json');
// Validation completed before writing; rename prevents a truncated live artifact.
writeFileSync(target+'.tmp',JSON.stringify(catalog,null,2)+'\n');
renameSync(target+'.tmp',target);
console.log(`${catalog.entries.length} verified; ${catalog.review.length} held for review; ${catalog.dataVersion}`);
