// Dữ liệu encounter nhiệm vụ Long Khí: spawn + LevelScript + callback Lua.
import fs from "node:fs";
import path from "node:path";
import { Lua } from "./lua.mjs";
import { CO, WEB, bangPc, docPc, npcData, npcKey, tcvn } from "./lib.mjs";
export function sourceNinhTuongQuan() {
  const spawnScript = "script/global/autoexec.lua", deathScript = "script/task/newtask/master/zhongli/enemy_ningjiangjun.lua";
  const lines = docPc(spawnScript).split(/\r?\n/).filter(line => /^\s*\{678,/.test(line) && line.includes("enemy_ningjiangjun.lua"));
  if (lines.length !== 1) throw new Error("Thiếu/trùng spawn Ninh Tướng Quân");
  const L = new Lua(); L.run("spawn = " + lines[0].trim().replace(/,$/, ""));
  const spawn = L.G.get("spawn"), tpl = spawn.get(1), level = spawn.get(2), map = spawn.get(4);
  const row = bangPc("settings/npcs.txt").rows[tpl], series = Number(row.Series);
  const stats = {};
  for (const [key, style] of Object.entries({ life: "Life", exp: "Exp", ar: "AttackRating", def: "Defense", min: "MinDamage", max: "MaxDamage" })) stats[key] = Math.trunc(npcKey(row, series, level, style));
  stats.lifeRep = Math.trunc(npcData(row, series, level, "LifeReplenish"));
  const resist = ["FireResist", "ColdResist", "LightResist", "PoisonResist", "PhysicsResist"];
  stats.res = resist.map(style => Math.trunc(npcData(row, series, level, style)));
  stats.resMax = resist.map(style => Number(row[style + "Max"]));
  const tasks = { 1002: 30 }, reward = { exp: 0, skill120Exp: 0 }; let message, speech;
  const bind = (name, fn) => L.G.set(name, { js: fn });
  L.G.set("PlayerIndex", 1); bind("Include", () => {}); bind("GetTeamSize", () => 0);
  bind("GetTask", id => tasks[id] || 0); bind("nt_getTask", id => tasks[id] || 0);
  bind("nt_setTask", (id, value) => { tasks[id] = value; });
  bind("AddOwnExp", value => { reward.exp += value; }); bind("Add120SkillExp", value => { reward.skill120Exp += value; });
  bind("Msg2Player", text => { message = tcvn(text); }); bind("Talk", (count, callback, text) => { speech = tcvn(text); });
  L.run(docPc("script/task/newtask/master/lib_setmembertask.lua"));
  L.run(docPc("script/task/task_award_extend.lua")); L.run(docPc(deathScript)); L.call("OnDeath", []);
  if (tasks[1002] !== 40 || !message || !speech) throw new Error("Callback Ninh Tướng Quân đổi luật");
  return { spawnScript, deathScript, levelScript: row.LevelScript, tpl, map, level, series, camp: Number(row.Camp),
    sourceXY: [spawn.get(5) * 32, spawn.get(6) * 32], spawnName: tcvn(spawn.get(8)), name: tcvn(row.Name), res: row.NpcResType,
    // AddNpc arg6 là cờ native, không phải ngũ hành; hệ cố định lấy từ template.
    nativeArg6: spawn.get(7), stats, skills: [1, 2, 3, 4].map(i => ({ id: Number(row[`Skill${i}`]), level: Math.trunc(npcData(row, series, level, `Level${i}`)) })),
    run: Number(row.RunSpeed), vision: Number(row.VisionRadius), attackSpeed: Number(row.AttackSpeed), hitRecover: Number(row.HitRecover),
    drop: { treasure: Number(row.Treasure), file: row.DropRateFile }, task: 1002, before: 30, after: tasks[1002], reward, message, speech,
    teamScript: "script/task/newtask/master/lib_setmembertask.lua", skillRewardScript: "script/task/task_award_extend.lua" };
}
if (CO.sinh) {
  const data = sourceNinhTuongQuan();
  fs.writeFileSync(path.join(WEB, "backend/src/long-khi-quai.json"), JSON.stringify(data));
  console.log(`Ninh Tướng Quân: map${data.map},cấp${data.level},máu${data.stats.life},EXP${data.stats.exp},thưởng${data.reward.exp}+${data.reward.skill120Exp}EXPchiêu120`);
}
