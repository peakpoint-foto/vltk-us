// Endpoint /api/phong-hoa  (tách từ index.js)
import { json, loi, mo } from "../util.js";
import PH_DATA from "../phong-hoa.json";
import EXP_TABLE from "../exp-table.json";
import { GH } from "../gioihan.js";
import {chayNT,chanNT} from "../nguyentu.js";
import {activityOwner,activityWrite} from "../activity-schema.js";
import {phSchema,phPending} from "../ph-settlement.js";

export async function phongHoa(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Phong Hỏa Liên Thành — chiến dịch thủ thành Biện Kinh (net.js phongHoa(o,b): {viec: "mo" | "vao"}).
    // Dữ liệu: assets/data/phong-hoa.json → backend/src/phong-hoa.json (bãi 580, điểm vào [4632,9792]).
    // Client đọc {l:{mo,cap,phi,kc,het,gio}, daNop, soNguoi, phiTxt} cho hội thoại và {vao:{zone,at}} để vào bãi.
    const body = await request.json().catch(() => ({}));
    const viec = String(body.viec || "mo");
    const slot = Number(body.o) | 0;
    const raw = env.DB.raw;
    await phSchema(raw);
    await raw.prepare("CREATE TABLE IF NOT EXISTS phong_hoa(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,slot INTEGER NOT NULL,ngay TEXT NOT NULL,cap INTEGER,phi INTEGER,ket INTEGER NOT NULL DEFAULT 0,diem INTEGER NOT NULL DEFAULT 0,vao_luc TEXT,ra_luc TEXT,UNIQUE(user_id,slot,ngay))").run();
    await raw.prepare("CREATE UNIQUE INDEX IF NOT EXISTS phong_hoa_owner_day ON phong_hoa(user_id,slot,ngay)").run();
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại Phong Hỏa");
    const hero = JSON.parse(row.data);
    const admission = await raw.prepare("SELECT token, active, ngay FROM ph_admission WHERE user_id = ? AND slot = ? AND character_id = ?").bind(nd.id, slot, row.id).first();
    const lvl = Math.max(1, Number(hero.lvl) || 1);
    const ngay = new Date().toISOString().slice(0, 10);
    const luu = (commands = []) => chayNT(raw, [...activityWrite(raw, nd.id, slot, hero, row), ...commands]);
    const soNguoi = async () => {
      const st = await env.DB.prepare("SELECT COUNT(*) AS n FROM phong_hoa WHERE ngay = ? AND ket = 0").bind(ngay).first();
      return (st && st.n) || 0;
    };
    const daNop = () => admission?.active === 1 && admission.ngay === ngay;
    const phien = () => {
      const now = Date.now();
      return { mo: 1, cap: PH_DATA.cap, phi: PH_DATA.phi, gio: PH_DATA.gio, pha: "",
               kc: now - 5 * 60000, het: now + 45 * 60000 };
    };

    if (viec === "mo" || viec === "xem") {
      return json({ nv: hero, l: phien(), daNop: daNop(), soNguoi: await soNguoi(),
                    phiTxt: PH_DATA.phi === 1000000 ? "100 vạn lượng" : (PH_DATA.phi / 10000) + " vạn lượng" });
    }

    if (viec === "vao") {
      const l = phien();
      if (lvl < l.cap) return loi(409, `Đẳng cấp chưa đủ ${l.cap} cấp đầu, chưa tham gia được chiến dịch thủ thành`);
      if (!admission && hero.ph) return loi(409, "Lượt Phong Hỏa cũ cần đối soát — phí và quyền của bạn được giữ lại");
      const legacy = await raw.prepare("SELECT diem, giet FROM ph_diem WHERE tk = ? AND (diem <> 0 OR giet <> 0)").bind(nd.ten).first();
      if (legacy) return loi(409, "Điểm Phong Hỏa cũ cần đối soát trước khi nộp phí — quyền của bạn được giữ lại");
      const savedRoom = await raw.prepare("SELECT data FROM phong_tt WHERE khoa = 'ph'").first();
      if (savedRoom && JSON.parse(savedRoom.data).moneyV !== 1) return loi(409, "Trận Phong Hỏa cũ cần đối soát trước khi báo danh");
      if (!daNop()) {
        // hook kiểm thử: tài khoản thử + cờ test được miễn phí báo danh (chỉ ?test=1 dùng)
        const mienPhi = body.test === 1 && env.TEST_MODE === "1";
        if (!mienPhi && (Number(hero.gold) || 0) < PH_DATA.phi) return loi(409, `Cần ${PH_DATA.phi} vàng lệ phí báo danh`);
        if (!mienPhi) hero.gold = (Number(hero.gold) || 0) - PH_DATA.phi;
      }
      const daCo = await env.DB.prepare("SELECT id FROM phong_hoa WHERE user_id = ? AND slot = ? AND ngay = ?")
        .bind(nd.id, slot, ngay).first();
      const commands = daCo ? [] : [raw.prepare("INSERT INTO phong_hoa (user_id, slot, ngay, cap, phi, ket, diem, vao_luc) VALUES (?,?,?,?,?,0,0,datetime('now')) ON CONFLICT(user_id,slot,ngay) DO NOTHING")
        .bind(nd.id, slot, ngay, l.cap, PH_DATA.phi), chanNT(raw)];
      const token = daNop() ? admission.token : crypto.randomUUID();
      if (!daNop()) commands.push(raw.prepare("INSERT INTO ph_admission(user_id,slot,character_id,token,ngay,active) VALUES(?,?,?,?,?,1) ON CONFLICT(user_id,slot,character_id) DO UPDATE SET token=excluded.token,ngay=excluded.ngay,active=1 WHERE ph_admission.active=0 OR ph_admission.ngay<>excluded.ngay")
        .bind(nd.id, slot, row.id, token, ngay), chanNT(raw));
      else commands.push(raw.prepare("INSERT INTO chan_nt(x) SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM ph_admission WHERE user_id=? AND slot=? AND character_id=? AND token=? AND active=1)").bind(nd.id,slot,row.id,token));
      hero.ph = { ngay, cap: l.cap, diem: Number((hero.ph || {}).diem) || 0, vao: Date.now(), token };
      hero.viTri = { z: PH_DATA.bai, x: PH_DATA.vao[0], y: PH_DATA.vao[1] };
      await luu(commands);
      return json({ nv: hero, msg: "Đã vào chiến trường thủ thành", vao: { zone: PH_DATA.bai, at: PH_DATA.vao } });
    }

    if (viec === "ket" || viec === "ra" || viec === "huy") {
      const intentKey = 'ph-exit:'+nd.id+':'+slot, intentToken = admission?.token ?? null;
      if (c.characterIntent?.has(intentKey) && c.characterIntent.get(intentKey) !== intentToken) return loi(409, "Lượt Phong Hỏa đã thay đổi — hãy mở lại hoạt động");
      c.characterIntent?.set(intentKey, intentToken);
      // Legacy cumulative totals have no reliable paid/owner proof. Preserve for reconciliation.
      const legacy = await raw.prepare("SELECT diem, giet FROM ph_diem WHERE tk = ? AND (diem <> 0 OR giet <> 0)").bind(nd.ten).first();
      if (legacy) return loi(409, "Điểm Phong Hỏa cũ cần đối soát — điểm và quyền của bạn được giữ lại");
      const score = await phPending(raw, nd.id, slot, row.id);
      if (![score.diem,score.giet,score.exp,score.n,score.through].every(n=>Number.isSafeInteger(n)&&n>=0)) throw Error('ph-receipt-summary-invalid');
      const diem = score.diem, giet = score.giet, expThem = score.exp, commands = [];
      if (score.n > 0) {
        let exp = Math.max(0, Number(hero.exp) || 0), lvl = Math.max(1, Number(hero.lvl) || 1);
        exp += expThem;
        while (lvl < EXP_TABLE.length && exp >= (EXP_TABLE[lvl - 1] || 1e9)) { exp -= EXP_TABLE[lvl - 1]; lvl += 1; }
        hero.exp = exp; hero.lvl = lvl;
        commands.push(raw.prepare("UPDATE ph_rewards SET claimed = 1 WHERE user_id = ? AND slot = ? AND character_id = ? AND claimed = 0 AND seq <= ?")
          .bind(nd.id, slot, row.id, score.through), raw.prepare("INSERT INTO chan_nt(x) SELECT NULL WHERE changes() <> ?").bind(score.n));
      }
      if (admission?.active === 1) commands.push(raw.prepare("UPDATE ph_admission SET active = 0 WHERE user_id = ? AND slot = ? AND character_id = ? AND token = ? AND active = 1")
        .bind(nd.id, slot, row.id, admission.token), chanNT(raw));
      const attendance = await raw.prepare("SELECT id FROM phong_hoa WHERE user_id = ? AND slot = ? AND ngay = ? AND ket = 0").bind(nd.id, slot, ngay).first();
      if (attendance) commands.push(raw.prepare("UPDATE phong_hoa SET ket = 1, diem = ?, ra_luc = datetime('now') WHERE id = ? AND user_id = ? AND slot = ? AND ngay = ? AND ket = 0")
        .bind(diem, attendance.id, nd.id, slot, ngay), chanNT(raw));
      hero.ph = null;
      hero.viTri = { z: 37, x: 5000, y: 5000 };
      await luu(commands);
      return json({ nv: hero, diem, giet, exp: expThem, msg: `Rời chiến trường thủ thành — ${diem} điểm, +${expThem} EXP`, di: { z: 37, at: [5000, 5000] } });
    }

    return loi(400, "viec chưa hỗ trợ: " + viec);
}
