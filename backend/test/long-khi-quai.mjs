import assert from "node:assert/strict";
import { Lua } from "../../tools/chuan-hoa/lua.mjs";
import { docPc, docJson, bangPc, npcKey, npcData } from "../../tools/chuan-hoa/lib.mjs";
import { sourceNinhTuongQuan } from "../../tools/chuan-hoa/long-khi-quai.mjs";
const data = sourceNinhTuongQuan();
assert.deepEqual(docJson("backend/src/long-khi-quai.json"), data);
assert.equal(data.tpl, 678); assert.equal(data.map, 179); assert.equal(data.level, 30); assert.equal(data.series, 2);
assert.deepEqual(data.sourceXY, [2033 * 32, 2755 * 32]);
assert.equal(data.stats.life, 5000); assert.equal(data.stats.exp, 0); assert.equal(data.drop.treasure, 0); assert.equal(data.drop.file, "");
assert.equal(data.reward.exp, 20000); assert.equal(data.reward.skill120Exp, 10000);
const row = bangPc("settings/npcs.txt").rows[678];
for (const [k, style] of Object.entries({ life: "Life", exp: "Exp", ar: "AttackRating", def: "Defense", min: "MinDamage", max: "MaxDamage" })) assert.equal(data.stats[k], Math.trunc(npcKey(row, 2, 30, style)));
assert.deepEqual(data.skills.map(s => s.level), [1, 2, 3, 4].map(i => Math.trunc(npcData(row, 2, 30, `Level${i}`))));
// Chạy nguyên SetMemberTask của nguồn, gồm cả PlayerIndex qua các thành viên.
function death(stages, team) {
  const L = new Lua(), tasks = stages.map(value => ({ 1002: value })), exp = stages.map(() => 0), skill = stages.map(() => 0);
  const bind = (name, fn) => L.G.set(name, { js: fn }), player = () => L.G.get("PlayerIndex") - 1;
  L.G.set("PlayerIndex", 1); bind("Include", () => {}); bind("GetTeamSize", () => team ? stages.length : 0); bind("GetTeamMember", i => i);
  bind("GetTask", id => tasks[player()][id] || 0); bind("nt_getTask", id => tasks[player()][id] || 0);
  bind("nt_setTask", (id, value) => { tasks[player()][id] = value; });
  bind("AddOwnExp", value => { exp[player()] += value; }); bind("Add120SkillExp", value => { skill[player()] += value; });
  bind("Msg2Player", () => {}); bind("Talk", () => {});
  L.run(docPc("script/task/newtask/master/lib_setmembertask.lua"));
  L.run(docPc("script/task/task_award_extend.lua"));
  L.run(docPc(data.deathScript)); L.call("OnDeath", []);
  assert.equal(L.G.get("PlayerIndex"), 1, "khôi phục người giết sau khi xét tổ đội");
  return { stages: tasks.map(t => t[1002]), exp, skill };
}
assert.deepEqual(death([30], false), { stages: [40], exp: [20000], skill: [10000] });
assert.deepEqual(death([40], false), { stages: [40], exp: [0], skill: [0] });
assert.deepEqual(death([30, 30, 20, 40], true), { stages: [40, 40, 20, 40], exp: [20000, 20000, 0, 0], skill: [10000, 10000, 0, 0] });
assert.deepEqual(death([20, 30], true), { stages: [20, 30], exp: [0, 0], skill: [0, 0] });
console.log("Ninh Tướng Quân: spawn/cấp/chỉ số/drop nguồn, callback solo/tổ đội và 10000EXP chiêu120 đạt");
