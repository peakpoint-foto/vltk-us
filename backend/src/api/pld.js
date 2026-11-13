// /api/pld (G5): Phong Lăng Độ — Thuyền phu + chuyến thuyền qua bờ Bắc.
// Luật PC: script/missions/fengling_ferry/*.lua
//   fld_head.lua: báo danh 2 phút (ENDSIGN_TIME), tổng 25 phút (FLD_TIMER_2), tới bờ Bắc; đầu lĩnh ở phút
//     3/9/16 (UPBOSS_TIME 9/27/48 nhịp 20 giây); 30 thủy tặc mỗi đợt (TNPC_THIEF_COUNT); map thuyền 337/338/339.
//   mission.lua: thả 30 thủy tặc lúc rời bến. shuizeideath.lua: 1% rơi ms:2015. bossdeath.lua: đầu lĩnh rơi
//     2× ms:1094 + 0,5% ms:2115 (phần thưởng xử lý trong /api/nhip khi hạ boss ở bãi thuyền).
// Client đã có pldTick: nhận `lich` rồi tự sinh thủy tặc/đầu lĩnh, gọi `cap` khi tới giờ.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import PLD from "../phong-lang-do.json";

const luu = (env, nd, slot, hero) => env.DB.prepare(
  "UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?"
).bind(JSON.stringify(hero), nd.id, slot).run();

const vtMay = (hero) => {
  const vt = hero && hero.srv && hero.srv.vt;
  if (!vt || !(Number(vt.t) > 0)) return null;
  return { z: Number(vt.z) | 0, x: Number(vt.x), y: Number(vt.y) };
};
const gan = (vt, p) => !!vt && Array.isArray(p) && Math.hypot(vt.x - p[0], vt.y - p[1]) <= GH.pld.gan;
const laThuyen = (z) => [337, 338, 339].includes(Number(z) | 0);

// Lịch chuyến thuyền cho client (datLich: gio = mốc server, chuyen = lúc bắt đầu tính phút)
const lichCua = (hero) => {
  const P = hero && hero.pld;
  if (!P || !(Number(P.bd) > 0)) return null;
  const g = GH.pld;
  return {
    gio: Date.now(), chuyen: Number(P.bd), ben: Number(P.ben) | 0,
    baoDanh: g.baoDanh, capBo: g.capBo,
    dotThuyTac: g.dotThuyTac.slice(), dauLinh: g.dauLinh.slice(),
    thuyTac: g.thuyTac, songToiDa: g.songToiDa,
  };
};

export async function pld(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o) | 0;
  if (slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const vt = vtMay(hero);
  const nam = Number(PLD.nam) | 0, bac = Number(PLD.bac) | 0;
  const g = GH.pld;
  const P = hero.pld && typeof hero.pld === "object" ? hero.pld : null;

  const viec = body.viec || "mo";

  // ---- đang trên thuyền: hỏi lịch / cập bờ / bỏ chuyến
  if (viec === "lich") {
    if (!P) return loi(409, "Không ở trên thuyền", "khong-o-thuyen");
    return json({ lich: lichCua(hero), talk: [] });
  }
  if (viec === "cap") {
    if (!P) return loi(409, "Không ở trên thuyền", "khong-o-thuyen");
    const phut = (Date.now() - Number(P.bd)) / 60000;
    if (phut < g.capBo) {
      const con = Math.max(0, Math.ceil(g.capBo - phut));
      return json({ lich: lichCua(hero), talk: [`Thuyền còn ${con} phút nữa mới tới bờ Bắc.`] });
    }
    const ben = Math.max(0, Math.min(2, Number(P.ben) | 0));
    delete hero.pld;
    await luu(env, nd, slot, hero);
    const den = (PLD.doBo || [])[ben] || [0, 0];
    return json({
      talk: ["Đã tới bờ Bắc Phong Lăng Độ."], tin: ["Phong Lăng Độ: cập bờ Bắc"],
      di: { z: bac, at: [den[0], den[1]] }, nv: hero,
    });
  }
  if (viec === "chet" || viec === "huy") {
    if (!P) return loi(409, "Không ở trên thuyền", "khong-o-thuyen");
    const ben = Math.max(0, Math.min(2, Number(P.ben) | 0));
    delete hero.pld;
    await luu(env, nd, slot, hero);
    const den = (PLD.ben.nam || [])[ben] || [0, 0];
    return json({
      talk: [viec === "chet" ? "Rơi xuống nước — Thuyền phu vớt ngươi về bờ Nam." : "Đã bỏ chuyến thuyền, quay về bờ Nam."],
      di: { z: nam, at: [den[0], den[1]] }, nv: hero,
    });
  }

  if (viec === "mo") {
    if (!vt) return loi(409, "Chưa xác định được vị trí — đi lại vài giây rồi thử lại", "chua-co-vi-tri");
    if (P) {
      const phut = Math.floor((Date.now() - Number(P.bd)) / 60000);
      return json({
        talk: [`Đang trên thuyền (phút ${phut}/${g.capBo}). Đầu lĩnh ở phút ${g.dauLinh.join(", ")}.`],
        say: { text: "Thuyền đang ra khơi. Ngươi muốn làm gì?", opts: [["Bỏ chuyến, về bờ Nam", "huy"], ["Thôi", null]] },
        lich: lichCua(hero), nv: hero,
      });
    }
    if (vt.z === bac) {
      const ds = (PLD.doBo || []).map((p, i) => ({ i, gan: gan(vt, (PLD.ben.bac || [])[i]) }));
      const tai = ds.find((x) => x.gan);
      if (!tai) return loi(409, "Phải đứng gần bến Thuyền phu bờ Bắc", "xa-ben");
      return json({
        say: {
          text: `Về bờ Nam mất ${g.gia.toLocaleString("vi-VN")} lượng.`,
          opts: (PLD.veNam || []).map((_, i) => [`Về bến ${i + 1}`, "ve", i]).concat([["Thôi", null]]),
        },
        talk: ["Thuyền phu bờ Bắc đưa ngươi về bờ Nam."],
        phi: g.gia, nv: hero,
      });
    }
    if (vt.z !== nam) return loi(409, "Thuyền phu chỉ ở bờ Nam/bờ Bắc Phong Lăng Độ", "sai-bai");
    const ds = (PLD.veNam || []).map((p, i) => ({ i, gan: gan(vt, (PLD.ben.nam || [])[i]) }));
    const tai = ds.find((x) => x.gan);
    if (!tai) return loi(409, "Phải đứng gần bến Thuyền phu bờ Nam", "xa-ben");
    return json({
      say: {
        text: `Qua bờ Bắc mất ${g.gia.toLocaleString("vi-VN")} lượng. Thuyền rời bến sau ${g.baoDanh} phút, tới nơi sau ${g.capBo} phút.`,
        opts: (PLD.doBo || []).map((_, i) => [`Bến ${i + 1}`, "di", i]).concat([["Thôi", null]]),
      },
      talk: [`Trên thuyền có ${g.thuyTac} thủy tặc mỗi đợt; đầu lĩnh xuất hiện ở phút ${g.dauLinh.join(", ")}; hạ đầu lĩnh rơi 2 Lệnh Bài.`],
      phi: g.gia, nv: hero,
    });
  }

  if (viec === "di" || viec === "ve") {
    if (!vt) return loi(409, "Chưa xác định được vị trí — đi lại vài giây rồi thử lại", "chua-co-vi-tri");
    if (P) return loi(409, "Đang trên thuyền, không lên thuyền khác được", "dang-di-thuyen");
    const i = Math.max(0, Math.min(2, Number(body.ben) | 0));
    const tuNam = viec === "di";
    const canh = tuNam ? (PLD.ben.nam || [])[i] : (PLD.ben.bac || [])[i];
    if (!gan(vt, canh)) return loi(409, "Phải đứng gần bến của Thuyền phu", "xa-ben");
    if ((Number(hero.gold) || 0) < g.gia) return loi(409, `Cần ${g.gia.toLocaleString("vi-VN")} lượng để qua sông`, "thieu-tien");
    hero.gold = (Number(hero.gold) || 0) - g.gia;

    if (!tuNam) {
      // bờ Bắc về bờ Nam: thuyền phu chở ngay (không có trận trên đường về)
      await luu(env, nd, slot, hero);
      const den = (PLD.veNam || [])[i] || [0, 0];
      return json({
        talk: [`Thuyền về bờ Nam, bến ${i + 1}.`], tin: [`Phong Lăng Độ: -${g.gia.toLocaleString("vi-VN")} lượng`],
        di: { z: nam, at: [den[0], den[1]] }, nv: hero,
      });
    }

    // lên thuyền: bắt đầu chuyến (2 phút báo danh rồi rời bến, 25 phút tới bờ Bắc)
    hero.pld = { bd: Date.now(), ben: i, dl: 0 };
    await luu(env, nd, slot, hero);
    const thuyen = (PLD.thuyen || [[0, 0]])[0];
    return json({
      talk: [`Lên thuyền bến ${i + 1}. Thuyền rời bến sau ${g.baoDanh} phút, ${g.capBo} phút nữa tới bờ Bắc.`],
      tin: [`Phong Lăng Độ: -${g.gia.toLocaleString("vi-VN")} lượng, lên thuyền`],
      lich: lichCua(hero),
      di: { z: 337 + i, at: [thuyen[0], thuyen[1]] },
      nv: hero,
    });
  }

  return loi(400, "việc chưa hỗ trợ: " + viec);
}
