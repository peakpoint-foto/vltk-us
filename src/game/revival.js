const TOWNS=new Set(['thành','thôn']);
export function registeredRevival(hero,zones,revive){
 const r=hero?.revival;if(!r||!Number.isInteger(r.map)||!Number.isInteger(r.id)||r.id<0)return null;
 const zone=zones.find(z=>z.id===r.map&&TOWNS.has(z.kind)),source=revive?.maps?.[r.map]?.[r.id];
 return zone&&Array.isArray(source)&&source.length===2&&source.every(Number.isFinite)?{zone,id:r.id,source}:null;
}
export function selectRevivalPoints(zone,map,P,hero){
 const meta=P.maps.maps[zone.map],c=meta?.client,s=P.maps.scale,selected=registeredRevival(hero,P.maps.zones,P.revive),out=[],edge=150;
 let points=c?.region&&P.revive.maps[c.id];
 if(selected?.zone.id===zone.id)points={[selected.id]:selected.source};
 for(const[lx,ly]of Object.values(points||{})){
  const x=(lx-c.region[0]*512)*s,y=(ly-c.region[1]*1024)/2*s;
  const cx=Math.min(map.w-edge,Math.max(edge,x)),cy=Math.min(map.h-edge,Math.max(edge,y));
  if(Math.hypot(cx-x,cy-y)>300)continue;
  const cell=map.nearestCell(cx,cy,20);if(cell>=0)out.push(map.center(cell));
 }
 return out;
}
