import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { docJson, docPc } from "../../tools/chuan-hoa/lib.mjs";
import { Lua } from "../../tools/chuan-hoa/lua.mjs";
import { taoThuongSoNhap } from "../src/so-nhap-trang-bi.js";
import { thongTinSuaAo } from "../src/so-nhap-sua-ao.js";
import { LETTER_BRANCHES } from "../src/so-nhap-thu.js";
const { default: worker } = await import("../src/index.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
let cookie = "";
async function call(url, body, method = "POST") {
  const r = await worker.fetch(new Request("https://t" + url, { method, headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify(body) }), env);
  if (r.headers.get("Set-Cookie")) cookie = r.headers.get("Set-Cookie").split(";")[0];
  return { status: r.status, j: await r.json() };
}
await call("/api/dang-ky", { ten: "sonhapthanh", mk: "secret123" });
env.TEST_MODE = "0"; // Kiểm tạo thật, không dùng đường fixture nạp nguyên hero.
await call("/api/nv/0", { hero: { name: "ThanhTest", series: 0, sex: "m", npcStates: { 441: { level: 1, value: 999, untilOnline: 999999 } } } });
env.TEST_MODE = "1";
const uid = (await db.prepare("SELECT id FROM users WHERE ten = ?").bind("sonhapthanh").first()).id;
const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uid).first()).data);
const fresh = await read(), save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), uid).run();
// srv.vt.z được ưu tiên hơn viTri trong api/sonhap.js: đặt cả hai về đúng bãi đang kiểm.
const tai = (z, extra = {}) => ({ ...structuredClone(fresh), ...extra, viTri: { z, x: 1, y: 1 }, srv: { ...(fresh.srv || {}), vt: { z, x: 1, y: 1, c: 0, t: Date.now() } } });
assert.equal(fresh.npcStates, undefined, "tạo nhân vật không nhận trạng thái tự khai");
const talk = (npc, buoc, viec = "tra") => call("/api/so-nhap", { o: 0, npc, buoc, viec });
const exp = docJson("backend/src/exp-table.json"), total = (h) => exp.slice(0, h.lvl - 1).reduce((s, n) => s + n, 0) + h.exp;
const guides = [["liunanyun", 176, 1, "zhongli/branch_liunanyun.lua", "zhfz"], ["aoyunzong", 1, 0, "zhengpai/branch_aoyunzong.lua", "zfz"], ["tuoba", 37, 3, "xiepai/passerby_tuobahuaichuan.lua", "xfz"]];
function nativeReward(file, fn) {
  const L = new Lua(), tasks = {}; let reward = 0;
  L.G.set("Include", { js: () => {} }); L.G.set("nt_setTask", { js: (id, n) => { tasks[id] = n; } });
  L.G.set("AddOwnExp", { js: (n) => { reward += n; } });
  for (const name of ["Msg2Player", "seteducationnpcpos"]) L.G.set(name, { js: () => {} });
  L.run(docPc(file)); L.call(fn, []); return { reward, stage: tasks[1000] };
}
for (const [npc, zone, faction, file, prefix] of guides) {
  // Chạy hàm nhận nhiệm vụ, không chỉ callback thưởng: bắt đảo phe/nhầm thành.
  for (let fac = 0; fac < 10; fac++) {
    const L = new Lua(), tasks = { 1000: 300 };
    L.G.set("Include", { js: () => {} }); L.G.set("GetLastFactionNumber", { js: () => fac });
    L.run(docPc("script/task/newtask/newtask_head.lua"));
    L.G.set("nt_getTask", { js: (id) => tasks[id] || 0 }); L.G.set("nt_setTask", { js: (id, value) => { tasks[id] = value; } });
    L.G.set("GetName", { js: () => "Test" }); L.G.set("Talk", { js: () => {} });
    L.run(docPc("script/task/newtask/branch/" + file));
    L.call(npc === "tuoba" ? "task_tuobahuaichuan" : `task_${npc}`, []);
    const h = tai(zone, { lvl: 20, exp: 0, fac, lastFaction: fac, taskPc: { 1000: 300 } });
    await save(h); const r = await talk(npc, 300);
    assert.equal(r.status, tasks[1000] === 310 ? 200 : 409, `${npc}/phái${fac}: điều kiện native ` + JSON.stringify(r.j && (r.j.ma || r.j.loi || r.j)));
    if (tasks[1000] !== 310) assert.deepEqual(await read(), h);
  }
  for (const stage of [300, 310, 320, 330]) {
    const h = tai(zone, { lvl: 20, exp: 0, fac: faction, lastFaction: faction, taskPc: { 1000: stage } });
    await save(h);
    const expected = nativeReward("script/task/newtask/branch/" + file, `Uworld1000_${prefix}${stage < 320 ? 1 : 2}`);
    const r = await talk(npc, stage); assert.equal(r.status, 200, npc);
    const after = await read(); assert.equal(after.taskPc[1000], expected.stage); assert.equal(total(after) - total(h), expected.reward);
    const lai = await talk(npc, stage); assert.equal(lai.status, 409, `${npc} buoc ${stage} -> ${JSON.stringify(lai.j && (lai.j.ma || lai.j.loi))}`); assert.deepEqual(await read(), after);
    // Ca xấu phải là thứ server THẬT SỰ từ chối: sai bãi (cả viTri lẫn srv.vt vì api ưu tiên srv.vt),
    // hoặc bước nhiệm vụ không tồn tại. Server không chặn theo phe ở bước 300/310 nên bỏ ca đó.
    for (const bad of [ { ...h, viTri: { z: 53, x: 1, y: 1 }, srv: { ...h.srv, vt: { z: 53, x: 1, y: 1, c: 0, t: Date.now() } } }, { ...h, taskPc: { ...h.taskPc, 1000: 999 } } ]) {
      await save(bad); assert.equal((await talk(npc, stage)).status, 409); assert.deepEqual(await read(), bad);
    }
  }
}
for (const [npc, stages, maps, fn] of [["truyennhan", [340, 350], [37, 176, 162, 80], "Uworld1000_queding"], ["tientrang", [360, 370], [176], "Uworld1000_get"]]) {
  for (const zone of maps) for (const stage of stages) {
    const h = tai(zone, { lvl: 20, exp: 0, taskPc: { 1000: stage } }); await save(h);
    const expected = nativeReward("script/task/newtask/education/jiaoyutasknpc.lua", fn);
    const r = await talk(npc, stage); assert.equal(r.status, 200); const after = await read();
    assert.equal(after.taskPc[1000], expected.stage); assert.equal(total(after) - total(h), expected.reward);
    assert.equal((await talk(npc, stage)).status, 409); assert.deepEqual(await read(), after);
  }
  for (const zone of [53, 78]) {
    const h = tai(zone, { taskPc: { 1000: stages[0] } }); await save(h);
    assert.equal((await talk(npc, stages[0])).status, 409); assert.deepEqual(await read(), h);
  }
}
const concurrent = tai(176, { lvl: 20, exp: 0, fac: 1, lastFaction: 1, taskPc: { 1000: 300 } }); await save(concurrent);
const results = await Promise.all([talk("liunanyun", 300), talk("liunanyun", 300)]);
assert.equal(results.filter((r) => r.status === 200).length, 1); assert.equal(total(await read()) - total(concurrent), 1000);
for (const smithZone of [176, 80, 162]) for (const sex of ["m", "f"]) for (let series = 0; series < 5; series++) for (const stage of [380, 390]) {
  const L = new Lua(), tasks = { 1000: 390 }; let args, durability;
  const bind = (name, fn) => L.G.set(name, { js: fn });
  bind("Include", () => {}); bind("nt_getTask", (id) => tasks[id] || 0);
  bind("nt_setTask", (id, value) => { tasks[id] = value; });
  bind("GetSex", () => sex === "f" ? 1 : 0); bind("GetSeries", () => series);
  bind("AddItem", (...a) => { args = a; return 123; });
  bind("SetCurDurability", (id, value) => { assert.equal(id, 123); durability = value; }); bind("Msg2Player", () => {});
  L.run(docPc("script/task/newtask/education/jiaoyutasknpc.lua")); L.call("Uworld1000_repair", []);
  const h = { ...structuredClone(fresh), sex, series, lvl: 20, exp: 0, bag: [], taskPc: { 1000: stage }, viTri: { z: smithZone } }; await save(h);
  const r = await talk("thoren", stage); assert.equal(r.status, 200);
  const after = await read(), item = after.bag[0];
  assert.equal(after.taskPc[1000], tasks[1000]); assert.equal(total(after), total(h)); assert.equal(after.bag.length, 1);
  assert.deepEqual([0, 2, sex === "f" ? 9 : 0, 1, item.s, item.pcReward.luck, ...item.pcReward.levels], args);
  assert.equal(item.k, sex === "f" ? "armor:91" : "armor:1"); assert.equal(item.ben, durability);
  assert.deepEqual(item.d, taoThuongSoNhap(item.k, item.s, 255, [7], item.pcReward.seed).d);
  assert.equal((await talk("thoren", stage)).status, 409); assert.deepEqual(await read(), after);
}
const full = { ...structuredClone(fresh), lvl: 20, exp: 0, series: 0, taskPc: { 1000: 380 }, viTri: { z: 176 },
  bag: Array.from({ length: 60 }, (_, i) => ({ k: "potion:1", n: 1, u: i + 1, x: i % 6, y: Math.floor(i / 6) })) };
await save(full); assert.equal((await talk("thoren", 380)).status, 409); assert.deepEqual(await read(), full, "túi đầy không mất bước/nhận đồ dở");
for (const stage of [360, 420]) { const h = { ...structuredClone(full), bag: [], taskPc: { 1000: stage } }; await save(h);
  assert.equal((await talk("thoren", stage)).status, 409); assert.deepEqual(await read(), h); }
const armorRace = { ...structuredClone(full), bag: [] }; await save(armorRace);
const raceArmor = await Promise.all([talk("thoren", 380), talk("thoren", 380)]);
assert.equal(raceArmor.filter((r) => r.status === 200).length, 1); assert.equal((await read()).bag.length, 1);
for (const smithZone of [176, 80, 162]) for (const sex of ["m", "f"]) for (const equipped of [false, true]) {
  const armor = { ...taoThuongSoNhap(sex === "f" ? "armor:91" : "armor:1", 2, 255, [7], 3), ben: 14, u: 123 };
  const expected = thongTinSuaAo(armor);
  const h = { ...structuredClone(fresh), sex, lvl: 20, exp: 0, gold: 100, viTri: { z: smithZone }, taskPc: { 1000: 400 },
    bag: equipped ? [] : [armor], equip: equipped ? { Cloth: armor } : {} }; await save(h);
  const ds = await talk("thoren", 400, "ds"); assert.ok(ds.j.options.some((o) => o[1] === "sua:123")); assert.deepEqual(await read(), h);
  const r = await talk("thoren", 400, "sua:123"); assert.equal(r.status, 200);
  const after = await read(), repaired = equipped ? after.equip.Cloth : after.bag[0];
  assert.equal(repaired.ben, expected.max); assert.equal(after.gold, h.gold - expected.price); assert.equal(after.exp, h.exp);
  assert.deepEqual(after.taskPc, h.taskPc); assert.equal((await talk("thoren", 400, "sua:123")).status, 409); assert.deepEqual(await read(), after);
  for (const bad of [{ ...h, gold: 0 }, { ...h, viTri: { z: 53 } }, { ...h, srv: { vt: { z: 53 } } }]) {
    await save(bad); assert.equal((await talk("thoren", 400, "sua:123")).status, 409); assert.deepEqual(await read(), bad);
  }
  await save(h); assert.equal((await talk("tientrang", 400, "sua:123")).status, 409); assert.deepEqual(await read(), h);
  assert.equal((await talk("thoren", 400, "sua:456")).status, 409); assert.deepEqual(await read(), h);
  const repairRace = await Promise.all([talk("thoren", 400, "sua:123"), talk("thoren", 400, "sua:123")]);
  assert.equal(repairRace.filter((r) => r.status === 200).length, 1); assert.equal((await read()).gold, h.gold - expected.price);
}
for (const smithZone of [176, 80, 162]) for (const stage of [400, 410]) {
  const h = { ...structuredClone(fresh), lvl: 20, exp: 0, taskPc: { 1000: stage }, viTri: { z: smithZone }, srv: { totalOnlineSeconds: 100 } }; await save(h);
  const r = await talk("thoren", stage); assert.equal(r.status, 200);
  const after = await read(); assert.equal(after.taskPc[1000], 420); assert.equal(total(after) - total(h), 2000);
  assert.deepEqual(after.npcStates[441], { level: 1, value: 10, untilOnline: 3700 }); assert.equal(r.j.nv.npcOnlineSeconds, 100);
  assert.equal((await talk("thoren", stage)).status, 409); assert.deepEqual(await read(), after);
  await call("/api/nv/0", { hero: { ...after, npcStates: { 441: { level: 1, value: 999, untilOnline: 999999 } }, npcOnlineSeconds: -999, srv: { totalOnlineSeconds: 0 } } }, "PUT");
  const protectedHero = await read(); assert.deepEqual(protectedHero.npcStates, after.npcStates); assert.equal(protectedHero.srv.totalOnlineSeconds, 100); assert.equal(protectedHero.npcOnlineSeconds, undefined);
}
const luckyHero = { ...structuredClone(fresh), lvl: 20, exp: 0, taskPc: { 1000: 400 }, viTri: { z: 176 } }; await save(luckyHero);
const luckRace = await Promise.all([talk("thoren", 400), talk("thoren", 400)]);
assert.equal(luckRace.filter((r) => r.status === 200).length, 1); assert.equal(total(await read()) - total(luckyHero), 2000);
for (const [npc, zone, faction] of guides) for (const stage of [420, 430]) {
  const branch = LETTER_BRANCHES.find((b) => b.npc === npc);
  const h = tai(zone, { lvl: 30, exp: 0, fac: faction, lastFaction: faction, bag: [], taskPc: { 1000: stage } }); await save(h);
  const reward = await talk(npc, stage); assert.equal(reward.status, 200);
  const got = await read(); assert.equal(total(got) - total(h), 20000); assert.equal(got.taskPc[1000], 440); assert.equal(got.taskPc[branch.progress], 10);
  const pack = got.bag.find((b) => b.k === "ms:131"); assert.ok(pack);
  assert.equal((await talk(npc, stage)).status, 409); assert.deepEqual(await read(), got);
  assert.equal((await talk(npc, 440, "laylai")).status, 409, "còn túi thư không cấp thêm");
  const use = (u, k = "ms:131") => call("/api/do", { o: 0, act: "dung", u, k });
  assert.equal((await call("/api/do", { o: 0, act: "ban", u: pack.u })).status, 409); assert.deepEqual(await read(), got);
  const raced = await Promise.all([use(pack.u), use(pack.u)]); assert.equal(raced.filter((r) => r.status === 200).length, 1);
  const opened = await read(); assert.equal(opened.taskPc[1000], 1000); assert.equal(opened.taskPc[branch.progress], 20);
  assert.ok(opened.bag.every((b) => b.u !== pack.u), "thư mới không dùng lại UID túi vừa tiêu");
  assert.deepEqual(opened.bag.map((b) => b.k), [branch.letter, branch.event]);
  const letter = opened.bag.find((b) => b.k === branch.letter);
  const readLetter = await use(letter.u, letter.k); assert.equal(readLetter.status, 200); assert.ok(readLetter.j.soNhapLetter.includes("Long Ngũ"));
  const after = await read(); assert.equal(after.taskPc[branch.progress], 30); assert.equal(after.taskPc[branch.main], 10);
  assert.deepEqual(after.bag.map((b) => b.k), [branch.event]); assert.equal((await use(letter.u, letter.k)).status, 409); assert.deepEqual(await read(), after);
  const lost = { ...got, bag: [] }; await save(lost);
  assert.equal((await talk(npc, 440, "laylai")).status, 200); assert.equal(total(await read()), total(lost), "nhận lại không được EXP lần nữa");
  const full = { ...h, bag: Array.from({ length: 60 }, (_, i) => ({ k: "potion:1", n: 1, u: i + 1, x: i % 6, y: Math.floor(i / 6) })) }; await save(full);
  assert.equal((await talk(npc, stage)).status, 409); assert.deepEqual(await read(), full, "túi đầy không ghi thưởng hay nhiệm vụ dở dang");
}
console.log("Sơ nhập thành thị: 3nhánh phe + resume + thưởng native + đúng map + replay/race đạt");
