// Keep groups, IDs and private game-only entries; replace only verified public facts.
const kinds={banDo:'map',quai:'monster',thuoc:'medicine',vatPham:'item',huongDan:'guide'};
export function toLegacyCatalog(catalog,legacy) {
  const entries=new Map(catalog.entries.map(e=>[e.key,e]));
  const result=structuredClone(legacy);
  for(const group of result.nhom)for(const item of group.muc){
    const entry=entries.get(`${kinds[group.id]}:${item.id}`);
    if(!entry)continue;
    item.ten=entry.name;item.tom=entry.summary;item.tim=[entry.name,...entry.aliases].join(' ');
    item.noi=[{p:entry.summary},...entry.facts.map(f=>({p:`${f.label}: ${f.value}${f.unit?' '+f.unit:''}`}))];
    // Legacy icon paths are relative to assets/web/icon; preserve their namespace.
  }
  result.v=`wiki-${catalog.dataVersion}-${legacy.v}`;
  result.luc=Date.parse(catalog.verifiedAt);
  return result;
}
