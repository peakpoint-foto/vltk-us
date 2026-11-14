// Endpoint /api/giao-dich  (tách từ index.js)
// KIỂM PHÁT HÀNH 11/11/2026: viết lại cho NGUYÊN TỬ (nguyentu.js). Mọi thay đổi đồ/vàng là MỘT lô D1:
//   [ghi nhân vật có điều kiện ver] + [cập nhật hàng giao_dich có điều kiện trạng thái cũ] — câu nào không ăn thì cả lô hoàn tác, handler chạy lại.
// Sửa luôn: đặt vàng nhiều lần làm mất vàng cũ; huỷ/từ chối không hoàn đồ, vàng đã đặt; xác nhận đồng thời giao hai lần.
import { SO_O, json, loi } from "../util.js";
import { chanNT, chayNT } from "../nguyentu.js";
import { ghiGiaoDich, moNgan } from "../lichsu.js";
import { nhanMon } from "../tui.js";
import { tradeSchema } from "../trade-schema.js";
import { tradeSnapshot } from "../trade-contract.js";
import { replaceOffer } from "../trade-items.js";
import {activityOwner,activityWrite} from '../activity-schema.js';
import {itemData} from '../item-data.js';

export async function giaoDich(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Giao dịch (net.js giaoDich(o,b): viec = mo | xin | nhan | tuChoi | dat | tien | khoa | xn | huy)
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "");
    const ten = String(body.ten || "");
    const slot = Number(body.o ?? 0);
    if(!Number.isSafeInteger(slot)||slot<0||slot>=SO_O)return loi(400,'Ô nhân vật 0..2');
    const raw=env.DB.raw;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if(!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy mở lại giao dịch');
    await tradeSchema(raw);
    const docNhanVat = async (uid, targetSlot) => {
      if (targetSlot == null) return null; // Legacy escrow needs explicit recovery.
      const r = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(uid, targetSlot).first();
      return r&&activityOwner({...c,nd:{id:uid}},r,targetSlot) ? { slot: targetSlot, hero: JSON.parse(r.data), row:r } : null;
    };
    const hero = JSON.parse(row.data);
    const bag = Array.isArray(hero.bag) ? hero.bag : [];
    const save=async commands=>{await chayNT(raw,[...activityWrite(raw,nd.id,slot,hero,row),...commands]);row.ver++;};
    const pin=items=>{const key='trade-selection:'+nd.id+':'+slot,selected=JSON.stringify(items.map(item=>item?{u:item.u,n:item.n,data:itemData(item)}:null));if(c.requestMemo?.has(key)&&c.requestMemo.get(key)!==selected)return false;c.requestMemo?.set(key,selected);return true;};
    const cuaToi = async () => {
      const g = await env.DB.prepare("SELECT * FROM giao_dich WHERE a_user = ? OR b_user = ? ORDER BY id DESC LIMIT 1")
        .bind(nd.id, nd.id).first();
      return g || null;
    };
    const traVe = async (msg,finished=false) => {
      const snapshot=await tradeSnapshot(env,nd.id,slot);
      if(snapshot.cid!==row.id)return loi(409,'Nhân vật đã thay đổi — hãy mở lại giao dịch');
      return json({ gd: finished&&!snapshot.gd.id?null:snapshot.gd, msg, ok: true, nv: snapshot.hero });
    };
    if (viec === 'xem') return traVe('');
    if (viec === 'mo' && !ten) {
      hero.srv={...hero.srv,tradeOpen:body.on!==0};
      await save([]);
      return traVe(hero.srv.tradeOpen?'Đã mở giao dịch':'Đã đóng lời mời giao dịch');
    }

    if (viec === "mo" || viec === "xin") {
      if (await cuaToi()) return loi(409, "Bạn đang trong giao dịch khác");
      const candidates = await raw.prepare("SELECT DISTINCT u.id, u.ten FROM users u LEFT JOIN characters c ON c.user_id = u.id WHERE u.ten = ? OR json_extract(c.data,'$.name') = ? LIMIT 2").bind(ten,ten).all();
      if(candidates.results.length>1) return loi(409,"Tên người chơi bị trùng, hãy dùng tên tài khoản");
      const u = candidates.results[0];
      if (!u) return loi(409, "Không thấy người chơi " + ten);
      if (u.id === nd.id) return loi(409, "Không giao dịch với chính mình");
      if (await env.DB.prepare("SELECT id FROM giao_dich WHERE a_user = ? OR b_user = ?").bind(u.id, u.id).first()) return loi(409, "Người chơi đó đang trong giao dịch khác");
      try {
        await chayNT(raw,[raw.prepare("INSERT INTO giao_dich (a_user, a_ten, b_user, b_ten, a_slot) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM characters WHERE user_id = ? AND slot = ? AND id = ? AND ver = ?)")
          .bind(nd.id,nd.ten,u.id,u.ten,slot,nd.id,slot,row.id,row.ver),chanNT(raw)]);
      } catch (e) {
        if (String(e.message).includes('trade_account_busy')) return loi(409, "Một bên đang trong giao dịch khác");
        throw e;
      }
      return traVe("Đã mời giao dịch " + ten);
    }
    const g = await cuaToi();
    if (!g) return loi(409, "Không có giao dịch");
    if (Number(body.id) !== g.id) return loi(409, "Phiên giao dịch đã thay đổi, hãy tải lại");
    if (['dat','tien','khoa','xn'].includes(viec) && (!Number.isSafeInteger(body.rev) || body.rev !== g.rev))
      return loi(409, "Nội dung giao dịch đã thay đổi, hãy kiểm tra lại");
    const laA = g.a_user === nd.id;
    const slotColumn = laA ? 'a_slot' : 'b_slot';
    if (g[slotColumn] == null && viec !== 'huy' && viec !== 'tuChoi') {
      // Only an empty side can bind its first character; never guess legacy funds.
      if (Number(laA ? g.a_tien : g.b_tien) || JSON.parse((laA ? g.a_do : g.b_do) || '[]').length)
        return loi(409, "Giao dịch cũ cần khôi phục nhân vật gốc trước khi tiếp tục");
      await save([raw.prepare(`UPDATE giao_dich SET ${slotColumn} = ? WHERE id = ? AND ${slotColumn} IS NULL`).bind(slot,g.id),chanNT(raw)]);
      const bound = await raw.prepare(`SELECT ${slotColumn} FROM giao_dich WHERE id = ?`).bind(g.id).first();
      if (!bound || bound[slotColumn] !== slot) return loi(409, "Giao dịch đã gắn với nhân vật khác");
      g[slotColumn] = slot;
    }
    if (!['huy','tuChoi'].includes(viec) && g[slotColumn] !== slot) return loi(409, "Hãy dùng nhân vật đã mở giao dịch");

    if (viec === "huy" || viec === "tuChoi") {
      // Return escrow to each original character and delete the trade in one batch.
      const lenh = [raw.prepare("DELETE FROM giao_dich WHERE id = ? AND COALESCE(a_do,'[]') = ? AND COALESCE(b_do,'[]') = ? AND a_tien = ? AND b_tien = ?")
        .bind(g.id, g.a_do || "[]", g.b_do || "[]", g.a_tien, g.b_tien), chanNT(raw)];
      let writesRequester=false;
      for (const [uid, targetSlot, doJson, tien] of [[g.a_user, g.a_slot, g.a_do, g.a_tien], [g.b_user, g.b_slot, g.b_do, g.b_tien]]) {
        const ds = JSON.parse(doJson || "[]");
        if (!uid || (!ds.length && !(tien > 0))) continue;
        const t = await docNhanVat(uid, targetSlot);
        if (!t) return loi(409, "Không có nhân vật nhận lại tài sản; giao dịch vẫn được giữ");
        for (const item of ds) if (!nhanMon(t.hero, item)) return loi(409, "Hành trang không đủ chỗ nhận lại; giao dịch vẫn được giữ");
        t.hero.gold = (Number(t.hero.gold) || 0) + (Number(tien) || 0);
        lenh.push(...activityWrite(raw, uid, t.slot, t.hero, t.row));
        if(uid===nd.id&&t.slot===slot)writesRequester=true;
      }
      if(!writesRequester)lenh.unshift(...activityWrite(raw,nd.id,slot,hero,row));
      await chayNT(raw, lenh);
      return traVe('Đã huỷ giao dịch',true);
    }
    if (viec === "nhan") {
      if (g.b_user !== nd.id) return loi(409, "Bạn không phải bên nhận");
      return traVe("Đã nhận giao dịch");
    }
    if (viec === "dat") {
      if (Array.isArray(body.ds)) {
        if(g.a_khoa||g.b_khoa) return loi(409,"Hãy bỏ khóa trước khi đổi vật phẩm");
        const cot=laA?'a_do':'b_do',old=JSON.parse(g[cot]||'[]');
        if(!pin(body.ds.map(entry=>entry&&(old.find(it=>it.u===Number(entry.u))||bag.find(it=>it.u===Number(entry.u))))))return loi(409,'Vật phẩm đã thay đổi — hãy chọn lại giao dịch');
        const changed=replaceOffer(hero,old,body.ds);
        if(changed.error) return loi(409,changed.error);
        await save([raw.prepare(`UPDATE giao_dich SET ${cot} = ?, rev = rev + 1, a_khoa = 0, b_khoa = 0, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ?`).bind(JSON.stringify(changed.items),g.id,g.rev),chanNT(raw)]);
        return traVe('Đã cập nhật vật phẩm giao dịch');
      }
      const u = Number(body.u);
      if(!Number.isSafeInteger(u)||u<=0)return loi(400,'Mã vật phẩm không hợp lệ');
      const n = body.n == null ? 1 : Number(body.n);
      if (!Number.isSafeInteger(n) || n < 1) return loi(400, "Số lượng phải là số nguyên dương");
      const it = bag.find((b) => b && Number(b.u) === u && (Number(b.n) || 0) >= n);
      if (!it) return loi(409, "Không đủ vật phẩm");
      if(it.het||it.kbh) return loi(409,"Vật phẩm này không thể giao dịch");
      if(!pin([it]))return loi(409,'Vật phẩm đã thay đổi — hãy chọn lại giao dịch');
      it.n -= n;
      if (it.n <= 0) bag.splice(bag.indexOf(it), 1);
      const cot = laA ? "a_do" : "b_do";
      const cu = (laA ? g.a_do : g.b_do);
      const ds = JSON.parse(cu || "[]");
      // IDs are local to a character and can be reused after an item leaves it.
      // Keep each offered snapshot, including all equipment attributes.
      if(ds.length>=32) return loi(409,"Khung giao dịch không còn chỗ");
      ds.push({ ...it, u:Math.min(0,...ds.map(item=>Number(item.u)||0))-1, n, k: it.k || "srv:" + u });
      await save([
        raw.prepare(`UPDATE giao_dich SET ${cot} = ?, rev = rev + 1, a_khoa = 0, b_khoa = 0, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ? AND COALESCE(${cot},'[]') = ?`)
          .bind(JSON.stringify(ds), g.id, g.rev, cu || "[]"), chanNT(raw),
      ]);
      return traVe("Đã đặt vật phẩm");
    }
    if (viec === "tien") {
      // ĐẶT tổng vàng = n (không cộng dồn): hoàn phần đã đặt trước đó rồi trừ n mới
      const n = body.n == null ? 0 : Number(body.n);
      if (!Number.isSafeInteger(n) || n < 0) return loi(400, "Số tiền không hợp lệ");
      const truoc = Number(laA ? g.a_tien : g.b_tien) || 0;
      const co = Number(hero.gold) || 0;
      if (n > co + truoc) return loi(409, "Không đủ vàng");
      hero.gold = co + truoc - n;
      const cot = laA ? "a_tien" : "b_tien";
      await save([
        raw.prepare(`UPDATE giao_dich SET ${cot} = ?, rev = rev + 1, a_khoa = 0, b_khoa = 0, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ? AND ${cot} = ?`).bind(n, g.id, g.rev, truoc), chanNT(raw),
      ]);
      return traVe("Đã đặt vàng");
    }
    if (viec === "khoa") {
      const on = body.on === 0 ? 0 : 1;
      await save([raw.prepare(`UPDATE giao_dich SET ${laA ? "a_khoa" : "b_khoa"} = ?, rev = rev + ?, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ?`).bind(on,on?0:1,g.id,g.rev),chanNT(raw)]);
      return traVe("Đã khoá");
    }
    if (viec === "xn") {
      if (!g.a_khoa || !g.b_khoa) return loi(409, "Cả hai bên phải khóa trước khi xác nhận");
      if (body.on === 0) {
        await save([raw.prepare("UPDATE giao_dich SET a_xn = 0, b_xn = 0, rev = rev + 1 WHERE id = ? AND rev = ?").bind(g.id,g.rev),chanNT(raw)]);
        return traVe("Đã bỏ xác nhận");
      }
      await save([raw.prepare(`UPDATE giao_dich SET ${laA ? "a_xn" : "b_xn"} = ? WHERE id = ? AND rev = ? AND a_khoa = 1 AND b_khoa = 1 AND COALESCE(a_do,'[]') = ? AND COALESCE(b_do,'[]') = ? AND a_tien = ? AND b_tien = ?`)
        .bind(1,g.id,g.rev,g.a_do||'[]',g.b_do||'[]',g.a_tien,g.b_tien),chanNT(raw)]);
      const g2 = await env.DB.prepare("SELECT * FROM giao_dich WHERE id = ?").bind(g.id).first();
      if (!g2) return loi(409, "Giao dịch đã kết thúc");
      if (!g2.a_xn || !g2.b_xn) return traVe("Đã xác nhận, chờ bên kia");
      // hai bên cùng xác nhận: chuyển đồ + vàng chéo nhau trong MỘT lô; DELETE có điều kiện đảm bảo chỉ MỘT yêu cầu thắng
      if (g2.rev !== g.rev) return loi(409, "Nội dung giao dịch đã thay đổi, hãy kiểm tra lại");
      const lenh = [raw.prepare("DELETE FROM giao_dich WHERE id = ? AND rev = ? AND a_khoa = 1 AND b_khoa = 1 AND a_xn = 1 AND b_xn = 1 AND COALESCE(a_do,'[]') = ? AND COALESCE(b_do,'[]') = ? AND a_tien = ? AND b_tien = ?")
        .bind(g2.id, g2.rev, g2.a_do || "[]", g2.b_do || "[]", g2.a_tien, g2.b_tien), chanNT(raw)];
      const nhat = [];   // F7: mỗi bên nhận gì — ghi lich_su_gd sau khi lô thành công
      for (const [den, targetSlot, doJson, tien] of [[g2.b_user, g2.b_slot, g2.a_do, g2.a_tien], [g2.a_user, g2.a_slot, g2.b_do, g2.b_tien]]) {
        const t = await docNhanVat(den, targetSlot);
        if (!t) return loi(409, "Người nhận không có nhân vật");
        for (const item of JSON.parse(doJson || "[]")) if (!nhanMon(t.hero, item)) return loi(409, "Hành trang người nhận không đủ chỗ; giao dịch vẫn được giữ");
        t.hero.gold = (Number(t.hero.gold) || 0) + (Number(tien) || 0);
        lenh.push(...activityWrite(raw, den, t.slot, t.hero, t.row));
        nhat.push({ uid: den, slot: t.slot, ten: t.hero.name, ds: JSON.parse(doJson || "[]"), tien: Number(tien) || 0 });
      }
      await chayNT(raw, lenh);
      for (const x of nhat) {
        await ghiGiaoDich(env, {
          uid: x.uid, slot: x.slot, ten: x.ten, loai: "giao-dich", tien: x.tien,
          chiTiet: "nhận " + (moNgan(x.ds) || "0 món") + (x.tien > 0 ? ` + ${x.tien} vàng` : ""),
        });
      }
      return traVe('Giao dịch xong',true);
    }
    return loi(400, "viec chưa hỗ trợ: " + viec);
}
