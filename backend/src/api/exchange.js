import {json,loi} from '../util.js';
import {settleEconomy,EconomyError} from '../economy.js';
import {realmPolicy,RealmPolicyError} from '../realm-policy.js';

export async function exchangeFromInventory(c,body,row) {
  const policy=realmPolicy(c.env), amount=body.n;
  if(!Number.isInteger(body.o)||body.o<0||body.o>2||!Number.isSafeInteger(amount)||amount<1
    ||typeof body.requestId!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(body.requestId)) {
    return loi(409,'Số lượng hoặc mã giao dịch không hợp lệ. Hãy mở lại Tiền trang.','exchange-input');
  }
  try {
    const receipt=await settleEconomy(c,{receiptId:`exchange:${c.nd.id}:${body.requestId}`,uid:c.nd.id,
      slot:body.o,characterId:row.id,kind:'exchange',policyVersion:policy.version,
      goldDelta:-amount*(policy.exchange?.goldPerXu??0),xuDelta:amount,quotaDelta:amount});
    // A replay returns historical settlement evidence, but the UI must see the
    // current wallet, not overwrite a newer balance with the receipt snapshot.
    const fresh=await c.env.DB.raw.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=?').bind(c.nd.id,body.o).first();
    if(fresh?.id!==row.id)return loi(409,'Nhân vật đã thay đổi. Hãy tải lại hành trang.','character-changed');
    const hero=JSON.parse(fresh.data);
    return json({requestId:body.requestId,receipt,nv:{gold:hero.gold,xu:hero.xu},msg:receipt.replayed?'Giao dịch đã được xử lý.':`Đã đổi ${amount} Xu.`});
  } catch(error) {
    if(error instanceof EconomyError||error instanceof RealmPolicyError) {
      const messages={
        'mint-forbidden':'Phiên bản này không đổi ngân lượng sang Xu.',
        'account-age':'Tài khoản cần đủ 72 giờ trước khi đổi Xu.',
        'quota-exhausted':'Tài khoản đã dùng hết hạn mức đổi Xu trong tuần.',
        'insufficient-gold':'Ngân lượng mang theo chưa đủ.',
        'receipt-conflict':'Mã giao dịch đã được dùng cho yêu cầu khác. Hãy kiểm tra lại ví.',
      };
      return loi(409,messages[error.code]||'Giao dịch chưa thực hiện được. Hãy kiểm tra lại ví.',error.code);
    }
    throw error;
  }
}
