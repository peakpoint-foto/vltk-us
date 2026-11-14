// Endpoint /api/tay-tuy  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import {serverTransfer} from '../server-transfer.js';
import { chayNT, chanNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";

export async function tayTuy(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Đảo Tẩy Tủy — Thích Minh / Xa phu (net.js tayTuy(o,b): {viec}).
    // Dữ liệu đảo: assets/data/tay-tuy.json (bai 242, vao [7272,4224], ve {z:53, at:[6464,4686]}).
    // viec: mo | xaPhu (vào đảo) | huongDan | roi | roi2 (rời đảo) | tay {loai:"sk"|"attr"}.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw = env.DB.raw;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại Tẩy Tủy");
    const hero = JSON.parse(row.data);
    const DAO_Z = 242, VAO_AT = [7272, 4224], VE = { z: 53, at: [6464, 4686] };
    const lvl = Math.max(1, Number(hero.lvl) || 1);
    const trenDao = () => Number((hero.viTri || {}).z) === DAO_Z;
    const luu = (extra = []) => chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), ...extra]);
    const di = (z, at) => {
      return serverTransfer(hero,z,at[0],at[1]);
    };
    const HUONG_DAN = [
      "Sau khi Tẩy Tủy, ngươi có thể đi ra ngoài để đánh với mộc nhân, sau đó rời khỏi đảo mới được xem là đã hoàn thành.",
      "Chỉ cần ngươi không rời khỏi đảo, ta sẽ giúp ngươi tẩy tủy vừa ý!",
      "Ngoài kia có Cọc gỗ (3000 Sinh lực); Bao cát (10000 Sinh lực); Mộc nhân (30000 Sinh lực) để cho ngươi thử nghiệm hiệu quả tẩy tủy!",
      "Cuối cùng, khi nào ngươi cảm thấy điểm kỹ năng đã đủ hãy đến tìm ta, ta sẽ đưa ngươi trở về chỗ cũ.",
    ];
    const menu = () => ({
      say: {
        text: "Thích Minh: Ngươi muốn tẩy tủy điểm nào? Điểm đã dùng sẽ trả lại nguyên vẹn để ngươi chia lại.",
        opts: [["Tẩy tủy điểm kỹ năng", "taySk"], ["Tẩy tủy điểm tiềm năng", "tayAttr"],
               ["Về việc Tẩy Tủy ", "huongDan"], ["Rời khỏi đảo Tẩy Tủy ", "roi"], ["Đóng", null]],
      },
      nv: hero,
    });

    if (viec === "mo" || viec === "xem") {
      if (!trenDao()) {
        return json({ say: { text: "Thích Minh: Ngươi không có cơ hội tẩy tủy ở đây.",
                             opts: [["Về việc Tẩy Tủy ", "huongDan"], ["Rời khỏi đảo Tẩy Tủy ", "roi"], ["Đóng", null]] },
                      nv: hero });
      }
      return json(menu());
    }

    if (viec === "huongDan") return json({ talk: HUONG_DAN, nv: hero });

    if (viec === "xaPhu" || viec === "vao") {
      if (lvl < 50) return json({ talk: ["Tráng sĩ chưa đạt cấp 50, chưa thể vào đảo Tẩy Tủy"], nv: hero });
      const d = di(DAO_Z, VAO_AT);
      await luu();
      return json({ di: d, talk: ["Xa phu: Lên thuyền đi đảo Tẩy Tủy!"], nv: hero });
    }

    if (viec === "roi") {
      if (!trenDao()) return json({ say: { text: "Ngươi đang không ở đảo Tẩy Tủy.", opts: [["Đóng", null]] }, nv: hero });
      return json({ say: { text: "ngươi cho rằng đã Tẩy Tủy xong rồi ư? Có muốn rời khỏi không? ",
                           opts: [["Muốn rời khỏi ", "roi2"], ["Để ta suy nghĩ kỹ lại xem", null]] },
                    nv: hero });
    }

    if (viec === "roi2") {
      const d = di(VE.z, VE.at);
      await luu();
      return json({ di: d, talk: ["Thích Minh: Đi đường cẩn thận."], nv: hero });
    }

    if (viec === "tay" || viec === "taySk" || viec === "tayAttr") {
      if (!trenDao()) return loi(409, "Phải ở đảo Tẩy Tủy mới tẩy được");
      const loai = viec === "tayAttr" ? "attr" : viec === "taySk" ? "sk" : String(body.loai || "sk");
      let tay = null;
      if (loai === "attr") {
        const at = hero.attr && typeof hero.attr === "object" ? hero.attr : {};
        const tong = ["str", "dex", "vit", "eng"].reduce((s, k) => s + (Number(at[k]) || 0), 0);
        hero.attr = { str: 0, dex: 0, vit: 0, eng: 0 };
        hero.pts = (Number(hero.pts) || 0) + tong;
        hero.skPts = Number(hero.skPts) || 0;
        tay = { attr: hero.attr, soDiem: tong };
      } else {
        const sk = hero.skills && typeof hero.skills === "object" ? hero.skills : {};
        const tong = Object.values(sk).reduce((s, v) => s + (Number(v) || 0), 0);
        hero.skills = {};
        hero.skPts = (Number(hero.skPts) || 0) + tong;
        hero.pts = Number(hero.pts) || 0;
        tay = { skills: hero.skills, soDiem: tong };
      }
      await raw.prepare("CREATE TABLE IF NOT EXISTS tay_tuy(user_id INTEGER NOT NULL,slot INTEGER NOT NULL,so_lan INTEGER NOT NULL DEFAULT 0,luc TEXT,PRIMARY KEY(user_id,slot))").run();
      const counter = raw.prepare(
        "INSERT INTO tay_tuy (user_id, slot, so_lan, luc) VALUES (?,?,1,datetime('now')) " +
        "ON CONFLICT(user_id, slot) DO UPDATE SET so_lan = so_lan + 1, luc = datetime('now')")
        .bind(nd.id, slot);
      await luu([counter, chanNT(raw)]);
      const la = await env.DB.prepare("SELECT so_lan FROM tay_tuy WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      return json({ tay, nv: hero, msg: "Đã tẩy tủy " + (loai === "attr" ? "tiềm năng" : "kỹ năng") +
                    " — trả lại " + tay.soDiem + " điểm (lần thứ " + ((la && la.so_lan) || 1) + ")",
                    say: { text: "Thích Minh: Đã tẩy xong. Ngươi chia lại điểm rồi hãy ra ngoài thử mộc nhân.",
                           opts: [["Tẩy tiếp", "mo"], ["Rời khỏi đảo Tẩy Tủy ", "roi"], ["Đóng", null]] } });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
