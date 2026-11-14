// Endpoint /api/viem-de  (tách từ index.js)
import { json, loi, SO_O } from "../util.js";
import VD_DATA from "../viem-de.json";
import { KHOA_VD } from "../phong/viemde.js";
import {chayNT} from '../nguyentu.js';
import {activitySchema,activityOwner,activityWrite} from '../activity-schema.js';
import {serverTransfer} from '../server-transfer.js';
import {revive} from './revive.js';
import {knownDead} from '../revive-state.js';
import {beginActivityEntry,commitActivityEntry,activityEntryReply,activityEntryDenial} from '../activity-entry.js';

export async function viemDe(c,parsedBody) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Viêm Đế Bảo Tàng (net.js viemDe(o,b): {viec: "mo" | "vao" | "ra" | "roi" | "chet"}).
    // Trận do phòng WS trong Durable Object Phong giữ (method vaoPhongVD…); HTTP chỉ mở/đóng lượt và trả thưởng.
    const body = parsedBody===undefined?await request.json().catch(() => ({})):parsedBody;
    if(!body||typeof body!=='object'||Array.isArray(body))return loi(400,'Yêu cầu Viêm Đế không hợp lệ');
    const viec = String(body.viec || "mo");
    if(viec==='ra'||viec==='roi'||viec==='chet')return revive(c,{...body,kind:viec==='chet'?'revive':'activity-exit',activity:'vd'});
    const slot = body.o??0;
    if(!Number.isInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật không hợp lệ');
    const raw=env.DB.raw;
    await activitySchema(raw);
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,row,slot)) return loi(409,"Nhân vật đã thay đổi — hãy mở lại hoạt động");
    const hero = JSON.parse(row.data);
    const entry=viec==='vao'?beginActivityEntry(hero,row,body,'vd'):null;
    if(entry?.response)return entry.response;
    const deny=(status,message)=>entry?.ticket?activityEntryDenial(row,status,message):loi(status,message);
    const ngay = new Date().toISOString().slice(0, 10);
    const lvl = Math.max(1, Number(hero.lvl) || 1);
    const CAP = VD_DATA.lv | 0, TOI_DA = 2;
    const V = hero.vd && typeof hero.vd === "object" ? hero.vd : {};
    V.toiDa = TOI_DA; V.cap = CAP;
    const dem = await env.DB.prepare("SELECT COUNT(*) AS n FROM viem_de WHERE user_id = ? AND slot = ? AND ngay = ?")
      .bind(nd.id, slot, ngay).first();
    V.luot = (dem && dem.n) || 0;
    hero.vd = V;
    const luu = () => chayNT(raw,activityWrite(raw,nd.id,slot,hero,row));
    const MENU = { text: "Bình Bình cô nương: Bảo tàng Viêm Đế mở cửa — ngươi dám vào chứ?",
                   opts: [["Tiến vào bảo tàng", "vao"], ["Rời bảo tàng", "roi"], ["Đóng", null]] };

    if (viec === "mo") {
      return json({ say: MENU, talk: [`Hôm nay ngươi đã vào ${V.luot}/${TOI_DA} lượt. Bảo tàng yêu cầu cấp ${CAP}.`,
                                      V.dang ? "Ngươi đang ở trong bảo tàng — nói chuyện với ta để ra." : "Vào trong sẽ gặp 10 ải quái, trung tâm 4 boss Nộ và cuối cùng là Lương Mi Nhi."],
                    nv: hero, vd: { luot: V.luot, toiDa: TOI_DA, cap: CAP, dang: V.dang || null } });
    }

    if (viec === "vao") {
      if (V.dang) return deny(409,"Đang có lượt Viêm Đế — hãy hoàn tất lượt hiện tại trước");
      if(knownDead(hero))return deny(409,'Nhân vật đang trọng thương — hãy hồi sinh trước');
      if (lvl < CAP) return deny(409, `Bảo tàng Viêm Đế yêu cầu cấp ${CAP} (bạn cấp ${lvl})`);
      if (V.luot >= TOI_DA && !(body.test === 1 && env.TEST_MODE === "1")) return deny(409, `Hôm nay đã vào ${V.luot}/${TOI_DA} lượt`);
      // phòng theo tổ đội: cả đội vào cùng một phòng, người ngoài đội có phòng riêng (DO đọc lại id này từ D1 khi nối kênh tức thời)
      const dv = await env.DB.prepare("SELECT doi_id FROM doi_thanh_vien WHERE user_id = ?").bind(nd.id).first();
      V.dang = { phong: dv ? `${KHOA_VD}-d${dv.doi_id}` : `${KHOA_VD}-u${nd.id}`, run:crypto.randomUUID(), cap: 1, bai: VD_DATA.bai | 0, bd: Date.now() + 15000, han: 1800 };
      const di=serverTransfer(hero,VD_DATA.bai|0,VD_DATA.vao[0],VD_DATA.vao[1]);
      commitActivityEntry(hero,entry?.ticket,di,V.dang.run);
      await luu();
      if(entry?.ticket)return activityEntryReply(hero,{...row,ver:row.ver+1},entry.ticket,{talk:['Bình Bình cô nương: Quái sẽ xuất hiện sau 15 giây.']});
      return json({ di,
                    talk: ["Bình Bình cô nương: Quái sẽ xuất hiện sau 15 giây — đi theo đường, hạ hết từng ải."],
                    nv: hero,character:{cid:row.id,ver:row.ver+1,epoch:hero.srv?.travelEpoch??0} });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
