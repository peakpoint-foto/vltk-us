import { readFileSync, writeFileSync, renameSync, realpathSync } from 'node:fs';
import { resolve, dirname, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalog, verifySources } from './adapters.mjs';
import {GAME_FILES} from './game-adapters.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const sourceRoot=realpathSync(process.env.WIKI_SOURCE_ROOT||root);
const manifest=JSON.parse(readFileSync(resolve(root,'tools/wiki/source-manifest.json'),'utf8'));
const files=new Map();
for(const source of manifest.sources){
  const path=realpathSync(resolve(sourceRoot,source.path));
  const rel=relative(sourceRoot,path);
  if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep)||path===sourceRoot)throw new Error('source outside selected root');
  files.set(source.path,readFileSync(path));
}
verifySources(manifest,files);
const json=path=>{try{return JSON.parse(files.get(path));}catch{throw Error('Invalid JSON source: '+path);}};
const sources={medicines:json('assets/data/thuoc.json'),heal:json('backend/src/thuoc-heal.json')};
if(manifest.profiles?.includes('world-v1'))sources.game=Object.fromEntries(Object.entries(GAME_FILES).map(([key,path])=>[key,json(path)]));
const catalog=buildCatalog({sources,manifest,generatedAt:new Date().toISOString()});
const target=resolve(root,'backend/src/wiki/catalog.generated.json');
// Validation completed before writing; rename prevents a truncated live artifact.
writeFileSync(target+'.tmp',JSON.stringify(catalog,null,2)+'\n');
renameSync(target+'.tmp',target);
console.log(`${catalog.entries.length} verified; ${catalog.review.length} held for review; ${catalog.dataVersion}`);
