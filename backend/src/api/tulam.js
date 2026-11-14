// Endpoint /api/tu-lam  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import {daTau} from './datau.js';
import {daTauSchema} from '../da-tau-schema.js';

export async function tuLam(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Tự làm nhiệm vụ ngày — Trợ Thủ "Nhiệm vụ ngày" (net.js tuLam(o,b): {viec: "mo" | "dt" | "st"}).
    // Client đọc {nv, tin, tiep: "danh"|"cho"|"tui"|"het"|"dung"|"lai", ly, giay} rồi tự đi đánh.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    const hero = JSON.parse(row.data);
    const ngay = new Date().toISOString().slice(0, 10);
    const GIA = { dt: 10, st: 5 };
    const luuHero = () => env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
      .bind(JSON.stringify(hero), nd.id, slot).run();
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
      await luuHero();
      await env.DB.prepare(
        "INSERT INTO tu_lam (user_id, slot, ngay, loai, gia, luc) VALUES (?,?,?,?,?,datetime('now')) " +
        "ON CONFLICT(user_id, slot, loai, ngay) DO UPDATE SET gia = excluded.gia, luc = datetime('now')")
        .bind(nd.id, slot, ngay, loai, gia).run();
      return json({ nv: hero, msg: `Đã mở khoá ${loai === "st" ? "tự săn Boss Sát thủ" : "tự làm Dã Tẩu"} (−${gia} Xu)` });
    }

    if (viec === "dt") {
      if (!tl().dt) return json({ nv: hero, tiep: "dung", ly: "chưa mở khoá tự làm Dã Tẩu hôm nay" });
      await daTauSchema(env.DB.raw);
      const bag = Array.isArray(hero.bag) ? hero.bag : [];
      if (bag.length >= 110) return json({ nv: hero, tiep: "tui", ly: "hành trang gần đầy", tin: ["Trợ Thủ: hành trang sắp đầy"] });
      const dem = await env.DB.prepare("SELECT COUNT(*) AS n FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND trang_thai = 2")
        .bind(nd.id, slot, ngay).first();
      const daTra = (dem && dem.n) || 0;
      if (daTra >= 50) return json({ nv: hero, tiep: "het", ly: "hôm nay đã trả đủ 50 nhiệm vụ Dã Tẩu" });
      const dang = await env.DB.prepare("SELECT id, id_nv, loai, ten FROM da_tau WHERE user_id = ? AND slot = ? AND ngay = ? AND trang_thai = 1 ORDER BY id LIMIT 1")
        .bind(nd.id, slot, ngay).first();
      if (dang) {
        return json({ nv: hero, tiep: "danh", nvDt: { khoa: dang.id, id: dang.id_nv, loai: dang.loai, ten: dang.ten },
                      tin: [`Trợ Thủ: làm nhiệm vụ Dã Tẩu ${dang.ten} (đã trả ${daTra}/50 hôm nay)`] });
      }
      // Share objective validation and the atomic single-active/day-limit guard.
      const invoke=body=>daTau({...c,request:new Request(request.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({o:slot,...body})})});
      const opened=await invoke({viec:'mo'}),menu=await opened.json();
      if(!opened.ok)return json(menu,opened.status);
      const choice=menu.goiY?.[0];
      if(!choice||(menu.homNay?.nhan||0)>=50)return json({nv:hero,tiep:'het',ly:'không còn nhiệm vụ có thể nhận hôm nay'});
      const accepted=await invoke({viec:'nhan',id:choice.id,loai:choice.loai,link:choice.link}),result=await accepted.json();
      if(!accepted.ok)return json({...result,tiep:'cho'},accepted.status);
      const active=result.ds.find(q=>q.trang_thai===1);
      return json({...result,tiep:'danh',nvDt:{khoa:active.id,id:active.id_nv,loai:active.loai,ten:active.ten},tin:[result.msg]});
    }

    if (viec === "st") {
      if (!tl().st) return json({ nv: hero, tiep: "dung", ly: "chưa mở khoá tự săn Boss Sát thủ hôm nay" });
      return json({ nv: hero, tiep: "het", ly: "Nhiếp Thí Trần (Boss Sát thủ) chưa có trên bản Cloudflare" });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
