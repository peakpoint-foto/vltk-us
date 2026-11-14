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
import {activityOwner,activityWrite} from '../activity-schema.js';
import {chayNT} from '../nguyentu.js';
import {serverTransfer} from '../server-transfer.js';
import {savedMovementPosition} from '../movement-anchor.js';

const luu=(env,nd,slot,hero,row)=>chayNT(env.DB.raw,activityWrite(env.DB.raw,nd.id,slot,hero,row));

const vtMay = (hero) => {
  const vt=savedMovementPosition(hero);
  return vt?{z:vt.z,x:vt.x,y:vt.y}:null;
};
const gan = (vt, p) => !!vt && Array.isArray(p) && Math.hypot(vt.x - p[0], 2*(vt.y - p[1])) <= GH.pld.gan;
const laThuyen = z=>Number.isInteger(z)&&z>=337&&z<=339;
const validTrip=p=>p&&Number.isSafeInteger(p.bd)&&p.bd>0&&Number.isInteger(p.ben)&&p.ben>=0&&p.ben<3;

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
  const slot = Number(body.o??0);
  if (!Number.isInteger(slot)||slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const row = await env.DB.raw.prepare("SELECT id,data,ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if(!activityOwner(c,row,slot))return loi(409,'Nhân vật đã thay đổi — hãy vào lại nhân vật');
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const vt = vtMay(hero);
  const nam = Number(PLD.nam) | 0, bac = Number(PLD.bac) | 0;
  const g = GH.pld;
  const P = hero.pld && typeof hero.pld === "object" ? hero.pld : null;

  const viec = body.viec || "mo";
  const intentKey='pld-trip:'+slot+':'+row.id;
  const observed=JSON.stringify([P?.id??null,P?.bd??null,P?.ben??null,vt?.z??null]);
  if(c.requestMemo?.has(intentKey)&&c.requestMemo.get(intentKey)!==observed)return loi(409,'Chuyến hoặc bãi đã thay đổi — hãy mở lại Thuyền phu','chuyen-da-thay-doi');
  c.requestMemo?.set(intentKey,observed);
  const hp=hero.srv?.mau?.hp,dead=!!hero.srv?.chet||(hp!=null&&Number.isFinite(Number(hp))&&Number(hp)<=0);
  const trip=validTrip(P),onBoat=trip&&vt?.z===337+P.ben;
  // Recover a paid legacy boarding whose old handler stored only the trip.
  // Never reset its start time, debit again, or pull another map into a boat.
  if(!dead&&trip&&['lich','mo'].includes(viec)&&vt?.z===nam&&gan(vt,PLD.ben.nam[P.ben])){
    const di=serverTransfer(hero,337+P.ben,...PLD.thuyen[0]);
    await luu(env,nd,slot,hero,row);
    return json({lich:lichCua(hero),nv:hero,di,talk:['Đã khôi phục vị trí chuyến thuyền hiện tại.']});
  }

  // ---- đang trên thuyền: hỏi lịch / cập bờ / bỏ chuyến
  if (viec === "lich") {
    if (!onBoat) return loi(409, "Không ở đúng chuyến thuyền", "khong-o-thuyen");
    return json({ lich: lichCua(hero), talk: [] });
  }
  if (viec === "cap") {
    if (!onBoat) return loi(409, "Không ở đúng chuyến thuyền", "khong-o-thuyen");
    const phut = (Date.now() - Number(P.bd)) / 60000;
    if (phut < g.capBo) {
      const con = Math.max(0, Math.ceil(g.capBo - phut));
      return json({ lich: lichCua(hero), talk: [`Thuyền còn ${con} phút nữa mới tới bờ Bắc.`] });
    }
    const ben = P.ben;
    delete hero.pld;
    const den = (PLD.doBo || [])[ben] || [0, 0];
    const di=serverTransfer(hero,bac,...den);
    await luu(env, nd, slot, hero,row);
    return json({
      talk: ["Đã tới bờ Bắc Phong Lăng Độ."], tin: ["Phong Lăng Độ: cập bờ Bắc"],
      di, nv: hero,
    });
  }
  if (viec === "chet" || viec === "huy") {
    if (!P&&!laThuyen(vt?.z)) return loi(409, "Không ở trên thuyền", "khong-o-thuyen");
    delete hero.pld;
    if(!laThuyen(vt?.z)){
      await luu(env,nd,slot,hero,row);
      return json({nv:hero,talk:['Đã bỏ trạng thái chuyến cũ; vị trí hiện tại được giữ nguyên.']});
    }
    const ben=vt.z-337;
    const den = (PLD.ben.nam || [])[ben] || [0, 0];
    const di=serverTransfer(hero,nam,...den);
    await luu(env, nd, slot, hero,row);
    return json({
      talk: [viec === "chet" ? "Rơi xuống nước — Thuyền phu vớt ngươi về bờ Nam." : "Đã bỏ chuyến thuyền, quay về bờ Nam."],
      di, nv: hero,
    });
  }

  if (viec === "mo") {
    if (!vt) return loi(409, "Chưa xác định được vị trí — đi lại vài giây rồi thử lại", "chua-co-vi-tri");
    if (P) {
      if(!onBoat)return loi(409,'Chuyến cũ không khớp vị trí — hãy hủy chuyến cũ','khong-o-thuyen');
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
    if(dead)return loi(409,'Nhân vật đang trọng thương, không thể lên thuyền','dang-trong-thuong');
    if (!vt) return loi(409, "Chưa xác định được vị trí — đi lại vài giây rồi thử lại", "chua-co-vi-tri");
    if (P) return loi(409, "Đang trên thuyền, không lên thuyền khác được", "dang-di-thuyen");
    const i = Number(body.ben??0);
    if(!Number.isInteger(i)||i<0||i>=3)return loi(400,'Bến thuyền không hợp lệ');
    const tuNam = viec === "di";
    if(vt.z!==(tuNam?nam:bac))return loi(409,'Không đứng đúng bờ xuất phát','sai-bai');
    const canh = tuNam ? (PLD.ben.nam || [])[i] : (PLD.ben.bac || [])[i];
    if (!gan(vt, canh)) return loi(409, "Phải đứng gần bến của Thuyền phu", "xa-ben");
    if ((Number(hero.gold) || 0) < g.gia) return loi(409, `Cần ${g.gia.toLocaleString("vi-VN")} lượng để qua sông`, "thieu-tien");
    hero.gold = (Number(hero.gold) || 0) - g.gia;

    if (!tuNam) {
      // bờ Bắc về bờ Nam: thuyền phu chở ngay (không có trận trên đường về)
      const den = (PLD.veNam || [])[i] || [0, 0];
      const di=serverTransfer(hero,nam,...den);
      await luu(env, nd, slot, hero,row);
      return json({
        talk: [`Thuyền về bờ Nam, bến ${i + 1}.`], tin: [`Phong Lăng Độ: -${g.gia.toLocaleString("vi-VN")} lượng`],
        di, nv: hero,
      });
    }

    // lên thuyền: bắt đầu chuyến (2 phút báo danh rồi rời bến, 25 phút tới bờ Bắc)
    hero.pld = { id:crypto.randomUUID(),bd: Date.now(), ben: i, dl: 0 };
    const thuyen = (PLD.thuyen || [[0, 0]])[0];
    const di=serverTransfer(hero,337+i,...thuyen);
    await luu(env, nd, slot, hero,row);
    return json({
      talk: [`Lên thuyền bến ${i + 1}. Thuyền rời bến sau ${g.baoDanh} phút, ${g.capBo} phút nữa tới bờ Bắc.`],
      tin: [`Phong Lăng Độ: -${g.gia.toLocaleString("vi-VN")} lượng, lên thuyền`],
      lich: lichCua(hero),
      di,
      nv: hero,
    });
  }

  return loi(400, "việc chưa hỗ trợ: " + viec);
}
