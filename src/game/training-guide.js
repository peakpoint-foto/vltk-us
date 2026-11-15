import {alignZoneLevels} from './map-levels.js';
// Use the same source levels and directly reachable maps as the Xa phu menu.
export function trainingMapGuide(zones,maplist){
 if(!Array.isArray(zones))return [];
 const aligned=alignZoneLevels(zones.map(z=>({...z})),maplist),seen=new Set();
 return aligned.filter(z=>{
  if(!['chính','phụ'].includes(z.kind)||z.chiThuyen||!Array.isArray(z.m)||!z.m.length||!Number.isInteger(z.id)||typeof z.n!=='string'||!Number.isInteger(z.lo)||!Number.isInteger(z.hi)||z.lo<1||z.hi<z.lo)return false;
  if(seen.has(z.id))return false;seen.add(z.id);return true;
 }).sort((a,b)=>a.lo-b.lo||a.hi-b.hi||a.id-b.id).map(z=>({mapId:z.id,ten:z.n,lo:z.lo,hi:z.hi,soQuai:z.m.length,khu:z.kind,boss:!!z.boss,loai:maplist?.maps?.[z.id]?.type||null}));
}
