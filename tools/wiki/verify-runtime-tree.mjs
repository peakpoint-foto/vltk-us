import {readdirSync,lstatSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const scopes=['backend/src','src','assets','portal'];
function files(root,path){
  const directory=join(root,path);if(!existsSync(directory))return [];
  if(lstatSync(directory).isSymbolicLink())throw Error('Runtime directory link: '+path);
  const found=[];for(const entry of readdirSync(directory,{withFileTypes:true})){const p=path+'/'+entry.name;if(entry.isSymbolicLink())throw Error('Runtime entry link: '+p);if(entry.isDirectory())found.push(...files(root,p));else if(entry.isFile())found.push(p);}
  return found;
}
function bytes(root,path){
  let value=readFileSync(join(root,path));if(/\.(?:js|mjs|json|css|html|svg|webmanifest)$/.test(path)){if(value[0]===239&&value[1]===187&&value[2]===191)value=value.subarray(3);value=Buffer.from(value.toString('latin1').replace(/\r\n/g,'\n'),'latin1');}return value;
}
const excluded=p=>/^portal\/(?:docs|migrations|test|tools)\//.test(p)||/^portal\/(?:package(?:-lock)?\.json|wrangler\.local\.toml)$/.test(p);
export function runtimeInventory(root){
  const configs=['backend/wrangler.toml','backend/wrangler.portal-staging.toml'].filter(p=>existsSync(join(root,p)));
  for(const p of configs){const entry=lstatSync(join(root,p));if(entry.isSymbolicLink()||!entry.isFile())throw Error('Runtime config must be a regular file: '+p);}
  return [...scopes.flatMap(p=>files(root,p)).filter(p=>!excluded(p)),...configs];
}
export function retainedMedia(p){return (/^assets\/(?!data\/)/.test(p)||p.startsWith('portal/public/'))&&/\.(?:png|webp|jpg|jpeg|gif|ico|ttf|woff2?|spr|mp3|wav)$/i.test(p);}
export function verifyRuntimeTree({expectedRoot,actualRoot,overlayFiles=[],allowedRootDirectories,retainedPublicFiles=[]}){
  const overlays=new Set(overlayFiles),expected=new Set(runtimeInventory(expectedRoot));
  const directories=allowedRootDirectories||readdirSync(expectedRoot,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name);
  for(const entry of readdirSync(actualRoot,{withFileTypes:true}))if(entry.isSymbolicLink()||(entry.isDirectory()&&!directories.includes(entry.name)))throw Error('Unexpected root runtime directory: '+entry.name);
  const rootFiles=root=>readdirSync(root,{withFileTypes:true}).filter(e=>e.isFile()).map(e=>e.name);
  for(const p of rootFiles(expectedRoot))expected.add(p);
  if(!expected.size)throw Error('Runtime baseline is empty');
  const actual=new Set(runtimeInventory(actualRoot));
  for(const p of rootFiles(actualRoot))actual.add(p);
  const retained=new Map();for(const item of retainedPublicFiles){
    if(!/^(?:assets\/(?!data\/)|portal\/public\/)/.test(item.path)||!item.path.split('/').every(s=>/^[A-Za-z0-9_.-]+$/.test(s)&&s!=='.'&&s!=='..')||!/^[a-f0-9]{64}$/.test(item.sha256)||retained.has(item.path))throw Error('Invalid retained asset proof');
    retained.set(item.path,item.sha256);
  }
  const manifest=[];
  for(const p of actual)if(!expected.has(p)&&!overlays.has(p)&&!retainedMedia(p)){
    const sha256=createHash('sha256').update(readFileSync(join(actualRoot,p))).digest('hex');
    if(retained.get(p)!==sha256)throw Error('Unexpected runtime entry: '+p);
    manifest.push({path:p,sha256});retained.delete(p);
  }
  if(retained.size)throw Error('Unused retained asset proof');
  for(const p of [...expected].sort()){
    if(overlays.has(p))continue;
    if(!actual.has(p))throw Error('Missing baseline runtime: '+p);
    const wanted=bytes(expectedRoot,p),got=bytes(actualRoot,p);if(!wanted.equals(got))throw Error('Runtime differs from baseline: '+p);
    manifest.push({path:p,sha256:createHash('sha256').update(wanted).digest('hex')});
  }
  return {verifiedFiles:manifest.length,manifestSha256:createHash('sha256').update(JSON.stringify(manifest.sort((a,b)=>a.path.localeCompare(b.path)))).digest('hex'),scopes,normalization:'UTF-8 BOM and CRLF only for Git baseline; retained public files require exact bytes',staticMedia:'Untracked raster/font/sound/SPR assets retained without rehashing; active files and metadata require Git or live production proof'};
}
