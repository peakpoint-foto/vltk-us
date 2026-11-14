// Endpoint /api/tu-lam  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import {datauSelect,datauContract,datauBound,datauBand,datauAllowed} from "../datau-native.js";
import {chayNT,chanNT} from "../nguyentu.js";
import {activityOwner,activityWrite} from "../activity-schema.js";
import {datauSchema} from "../datau-schema.js";

export async function tuLam(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Tự làm nhiệm vụ ngày — Trợ Thủ "Nhiệm vụ ngày" (net.js tuLam(o,b): {viec: "mo" | "dt" | "st"}).
    // Client đọc {nv, tin, tiep: "danh"|"cho"|"tui"|"het"|"dung"|"lai", ly, giay} rồi tự đi đánh.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw = env.DB.raw;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại Trợ Thủ");
    const hero = JSON.parse(row.data);
    const ngay = new Date().toISOString().slice(0, 10);
    const GIA = { dt: 10, st: 5 };
    const tl = () => {
      const t = hero.tl && hero.tl.ngay === ngay ? hero.tl : { ngay, dt: 0, st: 0 };
      t.gia = t.gia || { ...GIA };
      hero.tl = t;
      return t;
    };

    if (viec === "mo") {
      const loai = String(body.loai || "dt") === "st" ? "st" : "dt";
      const t = tl();
      if (t[loai]) return json({ nv: hero, msg: "Hôm nay đã mở khoá rồi" });
      const gia = Number(GIA[loai]);
      if ((Number(hero.xu) || 0) < gia) return loi(409, `Cần ${gia} Xu để mở khoá (trên người có ${Number(hero.xu) || 0} Xu)`);
      hero.xu = (Number(hero.xu) || 0) - gia;
      t[loai] = 1;
      await raw.prepare("CREATE TABLE IF NOT EXISTS tu_lam(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,loai TEXT NOT NULL,gia INTEGER NOT NULL,luc TEXT,PRIMARY KEY(user_id,slot,loai,ngay))").run();
      const history = raw.prepare(
        "INSERT INTO tu_lam (user_id, slot, ngay, loai, gia, luc) VALUES (?,?,?,?,?,datetime('now')) " +
        "ON CONFLICT(user_id, slot, loai, ngay) DO UPDATE SET gia = excluded.gia, luc = datetime('now')")
        .bind(nd.id, slot, ngay, loai, gia);
      await chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), history, chanNT(raw)]);
      return json({ nv: hero, msg: `Đã mở khoá ${loai === "st" ? "tự săn Boss Sát thủ" : "tự làm Dã Tẩu"} (−${gia} Xu)` });
    }

    if (viec === "dt") {
      await datauSchema(raw);
      if (!tl().dt) return json({ nv: hero, tiep: "dung", ly: "chưa mở khoá tự làm Dã Tẩu hôm nay" });
      const bag = Array.isArray(hero.bag) ? hero.bag : [];
      if (bag.length >= 110) return json({ nv: hero, tiep: "tui", ly: "hành trang gần đầy", tin: ["Trợ Thủ: hành trang sắp đầy"] });
      const dem = await env.DB.prepare("SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND trang_thai = 2")
        .bind(nd.id, slot, ngay).first();
      const daTra = (dem && dem.n) || 0;
      if (daTra >= 50) return json({ nv: hero, tiep: "het", ly: "hôm nay đã trả đủ 50 nhiệm vụ Dã Tẩu" });
      const dang = await env.DB.prepare("SELECT * FROM da_tau WHERE user_id = ? AND slot = ? AND trang_thai = 1 ORDER BY id LIMIT 1")
        .bind(nd.id, slot).first();
      if (dang) {
        if (dang.character_id !== row.id || dang.ngay !== ngay || !datauBound(hero,row.id,dang)) return loi(409, "Nhiệm vụ cũ cần đối soát chủ sở hữu — lượt trợ thủ được giữ lại");
        return json({ nv: hero, tiep: "danh", nvDt: { khoa: dang.id, id: dang.id_nv, loai: dang.loai, ten: dang.ten },
                      tin: [`Trợ Thủ: làm nhiệm vụ Dã Tẩu ${dang.ten} (đã trả ${daTra}/50 hôm nay)`] });
      }
      // chưa có nhiệm vụ đang làm: nhận hộ một nhiệm vụ như /api/da-tau viec "nhan"
      const lvl = Math.max(1, Number(hero.lvl) || 1);
      const memoKey='dt-assistant:'+nd.id+':'+slot+':'+row.id;
      let selected=c.requestMemo?.get(memoKey);
      if(!selected){selected=datauSelect(lvl);c.requestMemo?.set(memoKey,selected);}
      const {type,link,q}=selected,loai=String(type);
      const band=datauBand(lvl);if(link<band[1]||link>band[2]||!datauAllowed(type,q,link))return loi(409,"Cấp nhân vật đã thay đổi — hãy mở lại Trợ Thủ");
      const contract=datauContract(hero,row.id,type,q);
      if(!contract)return loi(409,"Chưa xác nhận được chỉ số gốc của nhiệm vụ");
      const results = await chayNT(raw, [...activityWrite(raw,nd.id,slot,hero,row),raw.prepare(
        "INSERT INTO da_tau (user_id,slot,character_id,id_nv,loai,ten,link,ngay,trang_thai,tao_luc,contract) SELECT ?,?,?,?,?,?,?,?,1,datetime('now'),? " +
        "WHERE (SELECT COUNT(*) FROM da_tau WHERE user_id=? AND slot=? AND ngay=?)<50 AND NOT EXISTS (SELECT 1 FROM da_tau WHERE user_id=? AND slot=? AND ngay=? AND id_nv=?) AND NOT EXISTS(SELECT 1 FROM da_tau WHERE user_id=? AND slot=? AND trang_thai=1)")
        .bind(nd.id,slot,row.id,q.id,type,q.ten,link,ngay,JSON.stringify(contract),nd.id,slot,ngay,nd.id,slot,ngay,q.id,nd.id,slot),chanNT(raw)]);
      const khoa = results[2].meta.last_row_id;
      return json({ nv: hero, tiep: "danh", nvDt: { khoa, id: q.id, loai: Number(loai), ten: q.ten },
                    tin: [`Trợ Thủ: đã nhận nhiệm vụ Dã Tẩu ${q.ten || q.id} (đã trả ${daTra}/50 hôm nay)`] });
    }

    if (viec === "st") {
      if (!tl().st) return json({ nv: hero, tiep: "dung", ly: "chưa mở khoá tự săn Boss Sát thủ hôm nay" });
      return json({ nv: hero, tiep: "het", ly: "Nhiếp Thí Trần (Boss Sát thủ) chưa có trên bản Cloudflare" });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
