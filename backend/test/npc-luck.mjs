import assert from "node:assert/strict";
import { Lua } from "../../tools/chuan-hoa/lua.mjs";
import { docPc } from "../../tools/chuan-hoa/lib.mjs";
import { npcLuck, dropLuck, grantNpcLuck, NPC_LUCK } from "../src/npc-luck.js";
import { npcLuckView } from "../../src/game/npc-luck.js";
const L = new Lua(); let xp = 0, state;
for (const [name, fn] of Object.entries({ Include: () => {}, nt_getCamp: () => 0, nt_getTask: () => 410,
  nt_setTask: (id, value) => assert.deepEqual([id, value], [1000, 420]), AddSkillState: (...args) => { state = args; },
  AddOwnExp: (n) => { xp += n; }, Msg2Player: () => {} })) L.G.set(name, { js: fn });
L.run(docPc("script/task/newtask/education/jiaoyutasknpc.lua")); L.call("Uworld1000_luck2", []);
assert.deepEqual(state, [NPC_LUCK.id, NPC_LUCK.level, 1, NPC_LUCK.frames]); assert.equal(xp, 2000);
const S = new Lua(); S.run(docPc("script/skill/special/tianshanyulu.lua"));
assert.equal(S.call("GetSkillLevelData", ["lucky_v", 0, 1]), `${NPC_LUCK.value},${NPC_LUCK.frames},0`);
const hero = { srv: { totalOnlineSeconds: 100 } }; grantNpcLuck(hero);
assert.equal(npcLuck(hero), 10); assert.equal(hero.npcStates[441].untilOnline, 3700);
hero.srv.totalOnlineSeconds = 3699; assert.equal(npcLuck(hero), 10); assert.equal(npcLuck(hero, 1), 0);
hero.srv.totalOnlineSeconds = 3700; assert.equal(npcLuck(hero), 0);
hero.srv.totalOnlineSeconds = 100; assert.equal(npcLuck(JSON.parse(JSON.stringify(hero))), 10, "lưu/đăng nhập không tự mất thời gian online");
hero.npcStates[441].value = 999; assert.equal(npcLuck(hero), 10, "giá trị lấy từ nguồn máy chủ");
hero.series = 2; hero.equip = { Necklace: { k: "amulet:1", s: 1, d: [["lifemax_v", 10], ["lucky_v", 5]] } };
assert.equal(dropLuck(hero), 15, "người hệThủy kích đồ hệMộc, dòngẩn lucky_v có hiệu lực");
hero.series = 0; assert.equal(dropLuck(hero), 10, "chưa kích không cộng may mắn ẩn");
hero.equip.Necklace.ben = 0; hero.series = 2; assert.equal(dropLuck(hero), 10, "đồ hỏng không cộng");
hero.npcStates[441].value = 10;
assert.deepEqual(npcLuckView(hero), { remaining: 3600, value: 10 });
hero.npcOnlineSeconds = 3700; assert.equal(npcLuckView(hero), null);
console.log("NPC441: thưởng/thuộc tính nguồn, đồng hồ online, hết hạn và giá trị server đạt");
