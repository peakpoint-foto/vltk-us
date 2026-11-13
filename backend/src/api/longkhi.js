import { json, loi } from "../util.js";
import PHO from "../long-khi.json";
import MOC from "../long-khi-dai-ly.json";
import EXP from "../exp-table.json";
import { diemKyNang } from "../luyen.js";

// Giao thư Phó Nam Băng/Mạc Sầu, server1 newtask/master.
export async function longKhi({ request, env, nd }) {
  const body = (await request.json().catch(() => ({}))) || {}, slot = Number(body.o ?? 0);
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) return loi(400, "Ô nhân vật không hợp lệ");
  const DATA = body.npc === PHO.npc ? PHO : body.npc === MOC.npc ? MOC : null;
  if (!DATA || !["ds", "tra"].includes(body.viec || "ds")) return loi(400, "Đối thoại không hợp lệ");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật");
  const h = JSON.parse(row.data), zone = Number(h.srv?.vt?.z ?? h.viTri?.z);
  if (zone !== DATA.map) return loi(409, `Hãy tới ${DATA.map === 162 ? "Đại Lý" : "Biện Kinh"} gặp ${DATA.name}`, "sai-ban-do");
  const tasks = h.taskPc || (h.taskPc = {}), stage = Number(tasks[DATA.task]) || 0;
  const action = body.viec || "ds";
  let changed = false, msg = null;
  if (action === "tra") {
    if (stage !== DATA.open || body.buoc !== stage) return loi(409, "Bước nhiệm vụ đã thay đổi, hãy đối thoại lại", "sai-buoc");
    const letter = (h.bag || []).find((b) => b.k === DATA.remove && Number(b.n) > 0);
    if (letter) { letter.n--; if (!letter.n) h.bag.splice(h.bag.indexOf(letter), 1); }
    tasks[DATA.task] = DATA.finish;
    h.exp = (Number(h.exp) || 0) + DATA.reward;
    while (h.lvl < EXP.length && h.exp >= EXP[h.lvl - 1]) { h.exp -= EXP[h.lvl - 1]; h.lvl++; }
    h.skPts = diemKyNang(h).con;
    msg = DATA.message; changed = true;
  } else if (stage === 10 || stage === DATA.open) {
    // Lua lưu bước20 ngay khi mở hội thoại; đóng cửa sổ vẫn có thể đối thoại lại.
    tasks[DATA.task] = DATA.open; changed = stage !== DATA.open;
  }
  if (changed) await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
    .bind(JSON.stringify(h), nd.id, slot).run();
  const inDialog = Number(tasks[DATA.task]) === DATA.open;
  return json({ ten: DATA.name, text: inDialog ? DATA.text.replaceAll("{name}", String(h.name || "")) :
    Number(tasks[DATA.task]) === DATA.finish ? DATA.message : DATA.idleText,
    options: inDialog ? [["Kết thúc đối thoại", "tra"]] : [], ...(msg ? { msg } : {}),
    nv: { taskPc: tasks, bag: h.bag, lvl: h.lvl, exp: h.exp, skPts: h.skPts } });
}
