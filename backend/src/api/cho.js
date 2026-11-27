// Endpoint /api/cho  (tách từ index.js)
// KIỂM PHÁT HÀNH 11/11/2026: mọi thao tác đổi tiền/đồ là MỘT lô D1 nguyên tử (nguyentu.js):
//   [xoá/chèn tin có điều kiện] + [ghi nhân vật có điều kiện ver] + [cộng vàng người bán bằng json_set] — câu nào không ăn thì cả lô hoàn tác
//   và dispatcher chạy lại handler với dữ liệu mới (tin đã bán → "Tin đã bán…").
import { json, loi, mo } from "../util.js";
import { GH } from "../gioihan.js";
import { lenhGhi, chanNT, chayNT, ghiChan } from "../nguyentu.js";
import { ghiGiaoDich } from "../lichsu.js";
import { nhanMon } from "../tui.js";
import { marketSchema } from "../cho-schema.js";
import { duocChuyenNhuong, LOI_KHONG_CHUYEN_NHUONG } from "../chuyen-nhuong.js";
import { dat } from "../luoi.js";
import { itemData } from "../item-data.js";

export const CHO_MOI_NGUOI_BAN = 10;
// Số tin đang treo tối đa của MỘT người bán. Bằng số hàng `toi` trả về (LIMIT bên dưới): người bán luôn thấy và thu hồi được mọi tin của mình
// (27/11/2026: trước đây đăng được 60 tin nhưng `toi` chỉ trả 50, tin 51+ mất khỏi giao diện).
export const CHO_TOI_DA_MOI_NGUOI_BAN = 50;
// Sạp của người bán là lưới 6 × 10 như túi (client chotroi.js _nhanMinh xếp tin theo thứ tự giá tăng, id tăng, mỗi món vào ô trống đầu tiên).
// Máy chủ chạy đúng phép xếp đó khi đăng: tin mới không có chỗ thì từ chối, để mọi tin đang treo luôn hiện được và thu hồi được.
// `hang` = [{ k, gia, id }] (id tin mới = Infinity). Trả true nếu MỌI tin đều có ô.
export function sapDuCho(hang) {
  const xep = [];
  for (const h of [...hang].sort((a, b) => a.gia - b.gia || a.id - b.id)) if (!dat(xep, { k: h.k })) return false;
  return true;
}
// Metadata của món trong tin (dòng thuộc tính `d`, cấp `m`, ...) cho tooltip/tìm kiếm phía client: cùng phần dữ liệu mà giao dịch tay chuyển đi
// (item-data.js itemData(.., true)), không có u/n/x/y và trường chỉ-trên-đất. JSON hỏng/thiếu thì không trả.
function metaMon(chuoi) {
  if (!chuoi) return undefined;
  try { const o = JSON.parse(chuoi); return o && typeof o === "object" && !Array.isArray(o) ? itemData(o, true) : undefined; } catch { return undefined; }
}
export async function choTroi(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Chợ trời (net.js cho(o, b): viec = toi | ds | dinhGia | thuHoi | mua | mo | xem).
    const body = await request.json().catch(() => ({}));
    const slot = Number(body.o) | 0;
    const viec = String(body.viec || "ds");
    const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?")
      .bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    const raw = env.DB.raw, ver = env.DB._ver.get((nd.id | 0) + ":" + (slot | 0));
    await marketSchema(raw);
    const hero = JSON.parse(row.data);
    const bag = Array.isArray(hero.bag) ? hero.bag : [];
    // `cho.ten` là tên đăng nhập của người bán (nd.ten): KHÔNG trả ra ngoài. Danh sách công khai hiện tên
    // nhân vật ở ô đầu của người bán (cùng ô nhận tiền khi bán), không có thì "Ẩn danh".
    const TEN_HIEN = "COALESCE(NULLIF((SELECT json_extract(c.data, '$.name') FROM characters c WHERE c.user_id = cho.user_id ORDER BY c.slot LIMIT 1), ''), 'Ẩn danh')";
    const dsBan = async (loc) => {
      // Public list: at most CHO_MOI_NGUOI_BAN rows per seller inside the 50-row window, so one account
      // listing 50+ items at price 1 cannot push every other seller out of the list. The seller's own
      // view ("toi") is unrestricted.
      const st = loc
        ? await env.DB.prepare(`SELECT id, ${TEN_HIEN} AS ten, u, n, k, gia, luc, item FROM cho WHERE user_id = ? ORDER BY gia ASC, id ASC LIMIT ${CHO_TOI_DA_MOI_NGUOI_BAN}`).bind(nd.id).all()
        : await env.DB.prepare(
          `SELECT id, ten, u, n, k, gia, luc, item FROM (SELECT id, ${TEN_HIEN} AS ten, u, n, k, gia, luc, item, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY gia ASC, id ASC) AS hang FROM cho) ` +
          "WHERE hang <= ? ORDER BY gia ASC, id ASC LIMIT 50").bind(CHO_MOI_NGUOI_BAN).all();
      // `item` (JSON thô trong D1) không ra ngoài; thay bằng `mon` = metadata đã lọc.
      return (st.results || []).map(({ item, ...r }) => { const mon = metaMon(item); return mon ? { ...r, mon } : r; });
    };

    if (viec === "ds" || viec === "mo" || viec === "xem") return json({ ds: await dsBan(false), nv: hero });
    if (viec === "toi") return json({ ds: await dsBan(true), nv: hero });

    if (viec === "dinhGia") {
      const u = Number(body.u) | 0;
      const n = Math.max(1, Math.min(99, Number(body.n) || 1));
      if (!Number.isSafeInteger(n)) return loi(400, "Số lượng phải là số nguyên");
      // F6: giá lẻ được làm tròn xuống. Audit 22/11/2026 (F13): giá thiếu, "abc", 0 hoặc âm
      // từng bị Math.max(1, …) biến thành tin bán 1 vàng — nay từ chối.
      const giaVao = Math.floor(Number(body.gia ?? body.g));
      if (!Number.isSafeInteger(giaVao) || giaVao < 1) return loi(400, "Giá phải là số nguyên dương");
      const gia = Math.min(1000000000, giaVao);
      if (!u || !gia) return loi(400, "Thiếu vật phẩm hoặc giá");
      const it = bag.find((b) => b && Number(b.u) === u && (Number(b.n) || 0) >= n);
      if (!it) return loi(409, "Không đủ vật phẩm trong túi");
      const dang = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM cho WHERE user_id = ?").bind(nd.id).first())?.n) || 0;
      if (dang >= CHO_TOI_DA_MOI_NGUOI_BAN) return loi(409, `Mỗi người bán chỉ được treo tối đa ${CHO_TOI_DA_MOI_NGUOI_BAN} tin — thu hồi bớt rồi đăng tiếp`);
      // R3: món có hạn / khoá bảo hiểm không được đăng bán (giao dịch tay đã chặn từ trước).
      if (!duocChuyenNhuong(it)) return loi(409, LOI_KHONG_CHUYEN_NHUONG);
      // Sạp 6 × 10: tin mới phải có ô trong lưới sạp (kiểm này không nằm trong lô D1: hai lần đăng song song có thể cùng qua; khi đó client vẫn
      // báo "tin không hiện hết", và thu hồi bớt tin to là đủ).
      const dangTreo = (await env.DB.prepare("SELECT id, k, gia FROM cho WHERE user_id = ?").bind(nd.id).all()).results || [];
      if (!sapDuCho([...dangTreo.map((t) => ({ k: t.k, gia: Number(t.gia), id: Number(t.id) })), { k: it.k || "srv:" + u, gia, id: Infinity }]))
        return loi(409, "Sạp không còn đủ ô (lưới 6×10) cho món này — thu hồi bớt tin rồi đăng tiếp");
      const transfer = { ...it, n };
      it.n = (Number(it.n) || 0) - n;
      if (it.n <= 0) bag.splice(bag.indexOf(it), 1);
      hero.bag = bag;
      await chayNT(raw, [
        ...ghiChan(raw, nd.id, slot, hero, ver),
        // Trần số tin nằm TRONG lô: hai lần đăng song song ở tin thứ 50 không cùng thắng (câu chèn không ăn -> chanNT hoàn tác cả lô, chạy lại -> 409 ở kiểm trên).
        raw.prepare("INSERT INTO cho (user_id, ten, u, n, k, gia, item) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM cho WHERE user_id = ?) < ?")
          .bind(nd.id, nd.ten, u, n, it.k || "srv:" + u, gia, JSON.stringify(transfer), nd.id, CHO_TOI_DA_MOI_NGUOI_BAN),
        chanNT(raw),
      ]);
      env.DB._ver.set((nd.id | 0) + ":" + (slot | 0), ver + 1);
      await ghiGiaoDich(env, { uid: nd.id, slot, ten: hero.name, loai: "cho-dang", chiTiet: `${it.k || "srv:" + u} ×${n} (tin mới)`, tien: gia });
      return json({ ok: true, msg: "Đã đăng bán", ds: await dsBan(true), nv: hero });
    }

    if (viec === "thuHoi") {
      const id = Number(body.id) | 0;
      const tin = await env.DB.prepare("SELECT u, n, k, item FROM cho WHERE id = ? AND user_id = ?").bind(id, nd.id).first();
      if (!tin) return loi(409, "Không thấy tin của bạn");
      if (!nhanMon(hero, tin.item ? { ...JSON.parse(tin.item), n: tin.n, k: tin.k } : { u: tin.u, n: tin.n, k: tin.k })) return loi(409, "Hành trang không đủ chỗ — tin bán vẫn được giữ");
      await chayNT(raw, [
        raw.prepare("DELETE FROM cho WHERE id = ? AND user_id = ?").bind(id, nd.id), raw.prepare("INSERT INTO chan_nt (x) SELECT NULL WHERE changes() = 0"),
        ...ghiChan(raw, nd.id, slot, hero, ver),
      ]);
      env.DB._ver.set((nd.id | 0) + ":" + (slot | 0), ver + 1);
      return json({ ok: true, msg: "Đã thu hồi", ds: await dsBan(true), nv: hero });
    }

    if (viec === "mua") {
      const id = Number(body.id) | 0;
      const tin = await env.DB.prepare("SELECT id, user_id, ten, u, n, k, gia, item FROM cho WHERE id = ?").bind(id).first();
      if (!tin) return loi(409, "Tin đã bán hoặc không tồn tại");
      if (tin.user_id === nd.id) return loi(409, "Không mua tin của chính mình");
      // R3: tin đăng trước bản vá có thể chứa món cấm — không cho mua (người bán vẫn thu hồi được).
      if (tin.item) {
        let monTin = null;
        try { monTin = JSON.parse(tin.item); } catch { monTin = null; }
        if (!duocChuyenNhuong(monTin)) return loi(409, "Tin bán chứa vật phẩm không thể chuyển nhượng");
      }
      if (!await raw.prepare("SELECT slot FROM characters WHERE user_id = ? ORDER BY slot LIMIT 1").bind(tin.user_id).first()) return loi(409, "Người bán chưa có nhân vật nhận tiền");
      // G3: thuế sạp — người MUA trả giá niêm yết + thuế, người bán nhận đủ giá niêm yết
      const thue = Math.floor((Number(tin.gia) || 0) * (Number(GH.choTroi.thue) || 0) / 100);
      const phaiTra = (Number(tin.gia) || 0) + thue;
      if ((Number(hero.gold) || 0) < phaiTra) return loi(409, "Không đủ vàng");
      hero.gold = (Number(hero.gold) || 0) - phaiTra;
      if (!nhanMon(hero, tin.item ? { ...JSON.parse(tin.item), n: tin.n, k: tin.k } : { u: tin.u, n: tin.n, k: tin.k })) return loi(409, "Hành trang không đủ chỗ");
      await chayNT(raw, [
        // tin phải còn đúng giá này (chưa bị thu hồi/mua/đổi) thì mới ăn
        raw.prepare("DELETE FROM cho WHERE id = ? AND user_id = ? AND gia = ? AND u = ? AND n = ?").bind(id, tin.user_id, tin.gia, tin.u, tin.n), chanNT(raw),
        ...ghiChan(raw, nd.id, slot, hero, ver),
        // cộng vàng cho người bán (nhân vật ô thấp nhất của họ) ngay trong SQL — không đọc-rồi-ghi
        raw.prepare("UPDATE characters SET data = json_set(data, '$.gold', COALESCE(json_extract(data, '$.gold'), 0) + CAST(? AS INTEGER)), ver = ver + 1, sua_luc = datetime('now') " +
          "WHERE user_id = ? AND slot = (SELECT MIN(slot) FROM characters WHERE user_id = ?)").bind(tin.gia, tin.user_id, tin.user_id),
        chanNT(raw),
      ]);
      env.DB._ver.set((nd.id | 0) + ":" + (slot | 0), ver + 1);
      // F7: ghi sổ cả người mua và người bán (lỗi ghi sổ không làm hỏng giao dịch)
      await ghiGiaoDich(env, { uid: nd.id, slot, ten: hero.name, loai: "cho-mua", chiTiet: `${tin.k} ×${tin.n} (tin #${id})`, tien: tin.gia });
      await ghiGiaoDich(env, { uid: tin.user_id, slot: -1, ten: tin.ten, loai: "cho-ban", chiTiet: `${tin.k} ×${tin.n} (tin #${id})`, tien: tin.gia });
      return json({ ok: true, msg: "Đã mua tin #" + id, ds: await dsBan(false), nv: hero });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
