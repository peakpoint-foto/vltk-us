import SOURCE from './city-storage.json';
export function cityStorageSite(hero,script){
 const vt=Number(hero.srv?.vt?.t)>0?hero.srv.vt:null;
 if(!vt||typeof script!=='string'||script.length>512)return null;
 const x=Number(vt.x),y=Number(vt.y),map=Number(vt.z);
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isInteger(map))return null;
 return SOURCE.sites.find(s=>s.map===map&&s.script===script&&Math.hypot(x-s.x,(y-s.y)*2)<=SOURCE.radius)||null;
}
