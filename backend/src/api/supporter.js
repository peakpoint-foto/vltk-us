import {json,loi} from '../util.js';
import {realmPolicy,RealmPolicyError} from '../realm-policy.js';
import {SUPPORTER,purchaseSupporter} from '../supporter.js';
import {EconomyError} from '../economy.js';

export async function supporter(c) {
  const {env,nd,request}=c,raw=env.DB.raw??env.DB;
  try {
    const policy=realmPolicy(env);
    const info=async()=>{
      const owned=await raw.prepare('SELECT 1 AS owned FROM supporter_entitlements WHERE realm_id=? AND user_id=? AND sku=?')
        .bind(policy.realmId,nd.id,SUPPORTER.sku).first();
      const rows=await raw.prepare('SELECT id,slot,data FROM characters WHERE user_id=? ORDER BY slot').bind(nd.id).all();
      return {realmId:policy.realmId,accountId:nd.id,sku:SUPPORTER.sku,cost:SUPPORTER.cost,owned:!!owned,
        characters:rows.results.map(row=>{
          const hero=JSON.parse(row.data);
          return {id:row.id,slot:row.slot,name:String(hero.name||''),xu:Number.isSafeInteger(hero.xu)?hero.xu:0};
        })};
    };
    if(request.method==='GET')return json(await info());
    const body=await request.json().catch(()=>null);
    if(!body||typeof body!=='object'||Array.isArray(body))return loi(400,'Yêu cầu không hợp lệ.');
    const receipt=await purchaseSupporter(c,{slot:body.o,characterId:body.characterId,sku:body.sku,requestId:body.requestId});
    return json({...await info(),requestId:body.requestId,receipt});
  } catch(error) {
    if(error instanceof RealmPolicyError)return loi(503,'Phiên bản game chưa được cấu hình.',error.code);
    if(error instanceof EconomyError){
      const messages={'supporter-owned':'Tài khoản đã có huy hiệu này.','insufficient-xu':'Nhân vật chưa đủ Xu.','character-changed':'Nhân vật đã thay đổi. Hãy tải lại trang.'};
      return loi(409,messages[error.code]||'Chưa thể mua huy hiệu. Hãy kiểm tra lại thông tin.',error.code);
    }
    throw error;
  }
}
