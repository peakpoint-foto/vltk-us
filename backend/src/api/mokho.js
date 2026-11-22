import {json,loi} from '../util.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {cityStorageSite} from '../city-storage.js';
export async function moKho(c){
 const body=(await c.request.json().catch(()=>null))||{},slot=body.o??0;
 if(!Number.isInteger(slot)||slot<0||slot>2)return loi(400,'Ô nhân vật không hợp lệ');
 const raw=c.env.DB.raw,row=await raw.prepare('SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?').bind(c.nd.id,slot).first();
 if(!row||!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi');
 let hero;try{hero=JSON.parse(row.data);}catch{return loi(500,'Dữ liệu nhân vật lỗi');}
 if(!hero||typeof hero!=='object')return loi(500,'Dữ liệu nhân vật lỗi');
 const site=cityStorageSite(hero,body.script);
 if(!site)return loi(409,'Hãy đứng gần đúng rương chứa đồ để mở kho','qua-xa-kho');
 if(hero.srv?.chet||(Number(hero.srv?.mau?.t)>0&&Number(hero.srv.mau.hp)<=0))return loi(409,'Hãy hồi sinh trước khi mở rương');
 hero.revival={...site.revival};
 await chayNT(raw,activityWrite(raw,c.nd.id,slot,hero,row));
 return json({nv:{revival:hero.revival},openStore:true});
}
