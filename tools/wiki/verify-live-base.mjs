import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,posix} from 'node:path';
const base='7b85c2b78a8c05741607ae9ccd79a72ff00121cf';
const root=readFileSync('backups/portal-wiki/latest-runtime.txt','utf8').trim();
const map=JSON.parse(readFileSync(join(root,'index.js.map'),'utf8'));
const normalize=text=>text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const matched=[],different=[],unmapped=[];
for(let i=0;i<map.sources.length;i++){
  const file=posix.normalize('backend/'+map.sources[i].replaceAll('\\','/'));
  if(!/^(backend\/src\/|portal\/src\/|assets\/data\/|src\/game\/)/.test(file)){unmapped.push(file);continue;}
  let source;try{source=execFileSync('git',['show',base+':'+file],{encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{different.push(file);continue;}
  if(typeof map.sourcesContent[i]!=='string'||normalize(source)!==normalize(map.sourcesContent[i]))different.push(file);else matched.push(file);
}
const capture=JSON.parse(readFileSync('docs/portal-wiki/evidence/production-runtime-capture.json','utf8'));
const result={base,version:capture.version,matchedModules:matched.length,different,unmapped,backendEntryMatched:matched.includes('backend/src/index.js'),normalization:'BOM and CRLF only'};
result.ok=!different.length&&result.backendEntryMatched&&matched.includes('backend/src/util.js')&&!unmapped.length;
writeFileSync('docs/portal-wiki/evidence/production-base-verification.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
if(!result.ok)process.exitCode=1;
