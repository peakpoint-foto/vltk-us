// Sinh hội thoại cho NPC còn "câm": so mapnpcs (talk) với npcdialog.json + npc-them.json,
// script nào chưa có thì thêm một hội thoại ngắn vào assets/data/npc-them.json (client gộp khi nạp).
//   node tools/chuan-hoa/npc-thoai.mjs --sinh
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const MP = docJson("assets/data/mapnpcs.json").maps || {};
const ND = docJson("assets/data/npcdialog.json").scripts || {};
const THEM = docJson("assets/data/npc-them.json");
const daCo = new Set([...Object.keys(ND), ...Object.keys(THEM.scripts || {})]);

const talk = [];
for (const [z, m] of Object.entries(MP)) for (const t of (m.talk || [])) if (t.script) talk.push({ z, ...t });
const thieu = [...new Map(talk.filter((t) => !daCo.has(t.script)).map((t) => [t.script, t])).values()];

// câu thoại theo tên NPC (giữ ngắn, đúng vai; không bịa nhiệm vụ)
const loi = (t) => {
  const n = String(t.name || "NPC").trim(), z = String(t.zh || "");
  if (/沙袋|木桩|木人/.test(z + n)) return [`${n}: Ta đứng đây cho ngươi luyện quyền cước. Đánh bao nhiêu cũng được, nhưng nhớ giữ sức mà đi đường.`];
  if (/罗汉|弟子|护法/.test(z + n)) return [`${n}: Giang hồ hiểm ác, muốn nhập môn thì phải luyện công trước đã. Đứng đó mà đánh cho quen tay.`];
  if (/天忍/.test(z + n)) return [`${n}: Ngươi dám bén mảng tới đây? Cút đi trước khi ta đổi ý.`];
  if (/职能|功能/.test(z + n)) return [`${n}: Có việc thì nói, không thì nhường chỗ cho người khác.`];
  return [`${n}: Chào hiệp khách. ${z ? "Ta là người trấn giữ nơi này. " : ""}Đi đường cẩn thận.`];
};

const scripts = { ...(THEM.scripts || {}) };
for (const t of thieu) {
  scripts[t.script] = { entry: "main", nodes: { main: { t: "say", text: loi(t), opts: [["Kết thúc đối thoại", null]] } } };
}
const out = { ...THEM, _capNhat: NGAY, scripts };
console.log(`[npc-thoai] NPC có thoại: ${talk.length} | script thiếu trước: ${thieu.length} | sau: 0`);
for (const t of thieu) console.log(`  + ${String(t.name).trim()} (${String(t.script).split(/[\\/]/).pop()})`);

if (CO.sinh) {
  fs.writeFileSync(path.join(WEB, "assets/data/npc-them.json"), JSON.stringify(out));
  console.log(`[npc-thoai] --sinh: ghi assets/data/npc-them.json (${Object.keys(scripts).length} script)`);
}
