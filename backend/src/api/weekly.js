import {json,loi} from '../util.js';
import {weeklyStatus,weeklyPveRuns,awardWeeklyProgress} from '../weekly-progress.js';
import {EconomyError} from '../economy.js';
import {RealmPolicyError} from '../realm-policy.js';

export async function weekly(c) {
  const {env,nd,request}=c,db=env.DB.raw??env.DB;
  try {
    const info=async()=>{
      const rows=await db.prepare('SELECT id,slot,data FROM characters WHERE user_id=? ORDER BY slot').bind(nd.id).all();
      return {...await weeklyStatus(env,nd.id),pveRuns:await weeklyPveRuns(env,nd.id),accountId:nd.id,characters:rows.results.map(row=>{
        const hero=JSON.parse(row.data);
        return {id:row.id,slot:row.slot,name:String(hero.name||''),meat:Number.isSafeInteger(hero.taskPc?.[1065])?hero.taskPc[1065]:0,
          atNpc:Number(hero.srv?.vt?.z??hero.viTri?.z)===53};
      })};
    };
    if(request.method==='GET')return json(await info());
    const body=await request.json().catch(()=>null);
    if(!body||!['deliver','claim-kills','claim-pve'].includes(body.action))return loi(400,'Thao tác không hợp lệ.');
    const receipt=await awardWeeklyProgress(c,{slot:body.o,characterId:body.characterId,runId:body.requestId,strictRunId:true,
      pveRunId:body.pveRunId,source:body.action==='deliver'?'verified-npc-objective':body.action==='claim-pve'?'verified-pve-run':'verified-kill-objective'});
    return json({...await info(),requestId:body.requestId,receipt});
  }catch(error) {
    if(error instanceof RealmPolicyError)return loi(503,'Phiên bản chưa được cấu hình.',error.code);
    if(error instanceof EconomyError) {
      const messages={'weekly-location':'Hãy về Ba Lăng Huyện để giao vật tư.','weekly-items':'Cần 5 thịt tươi trong sổ nhiệm vụ.',
        'weekly-pve-proof':'Chưa có lượt Vượt Ải hoàn thành hợp lệ trong tuần này cho nhân vật đã chọn.',
        'weekly-pve-id':'Mã nhận dấu không khớp lượt Vượt Ải.',
        'weekly-kills':'Chưa đủ 100 quái do máy chủ xác nhận.','weekly-source-cap':'Nguồn này đã đủ 8 dấu tuần.',
        'weekly-total-cap':'Bạn đã đủ 12 dấu tuần.','weekly-character':'Nhân vật đã thay đổi. Hãy tải lại.',
        'weekly-request-id':'Trạng thái đã thay đổi ở nơi khác. Hãy tải lại.'};
      return loi(409,messages[error.code]||'Chưa thể nhận dấu. Hãy kiểm tra lại thông tin.',error.code);
    }
    throw error;
  }
}
