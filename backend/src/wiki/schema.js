// Only this projection may cross the public boundary; provenance stays internal.
const KINDS = new Set(['map','monster','medicine','item','guide','activity','faction','skill']);
const ROOT = ['schemaVersion','dataVersion','generatedAt','verifiedAt','sourceManifest','entries','review'];
const ENTRY = ['key','kind','sourceId','slug','name','aliases','summary','icon','facts','relations','verification','verifiedAt'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const string = value => typeof value === 'string' && value.length > 0 && value.length <= 2000;
export const validDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value.replace(/Z$/, value.includes('.') ? 'Z' : '.000Z');
const validIcon = value => value === '' || (typeof value === 'string' && /^\/assets\/[a-zA-Z0-9_/-]+\.(png|webp|jpg)$/.test(value));

export function validateCatalog(catalog) {
  const errors=[];
  const error=(code,key,field)=>errors.push({code,...(key?{key}:{}),...(field?{field}:{})});
  const fields=(value,allowed,key)=>{for(const field of Object.keys(value))if(!allowed.includes(field))error('UNKNOWN_FIELD',key,field);};
  if(!object(catalog))return {ok:false,errors:[{code:'INVALID_CATALOG'}]};
  fields(catalog,ROOT);
  if(catalog.schemaVersion!==1)error('INVALID_SCHEMA_VERSION');
  if(!/^[a-f0-9]{64}$/.test(catalog.dataVersion||''))error('INVALID_VERSION');
  for(const field of ['generatedAt','verifiedAt'])if(!validDate(catalog[field]))error('INVALID_DATE',null,field);
  if(!Array.isArray(catalog.sourceManifest)||catalog.sourceManifest.length===0)error('INVALID_MANIFEST');
  else for(const source of catalog.sourceManifest)if(!object(source)||!string(source.path)||!/^[a-f0-9]{64}$/.test(source.sha256||''))error('INVALID_MANIFEST');
  if(!Array.isArray(catalog.entries))return {ok:false,errors:[...errors,{code:'INVALID_ENTRIES'}]};
  const keys=new Set();
  for(const e of catalog.entries){
    if(!object(e)){error('INVALID_ENTRY');continue;}
    fields(e,ENTRY,e.key);
    if(keys.has(e.key))error('DUPLICATE_KEY',e.key);keys.add(e.key);
    if(!KINDS.has(e.kind))error('INVALID_KIND',e.key);
    if(typeof e.sourceId!=='string'||!/^[a-zA-Z0-9:_-]{1,100}$/.test(e.sourceId)||e.key!==`${e.kind}:${e.sourceId}`)error('INVALID_KEY',e.key);
    if(typeof e.slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)||e.slug.length>160)error('INVALID_SLUG',e.key);
    for(const field of ['name','summary'])if(!string(e[field]))error('INVALID_TEXT',e.key,field);
    if(!Array.isArray(e.aliases)||e.aliases.some(a=>!string(a)))error('INVALID_ALIASES',e.key);
    if(!validIcon(e.icon))error('INVALID_ICON',e.key);
    if(!validDate(e.verifiedAt))error('INVALID_DATE',e.key,'verifiedAt');
    if(!['verified','needs-review'].includes(e.verification))error('INVALID_VERIFICATION',e.key);
    if(!Array.isArray(e.facts))error('INVALID_FACTS',e.key);
    else for(const fact of e.facts){
      if(!object(fact)){error('INVALID_FACT',e.key);continue;}
      fields(fact,['label','value','unit'],e.key);
      if(!string(fact.label)||!(typeof fact.value==='boolean'||typeof fact.value==='string'&&fact.value.length<=2000||typeof fact.value==='number'&&Number.isFinite(fact.value))||(fact.unit!==undefined&&!string(fact.unit)))error('INVALID_FACT',e.key);
    }
    if(!Array.isArray(e.relations))error('INVALID_RELATIONS',e.key);
    else for(const relation of e.relations){
      if(!object(relation)){error('INVALID_RELATION',e.key);continue;}
      fields(relation,['type','targetKey'],e.key);
      if(!string(relation.type)||!string(relation.targetKey))error('INVALID_RELATION',e.key);
    }
  }
  for(const e of catalog.entries)if(object(e)&&Array.isArray(e.relations))for(const r of e.relations)if(object(r)&&!keys.has(r.targetKey))error('BROKEN_RELATION',e.key);
  return {ok:errors.length===0,errors};
}

export function publicCatalog(catalog) {
  const result=validateCatalog(catalog);
  if(!result.ok)throw new Error(result.errors.map(e=>e.code).join(', '));
  const entries=catalog.entries.filter(e=>e.verification==='verified');
  const keys=new Set(entries.map(e=>e.key));
  if(entries.some(e=>e.relations.some(r=>!keys.has(r.targetKey))))throw new Error('BROKEN_RELATION: unpublished target');
  return structuredClone({schemaVersion:1,dataVersion:catalog.dataVersion,generatedAt:catalog.generatedAt,verifiedAt:catalog.verifiedAt,entries});
}

export function getEntry(catalog,key) { return catalog.entries.find(e=>e.key===key)||null; }
