// /api/sat-thu (G4): Nhiếp Thí Trần — nhiệm vụ săn boss sát thủ theo bậc cấp.
// Luật PC: script/task/tollgate/killer/*.lua + settings/task/tollgate/killer/killer.txt,
// dữ liệu boss/bậc/bảng rơi: backend/src/sat-thu.json (sinh từ assets/data/sat-thu.json).
// Client đã có sẵn phần dựng boss (main.js datBossSat, world.spawnMob opt.sat) và báo kill loại 3;
// máy chủ ở đây giữ nhiệm vụ (hero.satThu), xác nhận kill trong /api/nhip và phát thưởng khi nộp.
import { SO_O, json, loi } from "../util.js";
import { GH } from "../gioihan.js";
import { nhanMon, khoaMon } from "../tui.js";
import { chayNT } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { roiTrangBiTuBang } from "../trangbi.js";
import { BAC, ROI, bossCua, bacCua } from "../satthu-luat.js";
import TRANG from "../sat-thu-trang.json";
import { congNangDong } from "./npccongtrang.js";   // cụm 3: Năng Động (+2 / Sát Thủ — chaoco.lua)
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';
import {XungDot} from '../nguyentu.js';

const tenBac = (cap) => `bậc ${cap}`;

export async function satThu(c) {
  try{return await handleSatThu(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message,'npc-operation');throw error;}
}
async function handleSatThu(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o ?? 0);
  if (!Number.isInteger(slot) || slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhiệm vụ");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const luu = () => chayNT(raw, activityWrite(raw, nd.id, slot, hero, row));
  const srv = hero.srv && typeof hero.srv === "object" ? hero.srv : (hero.srv = {});
  const lvl = Math.max(1, Number(hero.lvl) || 1);
  const st = hero.satThu && typeof hero.satThu === "object" ? hero.satThu : null;
  const task = st && Number(st.nv) ? bossCua(st.nv) : null;
  const viec = body.viec || "mo";
  let operation;
  if (viec === "nhan" || viec === "huy") {
    operation=await checkNpcOperation(hero,row,'sat-thu',body,env.SESSION_KEY);
    if(operation.replay){
      const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
      if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
      if(current.ver!==row.ver)throw new XungDot();
      return json(operation.response);
    }
    const key = `sat-thu:${nd.id}:${slot}`, intent = JSON.stringify(st), memo = c.requestMemo;
    if (memo?.has(key) && memo.get(key) !== intent) return loi(409, "Nhiệm vụ đã thay đổi — hãy mở lại nhiệm vụ");
    memo?.set(key, intent);
  }
  const complete=async response=>{
    const committed=commitNpcOperation(hero,row,operation,response);
    await luu();return json(committed);
  };
  // Keep outcome data, not a stale hero or allocated inventory UIDs, across CAS retries.
  const outcome=(kind,roll)=>{
    const memo=c.requestMemo,key=`sat-thu-${kind}:${operation.id}`;
    if(memo?.has(key))return structuredClone(memo.get(key));
    const selected=roll();memo?.set(key,structuredClone(selected));return selected;
  };

  // thưởng khi nộp: mỗi boss 8 lượt rơi theo bảng roi[bậc] + 1 lượt trang bị (bảng Genre 0 PC,
  // settings/droprate/boss/bosstask_lev*.ini — chọn món cùng loại gần cấp boss như roiTrangBi)
  const tungThuong = () => {
    const bang = ROI[String(st.cap)] || ROI[st.cap] || {};
    const mon = bang.mon || {};
    const nhan = [];
    for (let lan = 0; lan < GH.satThu.soLanRoi; lan++) {
      for (const [k, p] of Object.entries(mon)) {
        if (Math.random() < Number(p)) nhan.push({item:{k:khoaMon(k),n:1},label:k});
      }
    }
    // trang bị: bảng Genre 0 của máy chủ PC (settings/droprate/boss/bosstask_lev*.ini)
    const bangTrang = (TRANG.bac || {})[String(st.cap)] || (TRANG.bac || {})["90"];
    for (let lan = 0; lan < GH.satThu.soLanTrang; lan++) {
      const r = roiTrangBiTuBang(bangTrang, task && task.lv ? task.lv : 30, task && task.he);
      if (!r) continue;
      const item = {k: khoaMon(r.k), n: 1};
      if (Array.isArray(r.d) && r.d.length) { item.d = r.d; if (r.m) item.m = r.m; }
      nhan.push({item,label:r.k});
    }
    return nhan;
  };
  const trao = () => {
    const selected=outcome('reward',tungThuong);
    for(const {item} of selected)if(!nhanMon(hero,item))return null;
    return selected.map(entry=>entry.label);
  };

  if (viec === "mo" || viec === "xem") {
    const npcOp=await issueNpcOperation(row,'sat-thu',env.SESSION_KEY,hero);
    if (task) {
      const xong = !!st.xong;
      return json({
        npcOp,
        say: {
          text: `Nhiệm vụ ${tenBac(task.cap)}: hạ <color=yellow>${task.ten}<color> ở bãi ${task.bai}.`,
          opts: [
            [xong ? "Nộp nhiệm vụ" : "Chưa hạ được boss", "nhan"],
            ["Bỏ nhiệm vụ", "huy"],
            ["Thôi", null],
          ],
        },
        talk: [
          xong ? `Ngươi đã hạ ${task.ten}. Nộp nhiệm vụ để nhận thưởng.` : `Boss đang ở bãi ${task.bai} (toạ độ ${task.x}, ${task.y}). Giết nó rồi quay lại.`,
          `Cấp nhận bậc này: ${task.cap - 10}..${task.cap - 1} — ngươi cấp ${lvl}.`,
        ],
        satThu: { nv: st.nv, cap: st.cap, xong: !!st.xong },
        nv: hero,
      });
    }
    const bac = bacCua(lvl);
    return json({
      npcOp,
      say: {
        text: "Ta là Nhiếp Thí Trần. Ngươi muốn nhận nhiệm vụ săn boss sát thủ?",
        opts: [
          [bac ? `Nhận nhiệm vụ ${tenBac(bac.cap)}` : "Cấp này chưa có nhiệm vụ", bac ? "nhan" : null],
          ["Xem cách chơi", "about"],
          ["Thôi", null],
        ],
      },
      talk: bac
        ? [`Bậc ${bac.cap}: boss cấp ${bac.lv}, bãi ${bac.bai.join(", ")}.`, "Mỗi lần hạ boss được 8 lượt rơi theo bảng PC."]
        : ["Cấp của ngươi chưa nằm trong bậc nào (20..200)."],
      nv: hero,
    });
  }

  if (viec === "about") {
    return json({
      talk: [
        "Nhiệm vụ chia theo bậc cấp 20, 30, …, 200; mỗi bậc có danh sách boss riêng.",
        "Nhận nhiệm vụ rồi tới đúng bãi, hạ boss; xong thì quay lại nộp.",
        "Thưởng: 8 lượt rơi theo bảng PC của bậc (trang bị PC chưa có bảng trong repo nên chưa phát).",
        "Bỏ nhiệm vụ được bất cứ lúc nào, không mất gì.",
      ],
      nv: hero,
    });
  }

  if (viec === "huy") {
    if (!st) return loi(409, "Đang không có nhiệm vụ sát thủ");
    delete hero.satThu;
    return complete({ talk: ["Đã bỏ nhiệm vụ sát thủ."], tin: ["Sát thủ: đã bỏ nhiệm vụ"], nv: hero });
  }

  if (viec !== "nhan") return loi(400, "việc chưa hỗ trợ: " + viec);

  // nộp
  if (task) {
    if (!st.xong) return loi(409, "Chưa hạ được boss của nhiệm vụ này", "chua-xong");
    const mon = trao();
    if (mon === null) return loi(409, "Hành trang không đủ chỗ cho toàn bộ phần thưởng — nhiệm vụ được giữ lại", "het-o");
    const cap = st.cap;
    delete hero.satThu;
    congNangDong(hero, 2);
    return complete({
      talk: [`Xong nhiệm vụ ${tenBac(cap)}.` + (mon.length ? ` Nhận: ${mon.join(", ")}.` : " Lần này không rơi món nào.")],
      tin: [`Sát thủ ${tenBac(cap)}: hoàn thành` + (mon.length ? ` (+${mon.length} món)` : "")],
      nv: hero,
    });
  }

  // nhận mới
  const bac = bacCua(lvl);
  if (!bac) return loi(409, "Cấp này chưa có nhiệm vụ sát thủ (20..200)", "ngoai-bac");
  const ds = (bac.ids || []).map((id) => bossCua(id)).filter(Boolean);
  if (!ds.length) return loi(409, "Bậc này chưa có dữ liệu boss", "thieu-du-lieu");
  const selected=outcome('accept',()=>({nv:ds[Math.floor(Math.random()*ds.length)].id,cap:bac.cap,luc:Date.now()}));
  const b=ds.find(boss=>boss.id===selected.nv);
  if(!b||selected.cap!==bac.cap)return loi(409,'Nhiệm vụ đã thay đổi — hãy mở lại nhiệm vụ');
  hero.satThu = selected;
  // bãi quái chung (luat().quaiChung.bai) thì client cho vào bản chung; còn lại bãi thường
  const chung = [319].includes(Number(b.bai)) ? { chung: true } : {};
  return complete({
    talk: [
      `Nhiệm vụ ${tenBac(bac.cap)}: hạ ${b.ten} ở bãi ${b.bai}.`,
      `Toạ độ: ${b.x}, ${b.y}. Đi tới đó rồi giết nó.`,
    ],
    tin: [`Sát thủ: nhận nhiệm vụ ${b.ten} (bãi ${b.bai})`],
    di: { z: Number(b.bai) | 0, at: [b.x, b.y], ...chung },
    satThu: { nv: b.id, cap: bac.cap, xong: false },
    nv: hero,
  });
}
