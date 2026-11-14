const KINDS=new Set(['map','monster','medicine','item','guide','activity','faction','skill']);
export const normalizeSearch=text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().trim().replace(/\s+/g,' ');
export function searchCatalog(catalog,{q='',kind='',page=1,pageSize=20}={}) {
  if(typeof q!=='string'||q.length>120||!Number.isSafeInteger(page)||page<1||page>100000||pageSize!==20||kind&&!KINDS.has(kind))throw Object.assign(new Error('Tìm kiếm chưa hợp lệ'),{status:400});
  const term=normalizeSearch(q);
  const ranked=[];
  for(const entry of catalog.entries){
    if(kind&&entry.kind!==kind)continue;
    const name=normalizeSearch(entry.name),aliases=entry.aliases.map(normalizeSearch);
    const score=!term?0:name===term?5:name.startsWith(term)?4:name.includes(term)?3:aliases.some(a=>a.includes(term))?2:normalizeSearch(entry.summary).includes(term)?1:-1;
    if(score>=0)ranked.push({entry,score});
  }
  ranked.sort((a,b)=>b.score-a.score||(a.entry.key<b.entry.key?-1:a.entry.key>b.entry.key?1:0));
  return {items:ranked.slice((page-1)*pageSize,page*pageSize).map(r=>r.entry),total:ranked.length,page};
}
