import { createHash } from 'node:crypto';
import { validateCatalog, validDate } from '../../backend/src/wiki/schema.js';
import {buildGameEntries,GAME_SOURCES} from './game-adapters.mjs';

export const hash = value => createHash('sha256').update(value).digest('hex');
export const REQUIRED_SOURCES = ['assets/data/thuoc.json','backend/src/thuoc-heal.json','backend/src/drink.js'];
const object = value => value !== null && typeof value==='object' && !Array.isArray(value);
function validateManifest(manifest,gameRequired=false) {
  if(!Array.isArray(manifest.sources))throw new Error('missing source manifest');
  const profiles=manifest.profiles||[];if(!Array.isArray(profiles)||profiles.some(p=>p!=='world-v1'))throw Error('invalid source profiles');
  const paths=new Set();
  for(const source of manifest.sources){
    if(!object(source)||typeof source.path!=='string'||!/^[a-f0-9]{64}$/.test(source.sha256||''))throw new Error('invalid source manifest');
    if(paths.has(source.path))throw new Error(`duplicate source: ${source.path}`);
    paths.add(source.path);
  }
  for(const path of [...REQUIRED_SOURCES,...(gameRequired||profiles.includes('world-v1')?GAME_SOURCES:[])])if(!paths.has(path))throw new Error(`missing source dependency: ${path}`);
}
export function canonical(value) {
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
  return JSON.stringify(value);
}
export function verifySources(manifest, files) {
  validateManifest(manifest);
  for(const source of manifest.sources){
    if(!files.has(source.path))throw new Error(`missing source: ${source.path}`);
    if(hash(files.get(source.path))!==source.sha256)throw new Error(`changed source: ${source.path}`);
  }
}
const slug = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

export function buildCatalog({sources,manifest,generatedAt}) {
  validateManifest(manifest,!!sources.game);
  if(!!sources.game!==!!manifest.profiles?.includes('world-v1'))throw Error('World profile and source data must be provided together');
  if(!validDate(manifest.verifiedAt)||!validDate(generatedAt))throw new Error('invalid verification/build date');
  if(!object(sources.medicines?.items)||!object(sources.heal?.heal))throw new Error('invalid medicine source maps');
  const entries=[],review=[];
  for(const sourceId of Object.keys(sources.medicines.items))if(!Object.hasOwn(sources.heal.heal,sourceId))review.push({sourceId,reason:'Chưa có dữ liệu hồi phục từ máy chủ'});
  for(const [sourceId,effect] of Object.entries(sources.heal.heal).sort(([a],[b])=>a.localeCompare(b,'en'))){
    if(!object(effect))throw new Error(`invalid heal source: ${sourceId}`);
    const source=sources.medicines.items[sourceId];
    if(!source||typeof source.n!=='string')throw new Error(`missing medicine metadata: ${sourceId}`);
    const facts=[];
    for(const [field,label] of [['hp','Hồi sinh lực tối đa mỗi lần dùng'],['mp','Hồi nội lực tối đa mỗi lần dùng']]){
      if(effect[field]===undefined)continue;
      const pair=effect[field];
      if(!Array.isArray(pair)||pair.length!==2||pair.some(n=>!Number.isSafeInteger(n)||n<=0)||!Number.isSafeInteger(pair[0]*pair[1]))throw new Error(`invalid heal: ${sourceId}.${field}`);
      facts.push({label,value:pair[0]*pair[1],unit:'điểm'});
    }
    if(!facts.length){review.push({sourceId,reason:'Chưa có cơ chế hồi thể lực được máy chủ xác nhận'});continue;}
    entries.push({key:`medicine:${sourceId}`,kind:'medicine',sourceId,slug:slug(source.n),name:source.n,aliases:[],summary:'Thuốc hồi phục trong bản web; lượng thực nhận phụ thuộc sinh lực hoặc nội lực còn thiếu.',icon:'',facts,relations:[],verification:'verified',verifiedAt:manifest.verifiedAt});
  }
  if(sources.game){const game=buildGameEntries({game:sources.game,verifiedAt:manifest.verifiedAt});entries.push(...game.entries);review.push(...game.review);}
  const dataVersion=hash(canonical({schemaVersion:1,sources,manifest,entries}));
  const result={schemaVersion:1,dataVersion,generatedAt,verifiedAt:manifest.verifiedAt,sourceManifest:manifest.sources,entries,review};
  const validation=validateCatalog(result);
  if(!validation.ok)throw new Error(validation.errors.map(e=>`${e.code}:${e.key||''}`).join(', '));
  return result;
}
