// Raw IDs belong to a group. UI references carry both parts without changing API IDs.
const prefix='lookup:';
export const lookupRef=(groupId,itemId)=>prefix+JSON.stringify([String(groupId),String(itemId)]);
export function findLookup(catalog,reference){
  const groups=catalog?.nhom||[];
  if(typeof reference==='string'&&reference.startsWith(prefix)){
    let parts;try{parts=JSON.parse(reference.slice(prefix.length));}catch{return [null,null];}
    if(!Array.isArray(parts)||parts.length!==2||parts.some(p=>typeof p!=='string'))return [null,null];
    const group=groups.find(g=>g.id===parts[0]),item=group?.muc.find(m=>m.id===parts[1]);
    return item?[group,item]:[null,null];
  }
  // Compatibility for existing callers which pass an unqualified legacy ID.
  for(const group of groups){const item=group.muc.find(m=>m.id===reference);if(item)return [group,item];}
  return [null,null];
}
