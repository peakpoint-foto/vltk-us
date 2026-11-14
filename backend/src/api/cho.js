// Endpoint /api/cho  (tách từ index.js)
// KIỂM PHÁT HÀNH 11/11/2026: mọi thao tác đổi tiền/đồ là MỘT lô D1 nguyên tử (nguyentu.js):
//   [xoá/chèn tin có điều kiện] + [ghi nhân vật có điều kiện ver] + [cộng vàng người bán bằng json_set] — câu nào không ăn thì cả lô hoàn tác
//   và dispatcher chạy lại handler với dữ liệu mới (tin đã bán → "Tin đã bán…").
import { SO_O, json, loi } from "../util.js";
import { chanNT, chayNT, XungDot } from "../nguyentu.js";
import { ghiGiaoDich } from "../lichsu.js";
import { nhanMon } from "../tui.js";
import { marketSchema } from "../cho-schema.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { itemData } from "../item-data.js";
import { marketRows, marketStall, marketTotal } from "../market-view.js";
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

export async function choTroi(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Chợ trời (net.js cho(o, b): viec = toi | ds | dinhGia | thuHoi | mua | mo | xem).
    const body = await request.json().catch(() => ({}));
    const slot = Number(body.o ?? 0);
    if (!Number.isSafeInteger(slot) || slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
    const viec = String(body.viec || "ds");
    const raw = env.DB.raw;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?")
      .bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại chợ");
    await marketSchema(raw);
    const hero = JSON.parse(row.data);
    let operation;
    const persist = async (commands,summary) => {
      const answer=commitNpcOperation(hero,row,operation,summary);
      await chayNT(raw,commands());row.ver++;
      return answer;
    };
    const bag = Array.isArray(hero.bag) ? hero.bag : [];
    const dsBan = async (loc) => {
      const st = await env.DB.prepare(
        "SELECT id, user_id, ten, u, n, k, gia, luc, item FROM cho " + (loc ? "WHERE user_id = ? " : "") + "ORDER BY gia ASC, id ASC LIMIT 50")
        .bind(...(loc ? [loc === true ? nd.id : loc] : [])).all();
      return marketRows(st.results || []);
    };
    const reply = async data => {
      const sap = {...hero.sap,...marketStall(await dsBan(true),nd.id,nd.id),v:row.ver};
      const npcOp=await issueNpcOperation(row,'market',env.SESSION_KEY,hero);
      const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
      if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi — hãy mở lại chợ');
      if(current.ver!==row.ver)throw new XungDot();
      return json({...data,sap,nv:{...hero,sap},npcOp});
    };
    if (['dinhGia','mua','thuHoi'].includes(viec)) {
      try{operation=await checkNpcOperation(hero,row,'market',body,env.SESSION_KEY);}
      catch(error){if(error instanceof NpcOperationError)return loi(409,error.message);throw error;}
      if(operation.replay)return reply({...operation.response,ds:await dsBan(viec!=='mua')});
    }

    if (viec === "xem" && body.k != null) {
      const seller = typeof body.k === 'string' && /^user:[1-9][0-9]*$/.test(body.k) ? Number(body.k.slice(5)) : NaN;
      if (!Number.isSafeInteger(seller)) return loi(400,"Mã sạp không hợp lệ");
      return reply({xem:marketStall(await dsBan(seller),seller,nd.id)});
    }
    if (viec === "ds" || viec === "mo" || viec === "xem") return reply({ ds: await dsBan(false) });
    if (viec === "toi") return reply({ ds: await dsBan(true) });

    if (viec === "dinhGia") {
      const gia = Number(body.gia ?? body.g);
      if (!Number.isSafeInteger(gia) || gia < 1 || gia > 1000000000) return loi(400, "Giá bán phải là số nguyên 1..1000000000");
      if (body.id != null) {
        const id=Number(body.id),oldGia=Number(body.oldGia);
        if (!Number.isSafeInteger(id)||id<=0||!Number.isSafeInteger(oldGia)||oldGia<1||oldGia>1000000000) return loi(400,"Tin hoặc giá cũ không hợp lệ");
        const tin=await raw.prepare('SELECT gia FROM cho WHERE id = ? AND user_id = ?').bind(id,nd.id).first();
        if (!tin||tin.gia!==oldGia) return loi(409,"Tin bán đã thay đổi — hãy mở lại sạp");
        const done=await persist(()=>[...activityWrite(raw,nd.id,slot,hero,row),raw.prepare('UPDATE cho SET gia = ? WHERE id = ? AND user_id = ? AND gia = ?').bind(gia,id,nd.id,oldGia),chanNT(raw)],{ok:true,msg:'Đã đổi giá'});
        return reply({...done,ds:await dsBan(true)});
      }
      const u = Number(body.u);
      if (!Number.isSafeInteger(u) || u <= 0) return loi(400, "Mã vật phẩm không hợp lệ");
      const n = Number(body.n ?? 1);
      if (!Number.isSafeInteger(n) || n < 1 || n > 99) return loi(400, "Số lượng phải là số nguyên 1..99");
      const it = bag.find((b) => b && Number(b.u) === u && (Number(b.n) || 0) >= n);
      if (!it) return loi(409, "Không đủ vật phẩm trong túi");
      if (it.het || it.kbh) return loi(409, "Vật phẩm này không thể bày bán");
      // Local UIDs can be reused; retry must retain the original selected stack.
      const key = 'market-listing:' + row.id;
      const selected = JSON.stringify({ u: it.u, n: it.n, data: itemData(it) });
      if (c.requestMemo?.has(key) && c.requestMemo.get(key) !== selected)
        return loi(409, "Vật phẩm đã thay đổi — hãy chọn lại món đăng bán");
      c.requestMemo?.set(key, selected);
      if(body.selection!=null){
        let seen;try{seen=JSON.parse(body.selection);}catch{return loi(400,'Dữ liệu món đã chọn không hợp lệ');}
        if(!seen||typeof seen!=='object'||Array.isArray(seen))return loi(400,'Dữ liệu món đã chọn không hợp lệ');
        if(JSON.stringify({u:seen.u,n:seen.n,data:itemData(seen)})!==selected)return loi(409,'Vật phẩm đã thay đổi — hãy chọn lại món đăng bán');
      }
      const transfer = { ...it, n };
      it.n = (Number(it.n) || 0) - n;
      if (it.n <= 0) bag.splice(bag.indexOf(it), 1);
      hero.bag = bag;
      const done=await persist(()=>[
        ...activityWrite(raw, nd.id, slot, hero, row),
        raw.prepare("INSERT INTO cho (user_id, ten, u, n, k, gia, item) VALUES (?,?,?,?,?,?,?)").bind(nd.id, nd.ten, u, n, it.k || "srv:" + u, gia, JSON.stringify(transfer)),
      ],{ok:true,msg:'Đã đăng bán'});
      await ghiGiaoDich(env, { uid: nd.id, slot, ten: hero.name, loai: "cho-dang", chiTiet: `${it.k || "srv:" + u} ×${n} (tin mới)`, tien: gia });
      return reply({...done,ds:await dsBan(true)});
    }

    if (viec === "thuHoi") {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id <= 0) return loi(400, "Mã tin bán không hợp lệ");
      const tin = await env.DB.prepare("SELECT u, n, k, item FROM cho WHERE id = ? AND user_id = ?").bind(id, nd.id).first();
      if (!tin) return loi(409, "Không thấy tin của bạn");
      if (!nhanMon(hero, tin.item ? { ...JSON.parse(tin.item), n: tin.n, k: tin.k } : { u: tin.u, n: tin.n, k: tin.k })) return loi(409, "Hành trang không đủ chỗ — tin bán vẫn được giữ");
      const done=await persist(()=>[
        raw.prepare("DELETE FROM cho WHERE id = ? AND user_id = ?").bind(id, nd.id), raw.prepare("INSERT INTO chan_nt (x) SELECT NULL WHERE changes() = 0"),
        ...activityWrite(raw, nd.id, slot, hero, row),
      ],{ok:true,msg:'Đã thu hồi'});
      return reply({...done,ds:await dsBan(true)});
    }

    if (viec === "mua") {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id <= 0) return loi(400, "Mã tin bán không hợp lệ");
      const tin = await env.DB.prepare("SELECT id, user_id, ten, u, n, k, gia, item FROM cho WHERE id = ?").bind(id).first();
      if (!tin) return loi(409, "Tin đã bán hoặc không tồn tại");
      if (tin.user_id === nd.id) return loi(409, "Không mua tin của chính mình");
      const item = tin.item ? { ...JSON.parse(tin.item), n: tin.n, k: tin.k } : { u: tin.u, n: tin.n, k: tin.k };
      if (item.het || item.kbh) return loi(409, "Vật phẩm này không thể giao dịch — người bán cần thu hồi tin");
      if (!await raw.prepare("SELECT slot FROM characters WHERE user_id = ? ORDER BY slot LIMIT 1").bind(tin.user_id).first()) return loi(409, "Người bán chưa có nhân vật nhận tiền");
      // G3: thuế sạp — người MUA trả giá niêm yết + thuế, người bán nhận đủ giá niêm yết
      const phaiTra = marketTotal(Number(tin.gia) || 0);
      if (body.gia != null && (!Number.isSafeInteger(Number(body.gia)) || Number(body.gia)!==phaiTra)) return loi(409,"Giá bán đã thay đổi — hãy mở lại tin trước khi mua");
      if ((Number(hero.gold) || 0) < phaiTra) return loi(409, "Không đủ vàng");
      hero.gold = (Number(hero.gold) || 0) - phaiTra;
      if (!nhanMon(hero, item)) return loi(409, "Hành trang không đủ chỗ");
      const done=await persist(()=>[
        // tin phải còn đúng giá này (chưa bị thu hồi/mua/đổi) thì mới ăn
        raw.prepare("DELETE FROM cho WHERE id = ? AND user_id = ? AND gia = ? AND u = ? AND n = ?").bind(id, tin.user_id, tin.gia, tin.u, tin.n), chanNT(raw),
        ...activityWrite(raw, nd.id, slot, hero, row),
        // cộng vàng cho người bán (nhân vật ô thấp nhất của họ) ngay trong SQL — không đọc-rồi-ghi
        raw.prepare("UPDATE characters SET data = json_set(data, '$.gold', COALESCE(json_extract(data, '$.gold'), 0) + ?), ver = ver + 1, sua_luc = datetime('now') " +
          "WHERE user_id = ? AND slot = (SELECT MIN(slot) FROM characters WHERE user_id = ?)").bind(tin.gia, tin.user_id, tin.user_id),
        chanNT(raw),
      ],{ok:true,msg:'Đã mua '+tin.ten+' #'+id});
      // F7: ghi sổ cả người mua và người bán (lỗi ghi sổ không làm hỏng giao dịch)
      await ghiGiaoDich(env, { uid: nd.id, slot, ten: hero.name, loai: "cho-mua", chiTiet: `${tin.k} ×${tin.n} (tin #${id})`, tien: tin.gia });
      await ghiGiaoDich(env, { uid: tin.user_id, slot: -1, ten: tin.ten, loai: "cho-ban", chiTiet: `${tin.k} ×${tin.n} (tin #${id})`, tien: tin.gia });
      return reply({...done,ds:await dsBan(false)});
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
