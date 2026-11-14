// Placement/count are local. Restrictions, expiry and all custom attributes
// participate in stack identity. Ground envelope fields are stripped on transfer.
export function itemData(item,transfer=false){
  const omit=new Set(['u','n','x','y',...(transfer?['g','z','t','sl','groundOwner']:[])]);
  return Object.fromEntries(Object.entries(item).filter(([key])=>!omit.has(key)).sort(([a],[b])=>a.localeCompare(b)));
}
export const stackIdentity=item=>JSON.stringify(itemData(item));
