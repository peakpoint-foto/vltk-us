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

const tenBac = (cap) => `bậc ${cap}`;

export async function satThu(c) {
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
  let st = hero.satThu && typeof hero.satThu === "object" ? hero.satThu : null;
  let task = st && Number(st.nv) ? bossCua(st.nv) : null;
  const viec = body.viec || "mo";
  const memoKey = `sat-thu:${nd.id}:${slot}`, memo = c.requestMemo;
  if (viec === "nhan" || viec === "huy") {
    const intent = JSON.stringify(st);
    if (memo?.has(memoKey) && memo.get(memoKey) !== intent) return loi(409, "Nhiệm vụ đã thay đổi — hãy mở lại nhiệm vụ");
    memo?.set(memoKey, intent);
  }

  // thưởng khi nộp: mỗi boss 8 lượt rơi theo bảng roi[bậc] + 1 lượt trang bị (bảng Genre 0 PC,
  // settings/droprate/boss/bosstask_lev*.ini — chọn món cùng loại gần cấp boss như roiTrangBi)
  // Gieo MỘT lần lúc nhận nhiệm vụ (hero.satThu.thuong) rồi lưu cùng nhân vật: nộp lại sau khi bị
  // từ chối vì hết ô trả đúng phần thưởng đã gieo, không gieo lại để lọc loot.
  const gieo = (cap, boss) => {
    const ds = [];
    const bang = ROI[String(cap)] || ROI[cap] || {};
    const mon = bang.mon || {};
    for (let lan = 0; lan < GH.satThu.soLanRoi; lan++) {
      for (const [k, p] of Object.entries(mon)) {
        if (Math.random() < Number(p)) ds.push({k: khoaMon(k), n: 1});
      }
    }
    // trang bị: bảng Genre 0 của máy chủ PC (settings/droprate/boss/bosstask_lev*.ini)
    const bangTrang = (TRANG.bac || {})[String(cap)] || (TRANG.bac || {})["90"];
    for (let lan = 0; lan < GH.satThu.soLanTrang; lan++) {
      const r = roiTrangBiTuBang(bangTrang, boss && boss.lv ? boss.lv : 30, boss && boss.he);
      if (!r) continue;
      const item = {k: khoaMon(r.k), n: 1};
      if (Array.isArray(r.d) && r.d.length) { item.d = r.d; if (r.m) item.m = r.m; }
      ds.push(item);
    }
    return ds;
  };
  const dsThuong = () => Array.isArray(st.thuong) ? st.thuong : gieo(st.cap, task);

  if (viec === "mo" || viec === "xem") {
    if (task) {
      const xong = !!st.xong;
      return json({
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
    await luu();
    return json({ talk: ["Đã bỏ nhiệm vụ sát thủ."], tin: ["Sát thủ: đã bỏ nhiệm vụ"], nv: hero });
  }

  if (viec !== "nhan") return loi(400, "việc chưa hỗ trợ: " + viec);

  // nộp
  if (task) {
    if (!st.xong) return loi(409, "Chưa hạ được boss của nhiệm vụ này", "chua-xong");
    // Gieo một lần sau khi boss đã chết; nếu thiếu ô thì lưu pending và trả lại đúng phần thưởng này.
    if (!Array.isArray(st.thuong)) {
      const pendingId = row.id, pendingNv = st.nv, pendingCap = st.cap;
      st.thuong = gieo(st.cap, task);
      await luu();
      const fresh = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
      if (!fresh || Number(fresh.id) !== Number(pendingId)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại nhiệm vụ");
      hero = JSON.parse(fresh.data);
      row.ver = fresh.ver;
      st = hero.satThu && typeof hero.satThu === "object" ? hero.satThu : null;
      task = st && Number(st.nv) ? bossCua(st.nv) : null;
      if (!st || !st.xong || st.nv !== pendingNv || st.cap !== pendingCap) return loi(409, "Nhiệm vụ đã thay đổi — hãy mở lại nhiệm vụ");
      memo?.set(memoKey, JSON.stringify(st));
    }
    // Nhận trên bản sao túi: hết ô thì không cấp món và không tiêu nhiệm vụ.
    const ds = dsThuong();
    const trial = {...hero, bag: structuredClone(hero.bag || [])};
    const nhan = [];
    let du = true;
    for (const item of ds) {
      if (!nhanMon(trial, structuredClone(item))) { du = false; break; }
      nhan.push(item.k);
    }
    if (!du) {
      // Nhiệm vụ cũ (chưa có thuong) vừa gieo: ghi lại để lần nộp sau trả đúng phần thưởng này.
      if (!Array.isArray(st.thuong)) { st.thuong = ds; await luu(); }
      return loi(409, "Hành trang không đủ chỗ cho toàn bộ phần thưởng — nhiệm vụ được giữ lại", "het-o");
    }
    hero.bag = trial.bag;
    hero.uMax = Math.max(Number(hero.uMax) || 0, Number(trial.uMax) || 0);
    const cap = st.cap;
    delete hero.satThu;
    congNangDong(hero, 2);
    await luu();
    return json({
      talk: [`Xong nhiệm vụ ${tenBac(cap)}.` + (nhan.length ? ` Nhận: ${nhan.join(", ")}.` : " Lần này không rơi món nào.")],
      tin: [`Sát thủ ${tenBac(cap)}: hoàn thành` + (nhan.length ? ` (+${nhan.length} món)` : "")],
      nv: hero,
    });
  }

  // nhận mới
  const bac = bacCua(lvl);
  if (!bac) return loi(409, "Cấp này chưa có nhiệm vụ sát thủ (20..200)", "ngoai-bac");
  const ds = (bac.ids || []).map((id) => bossCua(id)).filter(Boolean);
  if (!ds.length) return loi(409, "Bậc này chưa có dữ liệu boss", "thieu-du-lieu");
  const b = ds[Math.floor(Math.random() * ds.length)];
  // Không gieo thưởng lúc nhận: chỉ gieo sau khi boss đã chết, để không lộ/lọc loot trước.
  hero.satThu = { nv: b.id, cap: bac.cap, luc: Date.now() };
  await luu();
  // bãi quái chung (luat().quaiChung.bai) thì client cho vào bản chung; còn lại bãi thường
  const chung = [319].includes(Number(b.bai)) ? { chung: true } : {};
  return json({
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
