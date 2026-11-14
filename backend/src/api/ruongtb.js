// Endpoint /api/ruong-tb  (tách từ index.js)
import { json, loi } from "../util.js";
import EXP_TABLE from "../exp-table.json";
import DROPS from "../drops.json";
import { nhanMon, khoaMon } from "../tui.js";
import RUONG from "../ruong.json";
import {chestSchema} from '../chest-schema.js';
import {chayNT,chanNT} from '../nguyentu.js';
import {activityOwner,activityWrite} from '../activity-schema.js';

export async function ruongTb(c) {
  const { request, env, url, p, goc, phuong, nd } = c;
    // Rương Thần Bí (net.js ruongTb(o,id)) — mở rương đang có trên bãi.
    // Rương do /api/nhip trả trong `rtb` (mã = bãi*100 + số thứ tự), vị trí lấy từ assets/data/ruong-tb.json.
    const body = await request.json().catch(() => ({}));
    const raw=env.DB.raw;
    await chestSchema(raw);
    const slot = Number(body.o) | 0;
    const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
    if (!row) return loi(409, "Chưa có nhân vật ở ô này");
    if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhận thưởng");
    const hero = JSON.parse(row.data);
    const ma = Number(body.id) | 0;
    const bai = Math.floor(ma / 100), idx = ma % 100;
    const ds = RUONG.cho[String(bai)];
    if (!ds || !ds[idx]) return loi(409, "Không thấy rương này trên bãi");
    // Match World.talkTo's 70-unit interaction radius and map.js isometric
    // distance. Use persisted position, never coordinates supplied to this call.
    const position=hero.srv?.vt || hero.viTri || {};
    const x=Number(position.x),y=Number(position.y);
    if(Number(position.z)!==bai || !Number.isFinite(x)||!Number.isFinite(y) || Math.hypot(x-ds[idx][0],(y-ds[idx][1])*2)>70)
      return loi(409,"Hãy đến gần Rương Thần Bí để mở");
    if(hero.srv?.chet || (hero.srv?.mau && Number(hero.srv.mau.hp)<=0)) return loi(409,"Không thể mở rương khi đang trọng thương");
    const lvl = Math.max(1, Number(hero.lvl) || 1);
    if (lvl < RUONG.cap) return loi(409, `Cần đạt cấp ${RUONG.cap} mới mở được Rương Thần Bí`);
    const ngay = new Date().toISOString().slice(0, 10);
    const da = await env.DB.prepare("SELECT id FROM ruong_tb WHERE user_id = ? AND slot = ? AND ngay = ? AND ma = ?")
      .bind(nd.id, slot, ngay, ma).first();
    if (da) return loi(409, "Rương này đã mở hôm nay");
    const need = EXP_TABLE[Math.min(Math.max(lvl - 1, 0), EXP_TABLE.length - 1)] || 1e9;
    const exp = Math.max(1, Math.round(need * 0.01));
    const memo = c.requestMemo || new Map(), key = 'ruong-tb:'+nd.id+':'+slot+':'+row.id+':'+ma+':'+ngay;
    let outcome = memo.get(key);
    if (!outcome) {
      const gold = 5000 + Math.floor(Math.random() * 10001), bang = (DROPS[String(bai)] || {}).e || [];
      const khoa = khoaMon(bang.length && Math.random() < 0.6 ? bang[Math.floor(Math.random() * bang.length)][0] : 206);
      outcome = { gold, khoa }; memo.set(key, outcome);
    }
    const { gold, khoa } = outcome;
    hero.exp = (Number(hero.exp) || 0) + exp;
    hero.gold = (Number(hero.gold) || 0) + gold;
    let lvlHt = lvl;
    const can = (l) => EXP_TABLE[Math.min(Math.max(l - 1, 0), EXP_TABLE.length - 1)] || 1e9;
    while (lvlHt < EXP_TABLE.length && hero.exp >= can(lvlHt)) { hero.exp -= can(lvlHt); lvlHt += 1; }
    hero.lvl = lvlHt;
    if(!nhanMon(hero,{k:khoa,n:1})) return loi(409,"Hành trang không đủ chỗ nhận thưởng rương");
    const iid = khoa; // cột vat của ruong_tb: ghi khoá món
    await chayNT(raw,[
      ...activityWrite(raw,nd.id,slot,hero,row),
      raw.prepare("INSERT OR IGNORE INTO ruong_tb (user_id, slot, ma, bai, exp, gold, vat, ngay, luc) VALUES (?,?,?,?,?,?,?,?,datetime('now'))")
        .bind(nd.id, slot, ma, bai, exp, gold, iid, ngay),chanNT(raw),
    ]);
    const daMo = await env.DB.prepare("SELECT ma FROM ruong_tb WHERE user_id = ? AND slot = ? AND ngay = ?")
      .bind(nd.id, slot, ngay).all();
    const moRoi = new Set((daMo.results || []).map((r) => Number(r.ma)));
    const rtb = ds.map((p, i) => [bai * 100 + i, bai, p[0], p[1]]).filter((c) => !moRoi.has(c[0]));
    return json({ nv: hero, rtb, msg: `Mở Rương Thần Bí: +${exp} điểm kinh nghiệm, +${gold} vàng, +1 vật phẩm (${iid})` });
}
