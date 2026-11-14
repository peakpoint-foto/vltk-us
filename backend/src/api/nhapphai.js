import { json, loi } from "../util.js";
import DATA from "../nhap-phai.json";
import { diemKyNang } from "../luyen.js";

export async function nhapPhai({ request, env, nd }) {
  const body = (await request.json().catch(() => ({}))) || {}, slot = Number(body.o ?? 0);
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) return loi(400, "Ô nhân vật không hợp lệ");
  const f = typeof body.phai === "string" && Object.hasOwn(DATA.factions, body.phai) ? DATA.factions[body.phai] : null;
  if (!f) return loi(400, "Môn phái không hợp lệ");
  const stamp = Number(new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16).replace(/\D/g, ""));
  if (stamp <= DATA.openAfter) return loi(409, "Chưa đến thời gian khai mở tiếp dẫn", "chua-mo");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật");
  const h = JSON.parse(row.data), zone = Number(h.srv?.vt?.z ?? h.viTri?.z);
  if (!f.zones.includes(zone)) return loi(409, "Hãy tới gặp Đệ tử tiếp dẫn ở Ba Lăng huyện", "sai-ban-do");
  const tasks = h.taskPc || (h.taskPc = {}), stage = Number(tasks[1000]) || 0;
  const same = h.fac != null && Number(h.fac) === f.id;
  if (same) {
    if (![240, 250].includes(stage)) return loi(409, "Ngươi đã gia nhập môn phái rồi", "da-nhap");
    tasks[1000] = 260;
  } else {
    if (h.fac != null || Number(h.camp || 0) !== 0) return loi(409, "Ngươi đã thuộc một môn phái hoặc phe khác", "da-nhap");
    if (Number(h.series) !== f.series) return loi(409, "Ngũ hành của ngươi không phù hợp với môn phái", "sai-he");
    if (Number(h.lvl) < 10) return loi(409, "Hãy luyện tới cấp 10 rồi quay lại", "thieu-cap");
    if (Number(tasks[75]) === 255 || f.blockTasks.some((id) => Number(tasks[id] || 0) >= 5 * 256) ||
        f.blockSkill && Number(h.skills?.[f.blockSkill]) > 0) return loi(409, "Tiến trình võ học hoặc nhiệm vụ hiện tại không cho phép nhập môn", "sai-nhiem-vu");
    h.fac = f.id; h.facKey = f.key; h.camp = f.camp; h.curCamp = f.curCamp; h.rank = f.rank;
    h.lastFaction = f.id; h.factionRevPos = [...f.revPos]; h.factionArrival = [...f.arrival];
    h.revival={map:f.revPos[0],id:f.revPos[1]};
    Object.assign(tasks, f.tasks);
    if ([240, 250].includes(stage)) tasks[1000] = 260;
    h.skills = h.skills || {}; h.skMin = h.skMin || {};
    for (const [id, level] of f.skills) if (!(Number(h.skills[id]) > 0)) {
      h.skills[id] = level; h.skMin[id] = Math.max(Number(h.skMin[id]) || 0, level);
    }
    h.skPts = diemKyNang(h).con;
  }
  await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
    .bind(JSON.stringify(h), nd.id, slot).run();
  return json({ msg: same ? "Ngươi đã là đệ tử bổn phái. Hãy trở về gặp Long Ngũ." : f.msg,
    nv: { fac: h.fac, facKey: h.facKey, camp: h.camp, curCamp: h.curCamp, rank: h.rank, lastFaction: h.lastFaction,
      factionRevPos: h.factionRevPos, factionArrival: h.factionArrival, revival:h.revival, taskPc: tasks, skills: h.skills, skMin: h.skMin, skPts: h.skPts } });
}
