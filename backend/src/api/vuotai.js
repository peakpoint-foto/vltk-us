// Endpoint /api/vuot-ai  (tách từ index.js)
import { json, loi, SO_O } from "../util.js";
import VA_DATA from "../vuot-ai.json";
import {serverTransfer} from '../server-transfer.js';
import {revive} from './revive.js';
import {knownDead} from '../revive-state.js';
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {beginActivityEntry,commitActivityEntry,activityEntryReply,activityEntryDenial} from '../activity-entry.js';
import {startVaRun,readVaRun,resumeVaRun,leaveVaRun} from '../pve-runs.js';
import {PveError} from '../pve-va-state.js';
import {RealmPolicyError,realmPolicy,periodKeyVN} from '../realm-policy.js';

async function legacyVuotAi(c,parsedBody) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Vượt Ải — Thách thức thời gian (net.js vuotAi(o,b): {viec: "vao" | "ra" | "chet" | "xem"}).
    // Dữ liệu: assets/data/vuot-ai.json → backend/src/vuot-ai.json (2 bậc: 464 sơ cấp, 480 cao cấp;
    // mỗi bậc 28 đợt, tổng 617 quái; quái ải do client sinh từ hero.va.dang, máy chủ đếm kill loại 4).
    const body = parsedBody===undefined?await request.json().catch(() => ({})):parsedBody;
    if(!body||typeof body!=='object'||Array.isArray(body))return loi(400,'Yêu cầu Vượt Ải không hợp lệ');
    const viec = String(body.viec || "xem");
    const slot = body.o??0;
    if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
    if(viec==='ra'||viec==='chet')return revive(c,{...body,kind:viec==='chet'?'revive':'activity-exit',activity:'va'});
    const raw=env.DB.raw;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy mở lại hoạt động');
    const hero = JSON.parse(row.data);
    const entry=viec==='vao'?beginActivityEntry(hero,row,body,'va'):null;
    if(entry?.response)return entry.response;
    const deny=(status,message)=>entry?.ticket?activityEntryDenial(row,status,message):loi(status,message);
    const lvl = Math.max(1, Number(hero.lvl) || 1);
    const ngay = new Date().toISOString().slice(0, 10);
    const luu = () => chayNT(raw,activityWrite(raw,nd.id,slot,hero,row));
    const frame=saved=>({character:{cid:row.id,ver:row.ver+(saved?1:0),epoch:hero.srv?.travelEpoch??0}});
    const TOI_DA = 4, PHI = 5000;
    const va = hero.va && typeof hero.va === "object" ? hero.va : {};
    const bacCua = (c) => VA_DATA.cap.find((x) => x.cap === c) || null;
    const soLanHomNay = async () => {
      const st = await env.DB.prepare("SELECT COUNT(*) AS n FROM vuot_ai WHERE user_id = ? AND slot = ? AND ngay = ?")
        .bind(nd.id, slot, ngay).first();
      return (st && st.n) || 0;
    };
    const chuanHoa = () => {
      va.luot = Number(va.luot) || 0;
      va.toiDa = TOI_DA;
      va.phi = { gian: 1, tien: PHI };
      va.lo = 50;
      va.nhin = Number(va.nhin) || 0;
      va.keo = Number(va.keo) || 180;
      va.mau = va.mau || { 1: 1, 2: 1 };
      va.dang = va.dang || null;
      va.gio = Date.now();
      hero.va = va;
    };

    if (viec === "xem" || viec === "mo") {
      chuanHoa();
      return json({ nv: hero, va, homNay: await soLanHomNay(), toiDa: TOI_DA,...frame(false) });
    }

    if (viec === "vao") {
      chuanHoa();
      if (va.dang) return deny(409, "Đang trong ải, phải ra trước");
      if(knownDead(hero))return deny(409,'Nhân vật đang trọng thương — hãy hồi sinh trước');
      const cap = Number(body.cap) || (lvl >= 90 ? 2 : 1);
      const B = bacCua(cap);
      if (!B) return deny(400, "Bậc ải không hợp lệ");
      if (lvl < B.lo || lvl > B.hi) return deny(409, `${B.ten} chỉ nhận cấp ${B.lo}–${B.hi} (bạn cấp ${lvl})`);
      const da = await soLanHomNay();
      // hook kiểm thử: tài khoản thử + cờ test được miễn giới hạn 4 lượt/ngày và lệ phí (chỉ ?test=1)
      const duocThu = body.test === 1 && env.TEST_MODE === "1";
      if (da >= TOI_DA && !duocThu) return deny(409, `Hôm nay đã vào ải ${da}/${TOI_DA} lần`);
      if ((Number(hero.gold) || 0) < PHI && !duocThu) return deny(409, `Cần ${PHI} vàng lệ phí vào ải`);
      if (!duocThu) hero.gold = (Number(hero.gold) || 0) - PHI;
      va.dang = {
        run:crypto.randomUUID(),
        cap: B.cap, bai: B.bai, dot: 1, tong: B.dot.length, dem: 0, giet: [],
        bd: Date.now() + 15000, han: VA_DATA.han, ket: 0,
      };
      va.gio = Date.now();
      const di=serverTransfer(hero,B.bai,VA_DATA.vao[0],VA_DATA.vao[1]);
      commitActivityEntry(hero,entry?.ticket,di,va.dang.run);
      await luu();
      if(entry?.ticket)return activityEntryReply(hero,{...row,ver:row.ver+1},entry.ticket,{talk:[`${B.ten}: quái xuất hiện sau 15 giây.`]});
      return json({ di, talk: [`${B.ten}: quái xuất hiện sau 15 giây, cố thủ ${VA_DATA.han / 60} phút.`], nv: hero,...frame(true) });
    }

    if (viec === "xongDot") {
      // MÁY CHỦ giữ tiến độ đợt: client chỉ báo "đợt này đã hết quái"; máy chủ kiểm đúng số đợt hiện tại
      // rồi mới tăng — trước đây KHÔNG có đường nào tăng `dot` hay đặt `ket`, nên Vượt Ải không bao giờ
      // hoàn thành và `ra` luôn trả 0 EXP.
      chuanHoa();
      const D = va.dang;
      if (!D) return loi(409, "Không ở trong ải");
      const B0 = bacCua(D.cap);
      if (!B0) return loi(400, "Bậc ải không hợp lệ");
      if (D.ket) return json({ nv: hero, va: { dot: D.dot, tong: B0.dot.length, ket: D.ket },...frame(false) });
      const dot = Number(body.dot) | 0;
      if (dot !== (Number(D.dot) | 0)) return loi(409, "Đợt không khớp");
      const now = Date.now();
      if (now < (Number(D.bd) || 0)) return loi(409, "Chưa tới giờ xuất quái");
      if (now - (Number(D.xongLuc) || 0) < 5000) return loi(409, "Vừa xong đợt trước");
      D.xongLuc = now;
      if ((Number(D.dot) | 0) >= B0.dot.length) { D.ket = 1; D.ketLuc = now; }
      else D.dot = (Number(D.dot) | 0) + 1;
      D.bd = now;                       // đợt mới: quái xuất hiện ngay (client tự nghỉ 4 giây giữa đợt)
      va.dang = D; hero.va = va;
      await luu();
      return json({ nv: hero, va: { dot: D.dot, tong: B0.dot.length, ket: D.ket || 0 },...frame(true) });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}

// Realm deployments use the atomic pve-runs implementation; legacy keeps the
// activity-entry flow it has always served.
export async function vuotAi(c,parsedBody){
  if(c.env.REALM_ID)return realmVuotAi(c);
  return legacyVuotAi(c,parsedBody);
}

function roomFrame(result,hero){
  const current=hero.va?.dang?.run;
  if(!current)return {vaPhong:null};
  return result?.status==='active'&&result.runId===current?{vaPhong:result.p}:{};
}

async function realmVuotAi(c){
  const {env,nd,request}=c,db=env.DB.raw??env.DB;
  try{
    const body=await request.json().catch(()=>null);
    if(!body||!Number.isInteger(body.o)||body.o<0||body.o>2||
      (body.viec!==undefined&&typeof body.viec!=='string'))return loi(400,'Thao tác hoặc ô nhân vật không hợp lệ.');
    const action=body.viec||'xem';
    if(!['mo','xem','xongDot','vao','tieptuc','ra','roi','chet'].includes(action))return loi(400,'Thao tác không hợp lệ.');
    const row=await db.prepare('SELECT id,data FROM characters WHERE user_id=? AND slot=?').bind(nd.id,body.o).first();
    if(!row||!activityOwner(c,row,body.o)||(body.characterId!==undefined&&body.characterId!==row.id))return loi(409,'Nhân vật đã thay đổi.','pve-character');
    const hero=JSON.parse(row.data),identity={slot:body.o,characterId:row.id};
    if(action==='vao'){
      const result=await startVaRun(c,{...identity,cap:body.cap,requestId:body.requestId});
      const active=result.status==='active'&&result.nv.va?.dang?.run===result.runId;
      const position=result.nv.srv?.vt??result.nv.viTri;
      return json({...result,requestId:body.requestId,...roomFrame(result,result.nv),
        ...(active?{di:{z:position.z,at:[position.x,position.y]}}:{}),
        talk:[result.replayed?'Đã đồng bộ lượt Vượt Ải.':'Đã vào Vượt Ải, phí 5.000 lượng. Hạn mức 4 lượt mỗi ngày dùng chung tài khoản.']});
    }
    if(['ra','roi','chet'].includes(action)){
      if(typeof body.runId!=='string'||!body.runId)return loi(400,'Cần mã lượt đang chơi.');
      const result=await leaveVaRun(c,{...identity,runId:body.runId});
      return json({...result,...roomFrame(result,result.nv),msg:'Đã khép lượt Vượt Ải. EXP đã được ghi theo từng đợt hợp lệ.'});
    }
    const runId=body.runId??hero.va?.dang?.run;
    if(action==='tieptuc'){
      if(!runId)return loi(409,'Không có lượt đang chơi.','pve-run');
      const result=await resumeVaRun(c,{...identity,runId});
      return json({...result,...roomFrame(result,result.nv)});
    }
    let result;
    if(runId)result=await readVaRun(c,{...identity,runId});
    const current=result?.nv??hero,active=!!current.va?.dang?.run;
    const policy=realmPolicy(env),day=periodKeyVN(Date.now()).day;
    const quota=await db.prepare("SELECT used FROM pve_daily WHERE realm_id=? AND user_id=? AND activity='va' AND day=?").bind(policy.realmId,nd.id,day).first();
    return json({nv:current,runId:runId||null,va:current.va||{dang:null},...roomFrame(result,current),
      homNay:quota?.used||0,toiDa:4,phi:5000,
      ...(action==='mo'?{say:{text:`Vượt Ải: hôm nay ${quota?.used||0}/4 lượt trên tài khoản. Phí 5.000 lượng; bản thử nghiệm thưởng EXP theo đợt và khi hoàn thành.`,
        opts:active?[['Tiếp tục lượt đang chơi','tieptuc'],['Rời lượt đang chơi','ra']]:[['Vào ải sơ cấp (50–89)','vao',1],['Vào ải cao cấp (90–200)','vao',2],['Đóng',null]]}}:{})});
  }catch(error){
    if(error instanceof RealmPolicyError)return loi(503,'Phiên bản chưa được cấu hình.',error.code);
    if(error instanceof PveError){
      const messages={'pve-active':'Tài khoản đang có một lượt PvE. Hãy tiếp tục hoặc ra khỏi lượt đó.',
        'pve-dead':'Nhân vật đang trọng thương. Hãy rời ải và hồi sinh tại thành trước khi báo danh.',
        'pve-location':'Hãy về Ba Lăng Huyện để báo danh.','pve-daily-cap':'Đã dùng hết 4 lượt hôm nay trên tài khoản.',
        'pve-gold':'Cần 5.000 ngân lượng để vào ải.','pve-actor':'Nhân vật chưa đủ điều kiện của bậc ải này.',
        'pve-receipt-conflict':'Yêu cầu trước có thông tin khác. Hãy đồng bộ lượt đang chơi.'};
      return loi(409,messages[error.code]||'Chưa thể thực hiện. Hãy đồng bộ lại lượt chơi.',error.code);
    }
    throw error;
  }
}
