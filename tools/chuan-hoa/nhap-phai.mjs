// Chạy hàm nhập môn trong10script tiếp dẫn để lấy đúng thay đổi nhiệm vụ/chiêu.
// node tools/chuan-hoa/nhap-phai.mjs --sinh
import fs from "node:fs";
import path from "node:path";
import { Lua } from "./lua.mjs";
import { docPc, docJson, pcPath, tcvn, WEB, CO } from "./lib.mjs";

export function sourceFactions() {
  const config = docPc("script/global/nobitaxd/config/cfg_server.lua");
  const mode = Number(config.match(/^\s*CFG_SkillNhapMon\s*=\s*(\d+)/m)?.[1]);
  if (![0, 1].includes(mode)) throw new Error(`Cần hỗ trợ cấu hình nhập môn ${mode}`);
  const factions = docJson("assets/web/skill/skills.json").factions;
  const npcs = docJson("assets/data/mapnpcs.json").maps;
  const dir = "script/global/各派接引弟子", result = {};
  const metaWin = (f) => process.platform === "win32" && /^(desktop\.ini|thumbs\.db)$/i.test(f);
  for (const file of fs.readdirSync(pcPath(dir)).filter((f) => !f.startsWith("轻功") && !metaWin(f))) {
    const source = docPc(`${dir}/${file}`);
    const entries = [...source.matchAll(/^\s*function\s+(\w+)\s*\(/gm)];
    const entry = entries.find((m, i) => /^\s*SetFaction\s*\(/m.test(source.slice(m.index, entries[i + 1]?.index)));
    if (!entry) throw new Error(`Không tìm thấy hàm nhập môn: ${file}`);
    const L = new Lua(), data = { tasks: {}, skills: [] };
    const bind = (name, fn) => L.G.set(name, { js: fn });
    bind("Include", () => {});
    bind("nt_getTask", (id) => id === 1000 ? 240 : data.tasks[id] || 0);
    bind("nt_setTask", (id, value) => { data.tasks[id] = value; });
    bind("HaveMagic", (id) => data.skills.find((s) => s[0] === id)?.[1] ?? -1);
    bind("AddMagic", (id, level = 1) => { data.skills.push([id, level]); });
    for (const [fn, key] of [["SetFaction", "key"], ["SetCamp", "camp"], ["SetCurCamp", "curCamp"], ["SetRank", "rank"], ["SetLastFactionNumber", "id"]]) bind(fn, (n) => { data[key] = n; });
    bind("SetRevPos", (...args) => { data.revPos = args; });
    bind("NewWorld", (...args) => { data.arrival = args; });
    bind("Msg2Player", (s) => { data.msg = tcvn(s); });
    bind("AddNote", () => {}); bind("Msg2Faction", () => {}); bind("GetName", () => "{TEN}");
    bind("Talk", () => {});
    L.run(docPc("script/global/skills_table.lua"));
    L.G.set("CFG_SkillNhapMon", mode);
    L.run(source);
    try { L.call(entry[1], []); } catch (e) { throw new Error(`${file}/${entry[1]}: ${e.message}`); }
    const f = factions.find((f) => f.key === data.key);
    if (!f || data.id !== f.id || data.tasks[1000] !== 260) throw new Error(`Sai môn phái: ${file}`);
    delete data.tasks[1000];
    const ownTask = Object.keys(data.tasks).map(Number).find((n) => n >= 1 && n <= 10);
    if (!ownTask || !data.skills.length || !Array.isArray(data.arrival) || !Array.isArray(data.revPos)) throw new Error(`Thiếu thay đổi nhập môn: ${file}`);
    const pairTasks = [...source.matchAll(/UTask_\w+\s*=\s*nt_getTask\((\d+)\)/g)].map((m) => +m[1]).filter((n) => n <= 10);
    data.blockTasks = [...new Set([ownTask, ...pairTasks])];
    data.series = f.series; data.name = f.n; data.source = `${dir}/${file}`;
    data.zones = Object.entries(npcs).filter(([, m]) => m.talk.some((n) => n.dlg === data.key)).map(([id]) => +id);
    if (!data.zones.includes(53)) throw new Error(`Thiếu tiếp dẫn Ba Lăng: ${data.key}`);
    if (data.key === "shaolin") data.blockSkill = 29;
    result[data.key] = data;
  }
  if (Object.keys(result).length !== 10) throw new Error("Chưa đủ10môn phái");
  const openAfter = Number(config.match(/^\s*ThoiGianHetHanDiemTP\s*=\s*(\d+)/m)?.[1]);
  if (!Number.isFinite(openAfter)) throw new Error("Thiếu mốc mở tiếp dẫn");
  return { mode, openAfter, factions: result };
}
if (CO.sinh) {
  const data = sourceFactions();
  fs.writeFileSync(path.join(WEB, "backend/src/nhap-phai.json"), JSON.stringify({ _nguon: "server1 script/global/各派接引弟子 + skills_table.lua + CFG_SkillNhapMon", ...data }));
  console.log(`[nhap-phai] ${Object.keys(data.factions).length} phái, CFG_SkillNhapMon=${data.mode}`);
}
