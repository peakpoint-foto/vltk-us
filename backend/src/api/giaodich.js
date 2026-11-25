// Endpoint /api/giao-dich  (tách từ index.js)
// KIỂM PHÁT HÀNH 11/11/2026: viết lại cho NGUYÊN TỬ (nguyentu.js). Mọi thay đổi đồ/vàng là MỘT lô D1:
//   [ghi nhân vật có điều kiện ver] + [cập nhật hàng giao_dich có điều kiện trạng thái cũ] — câu nào không ăn thì cả lô hoàn tác, handler chạy lại.
// Sửa luôn: đặt vàng nhiều lần làm mất vàng cũ; huỷ/từ chối không hoàn đồ, vàng đã đặt; xác nhận đồng thời giao hai lần.
import { json, loi } from "../util.js";
import { chanNT, chayNT, ghiChan } from "../nguyentu.js";
import { ghiGiaoDich, moNgan } from "../lichsu.js";
import { nhanMon } from "../tui.js";
import { tradeSchema } from "../trade-schema.js";
import { tradePayload } from "../trade-contract.js";
import { replaceOffer } from "../trade-items.js";
import { duocChuyenNhuong, LOI_KHONG_CHUYEN_NHUONG } from "../chuyen-nhuong.js";

export async function giaoDich(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Giao dịch (net.js giaoDich(o,b): viec = mo | xin | nhan | tuChoi | dat | tien | khoa | xn | huy)
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "");
    const ten = String(body.ten || "");
    const slot = Number(body.o) | 0;
    const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    const raw = env.DB.raw, ver = env.DB._ver.get((nd.id | 0) + ":" + (slot | 0));
    await tradeSchema(raw);
    const docNhanVat = async (uid, targetSlot) => {
      if (targetSlot == null) return null; // Legacy escrow needs explicit recovery.
      const r = await raw.prepare("SELECT data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(uid, targetSlot).first();
      return r ? { slot: targetSlot, hero: JSON.parse(r.data), ver: Number(r.ver) || 0 } : null;
    };
    const hero = JSON.parse(row.data);
    const bag = Array.isArray(hero.bag) ? hero.bag : [];
    const moTa = g => tradePayload(g,nd.id,slot,!!hero.srv?.tradeOpen);
    const cuaToi = async () => {
      const g = await env.DB.prepare("SELECT * FROM giao_dich WHERE a_user = ? OR b_user = ? ORDER BY id DESC LIMIT 1")
        .bind(nd.id, nd.id).first();
      return g || null;
    };
    const traVe = async (msg) => {
      const g = await cuaToi();
      return json({ gd: moTa(g), msg, ok: true, nv: hero });
    };
    if (viec === 'xem') return traVe('');
    if (viec === 'mo' && !ten) {
      hero.srv={...hero.srv,tradeOpen:body.on!==0};
      await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?").bind(JSON.stringify(hero),nd.id,slot).run();
      return traVe(hero.srv.tradeOpen?'Đã mở giao dịch':'Đã đóng lời mời giao dịch');
    }
    const nhoVer = () => env.DB._ver.set((nd.id | 0) + ":" + (slot | 0), ver + 1);

    if (viec === "mo" || viec === "xin") {
      if (await cuaToi()) return loi(409, "Bạn đang trong giao dịch khác");
      const candidates = await raw.prepare("SELECT DISTINCT u.id, u.ten FROM users u LEFT JOIN characters c ON c.user_id = u.id WHERE u.ten = ? OR json_extract(c.data,'$.name') = ? LIMIT 2").bind(ten,ten).all();
      if(candidates.results.length>1) return loi(409,"Tên người chơi bị trùng, hãy dùng tên tài khoản");
      const u = candidates.results[0];
      if (!u) return loi(409, "Không thấy người chơi " + ten);
      if (u.id === nd.id) return loi(409, "Không giao dịch với chính mình");
      // `viec:'mo'` without a name toggles srv.tradeOpen. A player who explicitly closed
      // invitations (false on every character) must not be lockable by strangers; an unset
      // flag stays open so existing characters keep their behaviour.
      const moi = await raw.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN json_extract(data,'$.srv.tradeOpen') = 0 THEN 0 ELSE 1 END),0) AS mo FROM characters WHERE user_id = ?").bind(u.id).first();
      if (moi && Number(moi.total) > 0 && !Number(moi.mo)) return loi(409, "Người chơi đó đã đóng lời mời giao dịch");
      if (await env.DB.prepare("SELECT id FROM giao_dich WHERE a_user = ? OR b_user = ?").bind(u.id, u.id).first()) return loi(409, "Người chơi đó đang trong giao dịch khác");
      try {
        // Một câu: chỉ chèn khi CẢ HAI tài khoản còn tồn tại (admin xoá tài khoản chạy song song không để lại giao dịch mồ côi);
        // phía xoá cũng chặn khi đã có hàng giao_dich, nên hai bên luôn có một thứ thắng.
        const ins = await env.DB.prepare("INSERT INTO giao_dich (a_user, a_ten, b_user, b_ten, a_slot) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND EXISTS (SELECT 1 FROM users WHERE id = ?)")
          .bind(nd.id, nd.ten, u.id, u.ten, slot, nd.id, u.id).run();
        if (!ins.meta?.changes) return loi(409, "Không thấy người chơi " + ten);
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
      await raw.prepare(`UPDATE giao_dich SET ${slotColumn} = ? WHERE id = ? AND ${slotColumn} IS NULL`).bind(slot, g.id).run();
      const bound = await raw.prepare(`SELECT ${slotColumn} FROM giao_dich WHERE id = ?`).bind(g.id).first();
      if (!bound || bound[slotColumn] !== slot) return loi(409, "Giao dịch đã gắn với nhân vật khác");
      g[slotColumn] = slot;
    }
    if (!['huy','tuChoi'].includes(viec) && g[slotColumn] !== slot) return loi(409, "Hãy dùng nhân vật đã mở giao dịch");

    if (viec === "huy" || viec === "tuChoi") {
      // Return escrow to each original character and delete the trade in one batch.
      const lenh = [raw.prepare("DELETE FROM giao_dich WHERE id = ? AND COALESCE(a_do,'[]') = ? AND COALESCE(b_do,'[]') = ? AND a_tien = ? AND b_tien = ?")
        .bind(g.id, g.a_do || "[]", g.b_do || "[]", g.a_tien, g.b_tien), chanNT(raw)];
      for (const [uid, targetSlot, doJson, tien] of [[g.a_user, g.a_slot, g.a_do, g.a_tien], [g.b_user, g.b_slot, g.b_do, g.b_tien]]) {
        const ds = JSON.parse(doJson || "[]");
        if (!uid || (!ds.length && !(tien > 0))) continue;
        const t = await docNhanVat(uid, targetSlot);
        if (!t) return loi(409, "Không có nhân vật nhận lại tài sản; giao dịch vẫn được giữ");
        for (const item of ds) if (!nhanMon(t.hero, item)) return loi(409, "Hành trang không đủ chỗ nhận lại; giao dịch vẫn được giữ");
        t.hero.gold = (Number(t.hero.gold) || 0) + (Number(tien) || 0);
        lenh.push(...ghiChan(raw, uid, t.slot, t.hero, t.ver));
        if (uid === nd.id && t.slot === slot) { Object.assign(hero, t.hero); }
      }
      await chayNT(raw, lenh);
      return json({ gd: null, msg: "Đã huỷ giao dịch", ok: true, nv: hero });
    }
    if (viec === "nhan") {
      if (g.b_user !== nd.id) return loi(409, "Bạn không phải bên nhận");
      return traVe("Đã nhận giao dịch");
    }
    if (viec === "dat") {
      if (Array.isArray(body.ds)) {
        if(g.a_khoa||g.b_khoa) return loi(409,"Hãy bỏ khóa trước khi đổi vật phẩm");
        const cot=laA?'a_do':'b_do',old=JSON.parse(g[cot]||'[]');
        const changed=replaceOffer(hero,old,body.ds);
        if(changed.error) return loi(409,changed.error);
        await chayNT(raw,[...ghiChan(raw,nd.id,slot,hero,ver),raw.prepare(`UPDATE giao_dich SET ${cot} = ?, rev = rev + 1, a_khoa = 0, b_khoa = 0, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ?`).bind(JSON.stringify(changed.items),g.id,g.rev),chanNT(raw)]);
        nhoVer();return traVe('Đã cập nhật vật phẩm giao dịch');
      }
      const u = Number(body.u) | 0;
      const n = body.n == null ? 1 : Number(body.n);
      if (!Number.isSafeInteger(n) || n < 1) return loi(400, "Số lượng phải là số nguyên dương");
      const it = bag.find((b) => b && Number(b.u) === u && (Number(b.n) || 0) >= n);
      if (!it) return loi(409, "Không đủ vật phẩm");
      if(!duocChuyenNhuong(it)) return loi(409, LOI_KHONG_CHUYEN_NHUONG);
      it.n -= n;
      if (it.n <= 0) bag.splice(bag.indexOf(it), 1);
      const cot = laA ? "a_do" : "b_do";
      const cu = (laA ? g.a_do : g.b_do);
      const ds = JSON.parse(cu || "[]");
      // IDs are local to a character and can be reused after an item leaves it.
      // Keep each offered snapshot, including all equipment attributes.
      if(ds.length>=32) return loi(409,"Khung giao dịch không còn chỗ");
      ds.push({ ...it, u:Math.min(0,...ds.map(item=>Number(item.u)||0))-1, n, k: it.k || "srv:" + u });
      await chayNT(raw, [
        ...ghiChan(raw, nd.id, slot, hero, ver),
        raw.prepare(`UPDATE giao_dich SET ${cot} = ?, rev = rev + 1, a_khoa = 0, b_khoa = 0, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ? AND COALESCE(${cot},'[]') = ?`)
          .bind(JSON.stringify(ds), g.id, g.rev, cu || "[]"), chanNT(raw),
      ]);
      nhoVer();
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
      await chayNT(raw, [
        ...ghiChan(raw, nd.id, slot, hero, ver),
        raw.prepare(`UPDATE giao_dich SET ${cot} = ?, rev = rev + 1, a_khoa = 0, b_khoa = 0, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ? AND ${cot} = ?`).bind(n, g.id, g.rev, truoc), chanNT(raw),
      ]);
      nhoVer();
      return traVe("Đã đặt vàng");
    }
    if (viec === "khoa") {
      const on = body.on === 0 ? 0 : 1;
      const locked = await env.DB.prepare(`UPDATE giao_dich SET ${laA ? "a_khoa" : "b_khoa"} = ?, rev = rev + ?, a_xn = 0, b_xn = 0 WHERE id = ? AND rev = ?`).bind(on, on ? 0 : 1, g.id, g.rev).run();
      if (!locked.meta?.changes) return loi(409, "Nội dung giao dịch đã thay đổi, hãy kiểm tra lại");
      return traVe("Đã khoá");
    }
    if (viec === "xn") {
      if (!g.a_khoa || !g.b_khoa) return loi(409, "Cả hai bên phải khóa trước khi xác nhận");
      if (body.on === 0) {
        const withdrawn = await raw.prepare("UPDATE giao_dich SET a_xn = 0, b_xn = 0, rev = rev + 1 WHERE id = ? AND rev = ?").bind(g.id,g.rev).run();
        if (!withdrawn.meta?.changes) return loi(409, "Nội dung giao dịch đã thay đổi, hãy kiểm tra lại");
        return traVe("Đã bỏ xác nhận");
      }
      const result = await env.DB.prepare(`UPDATE giao_dich SET ${laA ? "a_xn" : "b_xn"} = ? WHERE id = ? AND rev = ? AND a_khoa = 1 AND b_khoa = 1 AND COALESCE(a_do,'[]') = ? AND COALESCE(b_do,'[]') = ? AND a_tien = ? AND b_tien = ?`)
        .bind(body.on === 0 ? 0 : 1, g.id, g.rev, g.a_do || "[]", g.b_do || "[]", g.a_tien, g.b_tien).run();
      if (!result.meta?.changes) return loi(409, "Nội dung giao dịch đã thay đổi, kiểm tra lại trước khi xác nhận");
      const g2 = await env.DB.prepare("SELECT * FROM giao_dich WHERE id = ?").bind(g.id).first();
      if (!g2) return loi(409, "Giao dịch đã kết thúc");
      if (!g2.a_xn || !g2.b_xn) return traVe("Đã xác nhận, chờ bên kia");
      // hai bên cùng xác nhận: chuyển đồ + vàng chéo nhau trong MỘT lô; DELETE có điều kiện đảm bảo chỉ MỘT yêu cầu thắng
      if (g2.rev !== g.rev) return loi(409, "Nội dung giao dịch đã thay đổi, hãy kiểm tra lại");
      const lenh = [raw.prepare("DELETE FROM giao_dich WHERE id = ? AND rev = ? AND a_khoa = 1 AND b_khoa = 1 AND a_xn = 1 AND b_xn = 1 AND COALESCE(a_do,'[]') = ? AND COALESCE(b_do,'[]') = ? AND a_tien = ? AND b_tien = ?")
        .bind(g2.id, g2.rev, g2.a_do || "[]", g2.b_do || "[]", g2.a_tien, g2.b_tien), chanNT(raw)];
      let moi = null;
      const nhat = [];   // F7: mỗi bên nhận gì — ghi lich_su_gd sau khi lô thành công
      for (const [den, targetSlot, doJson, tien] of [[g2.b_user, g2.b_slot, g2.a_do, g2.a_tien], [g2.a_user, g2.a_slot, g2.b_do, g2.b_tien]]) {
        const t = await docNhanVat(den, targetSlot);
        if (!t) return loi(409, "Người nhận không có nhân vật");
        for (const item of JSON.parse(doJson || "[]")) if (!nhanMon(t.hero, item)) return loi(409, "Hành trang người nhận không đủ chỗ; giao dịch vẫn được giữ");
        t.hero.gold = (Number(t.hero.gold) || 0) + (Number(tien) || 0);
        lenh.push(...ghiChan(raw, den, t.slot, t.hero, t.ver));
        nhat.push({ uid: den, slot: t.slot, ten: t.hero.name, ds: JSON.parse(doJson || "[]"), tien: Number(tien) || 0 });
        if (den === nd.id && t.slot === slot) moi = t.hero;
      }
      await chayNT(raw, lenh);
      for (const x of nhat) {
        await ghiGiaoDich(env, {
          uid: x.uid, slot: x.slot, ten: x.ten, loai: "giao-dich", tien: x.tien,
          chiTiet: "nhận " + (moNgan(x.ds) || "0 món") + (x.tien > 0 ? ` + ${x.tien} vàng` : ""),
        });
      }
      if (moi) Object.assign(hero, moi); else { const lai = await raw.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first(); return json({ gd: null, msg: "Giao dịch xong", ok: true, nv: JSON.parse(lai.data) }); }
      return json({ gd: null, msg: "Giao dịch xong", ok: true, nv: hero });
    }
    return loi(400, "viec chưa hỗ trợ: " + viec);
}
