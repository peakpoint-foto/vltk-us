// Endpoint /api/viem-de  (tách từ index.js)
import { json, loi } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import VD_DATA from "../viem-de.json";
import { KHOA_VD } from "../phong/viemde.js";
import {chayNT} from '../nguyentu.js';
import {activitySchema,activityOwner,activityWrite} from '../activity-schema.js';
import {serverTransfer} from '../server-transfer.js';

export async function viemDe(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Viêm Đế Bảo Tàng (net.js viemDe(o,b): {viec: "mo" | "vao" | "ra" | "roi" | "chet"}).
    // Trận do phòng WS trong Durable Object Phong giữ (method vaoPhongVD…); HTTP chỉ mở/đóng lượt và trả thưởng.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw=env.DB.raw;
    await activitySchema(raw);
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,row,slot)) return loi(409,"Nhân vật đã thay đổi — hãy mở lại hoạt động");
    const hero = JSON.parse(row.data);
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
      if (V.dang) return loi(409,"Đang có lượt Viêm Đế — hãy hoàn tất lượt hiện tại trước");
      if (lvl < CAP) return loi(409, `Bảo tàng Viêm Đế yêu cầu cấp ${CAP} (bạn cấp ${lvl})`);
      if (V.luot >= TOI_DA && !(body.test === 1 && env.TEST_MODE === "1")) return loi(409, `Hôm nay đã vào ${V.luot}/${TOI_DA} lượt`);
      // phòng theo tổ đội: cả đội vào cùng một phòng, người ngoài đội có phòng riêng (DO đọc lại id này từ D1 khi nối kênh tức thời)
      const dv = await env.DB.prepare("SELECT doi_id FROM doi_thanh_vien WHERE user_id = ?").bind(nd.id).first();
      V.dang = { phong: dv ? `${KHOA_VD}-d${dv.doi_id}` : `${KHOA_VD}-u${nd.id}`, run:crypto.randomUUID(), cap: 1, bai: VD_DATA.bai | 0, bd: Date.now() + 15000, han: 1800 };
      serverTransfer(hero,VD_DATA.bai|0,VD_DATA.vao[0],VD_DATA.vao[1]);
      await luu();
      return json({ di: { z: VD_DATA.bai | 0, at: VD_DATA.vao },
                    talk: ["Bình Bình cô nương: Quái sẽ xuất hiện sau 15 giây — đi theo đường, hạ hết từng ải."],
                    nv: hero });
    }

    if (viec === "ra" || viec === "roi" || viec === "chet") {
      if (!V.dang) return json({ nv: hero, msg: "Không ở trong bảo tàng" });
      const run=String(V.dang.run || V.dang.bd), key='vd:'+nd.id+':'+slot;
      if(c.characterIntent?.has(key)&&c.characterIntent.get(key)!==run) return loi(409,"Lượt Viêm Đế đã thay đổi — hãy mở lại hoạt động");
      c.characterIntent?.set(key,run);
      // thưởng tính theo kết quả thật của phòng (DO giữ): xong cả 12 đợt = đủ 100%, chưa xong = tỉ lệ số đợt đã hạ, chưa hạ đợt nào = không thưởng
      let tiLe = 0, lyDo = "";
      if (viec !== "chet") {
        try {
          const response = await env.PHONG.get(env.PHONG.idFromName("zone-" + VD_DATA.bai)).fetch("https://phong/vd-ket", {
            method: "POST", body: JSON.stringify({ phong: V.dang.phong, uid:nd.id, slot, characterId:row.id, run }) });
          if(!response.ok) return loi(503,"Chưa hỏi được kết quả phòng — lượt của bạn được giữ lại");
          const kq=await response.json();
          if (!kq.co) return loi(409,"Chưa tìm thấy kết quả phòng — giữ lượt để đối soát");
          if(![0,1].includes(kq.xong)||!Number.isSafeInteger(kq.giet)||!Number.isSafeInteger(kq.tong)||kq.tong<=0||kq.giet<0||kq.giet>kq.tong)
            return loi(503,"Kết quả phòng chưa hợp lệ — lượt của bạn được giữ lại");
          tiLe = kq.xong ? 1 : kq.giet / kq.tong;
        } catch { return loi(503,"Chưa hỏi được kết quả phòng — lượt của bạn được giữ lại"); }
      }
      V.dang = null;
      V.luot = (Number(V.luot) || 0) + 1;
      hero.vd = V;
      let kn = 0;
      if (viec !== "chet" && tiLe > 0) {
        const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
        kn = Math.max(1, Math.round(need * 0.03 * tiLe));
        const vang = Math.round(30000 * tiLe);
        hero.exp = (Number(hero.exp) || 0) + kn;
        hero.gold = (Number(hero.gold) || 0) + vang;
        let lv = lvl;
        const can = (x) => EXP_TABLE[Math.min(Math.max(x - 1, 0), EXP_TABLE.length - 1)] || 1e9;
        while (lv < EXP_TABLE.length && hero.exp >= can(lv)) { hero.exp -= can(lv); lv += 1; }
        hero.lvl = lv;
      }
      serverTransfer(hero,37,5000,5000);
      await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),
        raw.prepare("INSERT INTO viem_de (user_id, slot, ngay, cap, ket, kn, luc) VALUES (?,?,?,?,?,?,datetime('now'))")
          .bind(nd.id, slot, ngay, CAP, viec === "chet" ? 0 : 1, kn)]);
      return json({ nv: hero,
                    ...(kn ? { vdKq: { kn, tin: [`Rời bảo tàng Viêm Đế: +${kn} điểm kinh nghiệm, +${Math.round(30000 * tiLe).toLocaleString("vi-VN")} vàng${tiLe < 1 ? ` (hạ ${Math.round(tiLe * 100)}% bảo tàng)` : ""}`] } } : lyDo ? { tin: [lyDo] } : {}),
                    di: { z: 37, at: [5000, 5000] },
                    msg: viec === "chet" ? "Tử vong trong bảo tàng — về Biện Kinh" : "Đã rời bảo tàng Viêm Đế" });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
