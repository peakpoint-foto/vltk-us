// Keep groups, IDs and private game-only entries; replace only verified public facts.
import {formatFactValue} from './facts.js';
const kinds={banDo:'map',quai:'monster',thuoc:'medicine',vatPham:'item',huongDan:'guide'};
export function toLegacyCatalog(catalog,legacy) {
  const entries=new Map(catalog.entries.map(e=>[e.key,e]));
  const result=structuredClone(legacy);
  for(const group of result.nhom)for(const item of group.muc){
    const entry=entries.get(`${kinds[group.id]}:${item.id}`);
    if(!entry)continue;
    item.ten=entry.name;item.tom=entry.summary;item.tim=[entry.name,...entry.aliases].join(' ');
    item.noi=[{p:entry.summary},...entry.facts.map(f=>({p:`${f.label}: ${formatFactValue(f.value)}${f.unit?' '+f.unit:''}`}))];
    // Legacy icon paths are relative to assets/web/icon; preserve their namespace.
  }
  for(const group of result.nhom){
    const ids=new Set(group.muc.map(item=>item.id)),kind=kinds[group.id];
    for(const entry of catalog.entries.filter(e=>e.kind===kind).sort((a,b)=>a.sourceId<b.sourceId?-1:a.sourceId>b.sourceId?1:0)){
      if(ids.has(entry.sourceId))continue;
      group.muc.push({id:entry.sourceId,ten:entry.name,ic:'',tom:entry.summary,tim:[entry.name,...entry.aliases].join(' '),noi:[{p:entry.summary},...entry.facts.map(f=>({p:`${f.label}: ${formatFactValue(f.value)}${f.unit?' '+f.unit:''}`}))]});ids.add(entry.sourceId);
    }
  }
  result.v=`wiki-${catalog.dataVersion}-${legacy.v}`;
  result.luc=Date.parse(catalog.verifiedAt);
  return result;
}
