export const GAME_FILES={maps:'assets/web/map/map.json',full:'assets/web/map/full/index.json',mapInfo:'assets/data/maplist.json',zoneMobs:'assets/data/zone-mobs.json',names:'backend/src/ten-ban-do.json',validZones:'backend/src/zone-hop-le.json',levels:'backend/src/bai-cap.json',monsters:'assets/data/monsters.json',health:'backend/src/mob-hp.json',items:'assets/data/vat-pham.json',legacy:'backend/src/tra-cuu.json'};
export const GAME_SOURCES=[...Object.values(GAME_FILES),'src/game/main.js','src/game/map.js','src/game/world.js','backend/src/zone.js','backend/src/mobhp.js','backend/src/api/nhip.js','src/game/itemdb.js','backend/src/thanh.js','backend/src/api/do.js'];
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const slug=name=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const kinds={chính:'Khu vực chính',phụ:'Khu vực phụ',thành:'Thành thị',thôn:'Thôn trấn'};
const terrain={City:'Thành thị',Capital:'Kinh thành',Country:'Thôn trấn',Village:'Thôn trấn',Town:'Thị trấn',Field:'Ngoại thành',Cave:'Hang động',Tong:'Khu môn phái'};
const elements=['Kim','Mộc','Thủy','Hỏa','Thổ'];
const keyOrder=(a,b)=>a<b?-1:a>b?1:0;
const pair=value=>Array.isArray(value)&&value.length===2&&value.every(n=>Number.isSafeInteger(n)&&n>0)&&value[0]<=value[1];
const normalized=name=>name.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
export function buildGameEntries({game,verifiedAt}){
  if(!object(game)||!object(game.maps?.maps)||!Array.isArray(game.maps?.zones)||!object(game.full?.maps)||!Array.isArray(game.full?.zones)||!object(game.mapInfo?.maps)||!object(game.zoneMobs)||!object(game.names)||!Array.isArray(game.validZones?.zone)||!object(game.levels?.bai)||!object(game.monsters?.mons)||!object(game.health?.mobs)||!object(game.health?.pool)||!object(game.items?.items)||!Array.isArray(game.legacy?.nhom))throw Error('Invalid game source maps');
  const entries=[],held=new Map(),published=new Map(),geometry={...game.maps.maps,...game.full.maps},zones=[...game.maps.zones];
  const hold=(kind,sourceId,reason)=>{const key=kind+':'+sourceId;if(!held.has(key)&&!published.has(key))held.set(key,{key,kind,sourceId:String(sourceId),reason});};
  for(const z of game.full.zones)if(!zones.some(old=>old.map===z.map))zones.push(z);
  const zoneIds=new Set(),valid=new Set(game.validZones.zone),mapSpawns=new Map(),rawSpawns=new Set();
  const entry=(kind,sourceId,name,summary,facts)=>({key:kind+':'+sourceId,kind,sourceId:String(sourceId),slug:slug(name),name,aliases:[],summary,icon:'',facts,relations:[],verification:'verified',verifiedAt});
  const publish=e=>{entries.push(e);published.set(e.key,e);};
  for(const z of zones){
    if(!object(z)||!Number.isSafeInteger(z.id)||z.id<1||typeof z.n!=='string'||!z.n.trim()||typeof z.map!=='string')throw Error('Invalid runtime zone');
    if(zoneIds.has(z.id))throw Error('Duplicate runtime zone ID');zoneIds.add(z.id);
    if(!Object.hasOwn(kinds,z.kind)){hold('map',z.id,'Bản đồ hoạt động cần đối chiếu điều kiện và tên hiệu lực');continue;}
    const town=['thành','thôn'].includes(z.kind);let spawns=[];
    if(!town){
      if(z.m!==undefined&&!Array.isArray(z.m))throw Error('Invalid runtime monster list');
      spawns=(z.m||[]).filter(id=>Object.hasOwn(game.monsters.mons,id));
      if(!spawns.length){const fallback=game.zoneMobs[z.id]||[];if(!Array.isArray(fallback))throw Error('Invalid fallback monster list');spawns=fallback.filter(id=>Object.hasOwn(game.monsters.mons,id));}
      spawns=[...new Set(spawns.map(String))];for(const id of spawns)rawSpawns.add(id);
    }
    if(!valid.has(z.id)){hold('map',z.id,'Bản đồ chưa được máy chủ chấp nhận');continue;}
    const map=geometry[z.map];if(!object(map)||!Number.isFinite(map.w)||!Number.isFinite(map.h)||map.w<=0||map.h<=0){hold('map',z.id,'Chưa có bản đồ hiển thị tương ứng');continue;}
    const name=z.n.trim(),serverName=game.names[z.id];
    if(serverName!==undefined&&(typeof serverName!=='string'||normalized(serverName)!==normalized(name))){hold('map',z.id,'Tên bản đồ client và máy chủ chưa khớp');continue;}
    if(!slug(name)){hold('map',z.id,'Tên bản đồ cần kiểm tra ngôn ngữ');continue;}
    const info=game.mapInfo.maps[z.id]||{},facts=[{label:'Loại khu vực',value:kinds[z.kind]}];
    if(info.type!=null){if(!Object.hasOwn(terrain,info.type)){hold('map',z.id,'Loại địa hình chưa được đối chiếu');continue;}facts.push({label:'Loại địa hình',value:terrain[info.type]});}
    const clientLevel=info.autoLevel,serverLevel=game.levels.bai[z.id];
    if(!town&&(clientLevel!=null||serverLevel!==undefined)){
      if(!pair(clientLevel)||!pair(serverLevel)||clientLevel[0]!==serverLevel[0]||clientLevel[1]!==serverLevel[1]){hold('map',z.id,'Cấp quái client và máy chủ chưa khớp');continue;}
      facts.push({label:'Cấp quái thường',value:clientLevel[0]===clientLevel[1]?clientLevel[0]:clientLevel.join('–')});
    }
    if(town)facts.push({label:'Quái thường trong danh mục bãi',value:false});
    const summary=town?'Khu dân cư trong bản web; không sinh quái thường từ danh mục bãi.':'Khu vực luyện công trong bản web; cấp quái thường được ghi khi client và máy chủ đã khớp.';
    publish(entry('map',String(z.id),name,summary,facts));mapSpawns.set(String(z.id),spawns);
  }
  const byName=new Map();for(const id of rawSpawns){const def=game.monsters.mons[id];if(typeof def.n!=='string'||!def.n.trim())throw Error('Invalid monster name');const name=normalized(def.n),ids=byName.get(name)||[];ids.push(id);byName.set(name,ids);}
  const appearances=new Map();for(const [mapId,ids] of mapSpawns)for(const id of ids){const where=appearances.get(id)||[];where.push(mapId);appearances.set(id,where);}
  for(const [id,where] of [...appearances].sort(([a],[b])=>keyOrder(a,b))){
    const name=game.monsters.mons[id].n.trim();
    if(byName.get(normalized(name)).length>1){hold('monster',id,'Trùng tên hiển thị; cần phân biệt đúng mẫu trong game');continue;}
    if(!Object.hasOwn(game.health.mobs,id)){hold('monster',id,'Chưa có bảng sinh lực được máy chủ nhận diện');continue;}
    if(!slug(name)){hold('monster',id,'Tên quái cần kiểm tra ngôn ngữ');continue;}
    const health=game.health.mobs[id];if(!object(health)||!Array.isArray(health.life)||!health.life.length||!Number.isSafeInteger(game.health.maxLevel)||game.health.maxLevel<50)throw Error('Invalid monster health source');
    const facts=elements.map((element,series)=>{
      const s=Math.min(series,health.life.length-1),index=health.life[s]??health.life[0],pool=game.health.pool[String(index)],value=pool?.[49];
      if(!Array.isArray(pool)||!Number.isSafeInteger(value)||value<1)throw Error('Invalid monster health pool');
      return {label:`Sinh lực gốc hệ ${element}, cấp 50`,value,unit:'điểm'};
    });
    const e=entry('monster',id,name,'Quái thường đã đối chiếu nơi xuất hiện và sinh lực gốc trong bảng máy chủ. Chỉ số trong game còn phụ thuộc cấp, ngũ hành và điều chỉnh của bãi.',facts);
    e.relations=where.sort(keyOrder).map(mapId=>({type:'Nơi gặp',targetKey:'map:'+mapId}));publish(e);
    for(const mapId of where)published.get('map:'+mapId).relations.push({type:'Quái thường',targetKey:e.key});
  }
  const portal=game.items.items['townportal:1'];
  if(object(portal)&&typeof portal.n==='string'&&portal.phu===1&&slug(portal.n))publish(entry('item','townportal:1',portal.n,'Bùa trở về thành trong bản web; chỉ dùng khi khu vực hiện tại cho phép.',[{label:'Tiêu hao mỗi lần dùng hợp lệ',value:1,unit:'tấm'},{label:'Tác dụng',value:'Trở về thành khi khu vực cho phép'}]));
  else hold('item','townportal:1','Chưa xác nhận metadata Thổ địa phù trong client');
  const groupKinds={banDo:'map',quai:'monster',vatPham:'item',huongDan:'guide'};
  for(const group of game.legacy.nhom){const kind=groupKinds[group.id];if(!kind)continue;if(!Array.isArray(group.muc))throw Error('Invalid legacy group');for(const item of group.muc)if(!published.has(kind+':'+item.id))hold(kind,item.id,'Chưa có đủ nguồn runtime công khai đã đối chiếu');}
  for(const e of entries)e.relations.sort((a,b)=>keyOrder(a.targetKey,b.targetKey));
  return {entries:entries.sort((a,b)=>keyOrder(a.key,b.key)),review:[...held.values()].sort((a,b)=>keyOrder(a.key,b.key))};
}
