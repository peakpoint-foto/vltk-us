// Kiểm tra chuẩn hoá theo máy chủ PC (tools/chuan-hoa, docs/CHUAN-HOA/BAO-CAO.md).
//   node --import ./register.mjs chuanhoa.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { mauQuai } from "../src/mobhp.js";
const mod = await import("../src/index.js");
const { themMon, khoaMon } = await import("../src/tui.js");
const doc = (rel) => JSON.parse(fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8").replace(/^﻿/, ""));
const DROPS = doc("../src/drops.json"), KTC = doc("../../assets/data/ky-tran-cac.json").items, MS = doc("../../assets/data/mobstats.json");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1", PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) }, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jar = {};
async function goi(ai, ph, duong, body) {
  if(body?.uong?.length){const opened=await goi(ai,'POST','/api/drink-stream',{o:body.o});assert.equal(opened.status,200);body={...body,uong:body.uong.map(([u,n],i)=>[u,n,opened.j.drinks.stream,i+1,opened.j.drinks.cid])};}
  const res = await mod.default.fetch(new Request("https://t" + duong, { method: ph, headers: { "Content-Type": "application/json", ...(jar[ai] ? { Cookie: jar[ai] } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("Set-Cookie"); if (sc) jar[ai] = sc.split(";")[0];
  return { status: res.status, j: await res.json().catch(() => null) };
}
let ok = 0;
const kiem = (ten, f) => f().then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });
// Nhịp legacy phải khai sát thương như client thật: k[9] = 80% máu quái theo bảng máy chủ.
const K=(z,m,l,v,se,x,y)=>{const hp=mauQuai(m,se,l);return [z,m,l,v,se,x,y,0,0,Math.round(hp*0.8),0,0];};
const hero = { name: "Hch", lvl: 15, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 1000, xu: 0, bag: [{ u: 196, n: 2, k: "srv:196" }], equip: {}, skills: {}, attr: {}, viTri: { z: 2, x: 1, y: 1 } };
await goi("a", "POST", "/api/dang-ky", { ten: "chuanhoa1", mk: "secret123" });
await goi("a", "POST", "/api/nv/0", { hero });

await kiem("drops.json: mọi món là khoá kho đồ client (ms:/qk:) có trong ky-tran-cac.json", async () => {
  let n = 0;
  for (const [z, B] of Object.entries(DROPS)) { if (z.startsWith("_")) continue;
    for (const L of [...Object.values(B.m || {}), B.e || []]) for (const [k, p] of L) { n++; assert.equal(typeof k, "string", `bãi ${z}: ${k}`); assert.ok(KTC[k], `bãi ${z}: ${k} không có trong client`); assert.ok(p > 0 && p <= 1, `${k} p=${p}`); } }
  assert.ok(n > 100, "số dòng " + n);
});

await kiem("Treasure=0: không tự đổi thành một lượt rơi vật phẩm/trang bị", async () => {
  const { tiLeTrangBi } = await import("../src/trangbi.js");
  for (const [zone, mob] of [[2, 543], [3, 552], [56, 581], [93, 542], [122, 554]]) {
    assert.deepEqual(DROPS[zone].m[mob], [], `bãi ${zone}, mẫu ${mob}`);
    assert.equal(tiLeTrangBi(zone, mob), 0, `trang bị mẫu ${mob}`);
  }
  assert.ok(tiLeTrangBi(19, 11) > 0, "quái có lượt rơi vẫn giữ xác suất");
});

await kiem("tinh anh map19 chỉ chọn9 lượt bảng Hoàng Kim, không cộng bảng thường", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const r0 = Math.random;
  try {
    const h = JSON.parse(original); h.lvl = 30; h.exp = 0; h.dat = []; delete h.srv;
    h.viTri = { z: 19, x: 100, y: 100 };
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
    Math.random = () => 0.99;
    const r = await goi("a", "POST", "/api/nhip", { o: 0, s: h.viTri, hit: Array.from({ length: 120 }, () => [11, 0, 0]), k: [[19, 11, 25, 2, 0, 100, 100]] });
    assert.equal(r.status, 200);
    assert.equal(r.j.nhipBo.mau, 0);
    assert.equal(r.j.dat.length, 9);
    assert.ok(r.j.dat.every((d) => d.k === "ms:213" && d.n === 1));
  } finally {
    Math.random = r0;
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run();
  }
});

await kiem("nhịp giết quái: món rơi nằm TRÊN ĐẤT (j.dat kèm mã g), nhặt bằng mã mới vào túi; món srv: cũ giữ nguyên", async () => {
  const source = doc("../src/drops-source.json");
  const table = source.tables[source.maps[2][11].file];
  let offset = 0;
  for (const row of table.rows) {
    if (row && row[0] === 6 && row[1] === 1) break;
    offset += row ? row[3] : 0;
  }
  let roll = 0;
  const r0 = Math.random; Math.random = () => ++roll === 1 ? 0.99 : (offset + 0.5) / Number(table.main.RandRange);
  const msqk = (b) => b.filter((x) => /^(ms|qk):/.test(x.k));
  try {
    const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, hit: Array.from({ length: 120 }, () => [11, 0, 0]), k: [[2, 11, 15, 0, 0, 1, 1]] });
    assert.equal(r.status, 200);
    const dat = r.j.dat || [];
    const roi = dat.filter((d) => /^(ms|qk):/.test(d.k));
    assert.equal(roi.length, 1, "một lượt bảng chỉ được chọn một món: " + JSON.stringify(dat));
    assert.equal(msqk(r.j.tui.bag).length, 0, "chưa nhặt thì túi chưa có món rơi");
    for (const d of roi) { assert.match(d.k, /^(ms|qk):\d+$/); assert.match(d.g, /^d\d+$/); assert.equal(d.z, 2); }
    assert.ok(r.j.tui.bag.some((b) => b.k === "srv:196" && b.n === 2), "món cũ mất");
    // nhặt hết + 1 mã bịa
    const r2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, nhat: [...roi.map((d) => d.g), "d-khong-co"] });
    assert.equal(r2.j.nhipBo.nhat, roi.length);
    assert.equal(r2.j.nhipBo.nhatLa, 1);
    const bag = r2.j.tui.bag;
    assert.equal(msqk(bag).length, roi.length, JSON.stringify(bag));
    for (const b of msqk(bag)) { assert.match(b.k, /^(ms|qk):\d+$/); assert.ok(b.u >= 1000000, "u=" + b.u); }
    assert.equal(new Set(bag.map((b) => b.u)).size, bag.length, "u trùng");
    const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
    const sau = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
    assert.deepEqual((sau.dat || []).filter((d) => msqk([d]).length), [], "nhặt rồi phải rời khỏi đất");
  } finally { Math.random = r0; }
});

await kiem("tui.themMon: số trần = ms:<số>, chồng theo khoá, u không đụng trang bị", async () => {
  const h = { bag: [], equip: { Weapon: { u: 1000005, k: "meleeweapon:1", n: 1 } } };
  assert.equal(khoaMon(206), "ms:206");
  const a = themMon(h, 206, 1), b = themMon(h, "ms:206", 2), c = themMon(h, "qk:238", 1);
  assert.equal(a, b); assert.equal(a.n, 3); assert.equal(a.u, 1000006); assert.equal(c.u, 1000007);
});

await kiem("mobstats.json: quái bãi luyện theo npcs.txt máy chủ (588 Lâm Du Quan: máu 18000, EXP 1200 — newnpc.lua LifeParam1/ExpParam1)", async () => {
  const M = MS.mobs["588"], at = (i, L) => MS.pool[i][L - 1];
  assert.equal(at(M.s[M.series].life, 75), 18000);
  assert.equal(at(M.s[M.series].exp, 75), 1200);
  assert.ok(MS._nguon && /npcs\.txt/.test(MS._nguon));
});
await kiem("tiền quái thường theo EXP gốc × MoneyScale và hệ số server1", async () => {
  const r0 = Math.random; Math.random = () => 0;   // mọi lượt đều rơi, biên dưới
  try {
    const a = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, hit: Array.from({ length: 120 }, () => [11, 0, 0]), k: [[2, 11, 15, 0, 0, 1, 1]] });
    const b = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, hit: Array.from({ length: 120 }, () => [11, 0, 0]), k: [[2, 11, 15, 0, 0, 1, 1]] });
    assert.equal(b.j.tui.gold - a.j.tui.gold, 62, "Heo rừng khai15 chuẩn hóa14 theo region: EXP140 ×95% lấy133, ×50% lấy66, ×95% lấy62");
  } finally { Math.random = r0; }
});

await kiem("skills.json: MaxLevel chiêu 150 hạ theo PC (20, không phải 27)", async () => {
  const W = doc("../../assets/web/skill/skills.json");
  for (const id of ["1055", "1063", "1081", "1110", "1114"]) assert.equal(W.skills[id].max, 20, id);
});

await kiem("trang bị: tỉ lệ khớp bảng PC (bãi 319/quái 588 = 1,33%/con), khoá client hiểu, dòng xanh không trùng", async () => {
  const { roiTrangBi, tiLeTrangBi } = await import("../src/trangbi.js");
  assert.ok(Math.abs(tiLeTrangBi(319, "588") - 0.01329) < 0.0005, "tỉ lệ " + tiLeTrangBi(319, "588"));
  const r0 = Math.random; let sd = 7;
  Math.random = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);
  try {
    let n = 0, xanh = 0;
    for (let i = 0; i < 20000; i++) {
      const m = roiTrangBi(319, "588", 75);
      if (!m) continue;
      n++;
      assert.match(m.k, /^(meleeweapon|rangeweapon|armor|ring|amulet|boot|belt|helm|cuff|pendant):\d+$/);
      if (m.d) { xanh++; const ks = m.d.map((x) => x[0]); assert.equal(new Set(ks).size, ks.length, "trùng dòng: " + ks.join(",")); }
    }
    assert.ok(Math.abs(n / 20000 - 0.01329) < 0.004, "rơi " + n);
    assert.ok(xanh > 0, "không có món xanh");
  } finally { Math.random = r0; }
});

await kiem("nhịp: quái rơi trang bị XUỐNG ĐẤT (có d và m), nhặt mới vào túi — cấp quái bị kẹp = cấp nhân vật + 10", async () => {
  let roll = 0;
  const r0 = Math.random; Math.random = () => [1, 4].includes(++roll) ? 0.99 : 0;
  const laTb = (k) => /^(meleeweapon|rangeweapon|armor|ring|amulet|boot|belt|helm|cuff|pendant):/.test(k);
  try {
    // bãi 319 có cấp quái cố định 75 (maplist autoLevel): nhân vật phải ≥ cấp 55 (GH.nhip.chenhCapBai = 20) mới ăn EXP/đồ — kiểm phát hành 11/11
    const uu = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
    const hh = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uu.id).first()).data); hh.lvl = 60; delete hh.srv;
    hh.npcStates = { 441: { level: 1, value: 10, untilOnline: 3600 } };
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(hh), uu.id).run();
    const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 319, x: 1, y: 1 }, k: [K(319, 588, 75, 0, 4, 1, 1)] });
    assert.equal(r.status, 200);
    const dsTb = (r.j.dat || []).filter((d) => laTb(d.k));
    assert.ok(dsTb.length >= 1, "không có trang bị trên đất: " + JSON.stringify(r.j.dat));
    const m = dsTb[dsTb.length - 1];
    assert.equal(m.k, "meleeweapon:8", "cấp món theo quái75 (4..8), không lấy cấp EXP đã kẹp70 (4..7)");
    assert.equal(m.s, 0, "quái588 cố định hệKim theo nguồn, không cho client đổi hệ đồ bằng k[4]=4"); assert.equal(m.pcNative.version, 4); assert.equal(m.pcNative.luck, 10);
    assert.deepEqual(m.pcNative.levels, [8, 8, 8, 8]);
    assert.equal(m.n, 1); assert.equal(m.m, 70);          // 75 bị kẹp còn 60 + GH.nhip.vuotCapQuai(10)
    assert.ok(Array.isArray(m.d) && m.d.length >= 1, "thiếu dòng xanh");
    const r2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 319, x: 1, y: 1 }, nhat: [m.g] });
    const b = r2.j.tui.bag.find((x) => x.k === m.k && Array.isArray(x.d));
    assert.ok(b, "nhặt không vào túi: " + JSON.stringify(r2.j.tui.bag));
    assert.deepEqual(b.d, m.d); assert.equal(b.m, 70);
    assert.equal(b.s, m.s); assert.deepEqual(b.pcNative, m.pcNative, "giữ hệ và metadata native khi nhặt");
    const expired = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(uu.id).first()).data);
    const beforeExpiry = structuredClone(expired);
    expired.srv = { ...expired.srv, totalOnlineSeconds: 3600 }; await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(expired), uu.id).run(); roll = 0;
    const r3 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 319, x: 1, y: 1 }, k: [K(319, 588, 75, 0, 0, 1, 1)] });
    assert.ok(r3.j.dat.some((d) => d.pcNative?.luck === 0), "hết giờ online không còn cộng10vào bộ sinh đồ");
    assert.ok(r3.j.tui.npcOnlineSeconds >= 3600);
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(beforeExpiry), uu.id).run();
  } finally { Math.random = r0; }
});

await kiem("bán đồ cho NPC: giá PC × 25% (meleeweapon:1 = 100 -> 25), món ngoài bảng giữ 20", async () => {
  const { giaBan } = await import("../src/api/do.js");
  assert.equal(giaBan("meleeweapon:1"), 25);
  assert.equal(giaBan("armor:290"), 12500);   // PC 50.000
  assert.equal(giaBan("ms:206"), 20);          // Kỳ Trân Các: không có giá PC -> mức cũ
});

await kiem("monsters.json: võ công quái theo npcs.txt Skill1..4 + tầm nhìn VisionRadius (588 Bôn Lôi, 1026 Vượt ải)", async () => {
  const MON = doc("../../assets/data/monsters.json").mons;
  assert.deepEqual(MON["588"].sk, [153, 153, 153, 153]);
  assert.deepEqual(MON["1026"].sk, [339, 302, 353, 355]);
  assert.equal(MON["588"].nhin, 400);
  assert.equal(MON["1026"].nhin, 1800);
});

await kiem("hội thoại NPC: MỌI NPC có script trong mapnpcs đều có thoại (npcdialog + npc-them), không còn NPC câm", async () => {
  const MP = doc("../../assets/data/mapnpcs.json").maps, D = doc("../../assets/data/npcdialog.json").scripts, T = doc("../../assets/data/npc-them.json").scripts || {};
  const co = new Set([...Object.keys(D), ...Object.keys(T)]);
  const talk = []; for (const m of Object.values(MP)) for (const t of (m.talk || [])) if (t.script) talk.push(t);
  const thieu = [...new Set(talk.filter((t) => !co.has(t.script)).map((t) => t.script))];
  assert.deepEqual(thieu, [], "còn NPC câm: " + thieu.slice(0, 5).join(", "));
  // mỗi script phải mở được: có entry + node entry; node kiểu "say" thì phải có lời
  for (const [k, s] of Object.entries(T)) {
    const n = s.entry && s.nodes && s.nodes[s.entry];
    assert.ok(n, "script thiếu node entry: " + k);
    if (n.t === "say") assert.ok((n.text || []).length, "script thiếu lời: " + k);
  }
  assert.ok(talk.length >= 140, "số NPC có thoại " + talk.length);
});

await kiem("npcdialog.json: 5 NPC trước đây câm đã có hội thoại (Võ Lâm Truyền Nhân + 4 NPC Tống Kim)", async () => {
  const D = doc("../../assets/data/npcdialog.json"), MP = doc("../../assets/data/mapnpcs.json");
  const can = ["路人_武林盟传人.lua", "jin_signup.lua", "song_signup.lua", "jin_shop.lua", "song_shop.lua"];
  const tatCa = Object.values(MP.maps).flatMap((m) => m.talk || []);
  for (const ten of can) {
    const npc = tatCa.find((t) => String(t.script || "").endsWith(ten));
    assert.ok(npc, "không thấy NPC " + ten);
    const s = D.scripts[npc.script];
    assert.ok(s && s.nodes && s.nodes[s.entry], "thiếu hội thoại " + ten);
    assert.ok((s.nodes[s.entry].text || []).length > 0, "không có lời " + ten);
  }
});

await kiem("do-goc.json: yêu cầu + sát thương theo tệp PC (Triền thủ 61: Thân pháp 25, 1–1, −30% AR; ngựa 1: cấp 10)", async () => {
  const G = doc("../../assets/data/do-goc.json").items;
  const gia = (a, k) => { const x = (a || []).find((r) => r[0] === k); return x ? Number(x[1]) : 0; };
  assert.equal(gia(G["meleeweapon:61"].req, "requiredex"), 25);
  assert.deepEqual(G["meleeweapon:61"].dmg, [1, 1]);
  assert.equal(G["meleeweapon:61"].arPct, -30);
  assert.equal(gia(G["horse:1"].req, "requirelevel"), 10);
  assert.equal(gia(G["horse:2"].req, "requirelevel"), 10);
});

await kiem("ky-tran-cac.json: 16 mã món bảng rơi PC đã có định nghĩa; drops.json không còn mã lạ", async () => {
  const K = doc("../../assets/data/ky-tran-cac.json").items, D = doc("../../backend/src/drops.json");
  for (const k of ["ms:392", "ms:1499", "qk:417", "ms:197", "ms:198", "ms:147", "ms:154", "ms:5118", "ms:5126"]) {
    assert.ok(K[k] && K[k].n, "thiếu định nghĩa " + k);
  }
  let la = 0;
  for (const [z, B] of Object.entries(D)) {
    if (z.startsWith("_")) continue;
    for (const L of Object.values(B.m || {})) for (const [k] of L) if (!K[k]) la++;
  }
  assert.equal(la, 0, "còn mã món không có định nghĩa trong drops.json");
});

await kiem("thuoc.json: potion:16 (Tam Hoa Tán) hồi thể lực 50×20 = 1000, có trong cửa hàng 39; world.drink áp st", async () => {
  const T = doc("../../assets/data/thuoc.json");
  const p = T.items["potion:16"];
  assert.ok(p, "thiếu potion:16");
  assert.deepEqual(p.st, [50, 20]);
  assert.equal(p.st[0] * p.st[1], 1000);                 // đúng giới thiệu PC: hồi 1000 điểm thể lực
  assert.ok((T.shops["39"] || []).includes("potion:16"), "cửa hàng 39 chưa bày potion:16");
  const w = fs.readFileSync(new URL("../../src/game/world.js", import.meta.url), "utf8");
  assert.match(w, /if \(x\.st\) p\.potSt/);
  assert.match(w, /\["potSt", "st", "stMax"\]/);
});

await kiem("nhặt đồ trên đất: chỉ nhận món MÁY CHỦ đã tung (hero.dat); món lạ bị bỏ + cảnh báo", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const row = await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first();
  const h = JSON.parse(row.data);
  h.dat = [{ g: "g-1", k: "ms:206", n: 1 }];            // máy chủ đã tung 1 món xuống đất
  h.bag = (h.bag || []).filter((b) => b.k !== "ms:206");
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, nhat: ["g-1", "g-khong-co"] });
  assert.equal(r.status, 200);
  assert.equal(r.j.nhipBo.nhat, 1, "phải nhận đúng 1 món có trên đất");
  assert.equal(r.j.nhipBo.nhatLa, 1, "món lạ phải bị bỏ");
  assert.equal(r.j.tui.bag.find((b) => b.k === "ms:206").n, 1, "món nhặt phải vào túi");
  const sau = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  assert.deepEqual(sau.dat, [], "món đã nhặt phải rời khỏi danh sách trên đất");
});

await kiem("uống thuốc: máy chủ trừ đúng món trong túi nó giữ (2 chai), món không có thì bỏ qua", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const h = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  h.bag = (h.bag || []).filter((b) => b.u !== 777);
  h.bag.push({ u: 777, n: 3, k: "potion:1" });
  h.srv={...h.srv,mau:{hp:1,mp:1,t:Date.now()}};
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, uong: [[777, 2], [888, 1]] });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.nhipBo.uong, 2);
  assert.equal(r.j.tui.bag.find((b) => b.u === 777).n, 1, "uống 2 còn 1");
  // uống nốt 1 chai -> món rời túi (không còn n = 0)
  const r2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, uong: [[777, 5]] });
  assert.equal(r2.j.nhipBo.uong, 1);
  assert.equal(r2.j.tui.bag.find((b) => b.u === 777), undefined, "hết chai phải rời túi");
  // This fixture supplied health for drinking; later tests exercise first pulse initialization.
  const after=JSON.parse((await db.prepare('SELECT data FROM characters WHERE user_id = ? AND slot = 0').bind(u.id).first()).data);
  delete after.srv.mau;
  await db.prepare('UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0').bind(JSON.stringify(after),u.id).run();
});

await kiem("PvE: máy chủ tính ngân sách sát thương — kill quái 18.000 máu vượt ngân sách bị bỏ", async () => {
  const { GH } = await import("../src/gioihan.js");
  const { tinhChiso } = await import("../src/chiso.js");
  const c = tinhChiso(hero), tb = (c.dmg[0] + c.dmg[1]) / 2;
  const nganSach = tb * GH.pve.donMoiGiay * GH.pve.heSoChieu * (1 + GH.pve.dungSai) * GH.pve.giayNen;
  const duoc = Math.floor(nganSach / 18000);
  assert.ok(duoc >= 1 && duoc < 20, "ngân sách " + nganSach + " -> " + duoc);
  const k = () => K(2, 588, 15, 0, 0, 1, 1);
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, k: Array.from({ length: 20 }, k) });
  assert.equal(r.j.nhipBo.mau, 20 - duoc, `${20 - duoc} kill vượt ngân sách phải bị bỏ`);
  assert.ok(r.j.tui.exp > 0);
});

await kiem("PvE: client khai máu quái 1 (thay vì 162 theo bảng máy chủ) thì kill bị bỏ", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const expCua = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data).exp || 0;
  const e0 = await expCua();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, k: [[2, 11, 15, 0, 0, 1, 1, 0, 1]] });
  assert.equal(r.j.nhipBo.mau, 1);
  assert.equal(await expCua(), e0, "kill bị bỏ thì không có EXP");
  // khai đúng máu (162) thì nhận
  const r2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, k: [[2, 11, 15, 0, 0, 1, 1, 0, 162, 162, 0, 0]] });
  assert.equal(r2.j.nhipBo.mau, 0);
  assert.ok(await expCua() > e0, "khai đúng máu thì được EXP");
});

await kiem("mua ở cửa hàng NPC: máy chủ lấy giá PC (potion:1 = 50), trừ lượng, cộng túi; món ngoài bảng 409; đứng xa thì 409", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const shop = doc('../src/cua-hang-vi-tri.json').sites.find(s=>s.shop===99);
  // đứng xa cửa hàng -> từ chối
  // G1: khoảng cách lấy theo vị trí MÁY CHỦ giữ (srv.vt) — đặt cả viTri (client) và srv.vt (máy chủ)
  let hXa = await lay(); hXa.viTri = { z: 2, x: 1, y: 1 }; hXa.srv = { ...(hXa.srv || {}), vt: { z: 2, x: 1, y: 1, t: Date.now() } };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(hXa), u.id).run();
  assert.equal((await goi("a", "POST", "/api/do", { o: 0, act: "mua", k: "potion:1", n: 1 })).status, 409, "đứng xa phải bị từ chối");
  // đứng tại NPC bán hàng
  let h = await lay(); h.viTri = { z: shop.bai, x: shop.x, y: shop.y }; h.srv = { ...(h.srv || {}), vt: { z: shop.bai, x: shop.x, y: shop.y, t: Date.now() } };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const truoc = await lay();
  const r = await goi("a", "POST", "/api/do", { o: 0, act: "mua", k: "potion:1", n: 2, shop:99 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.nv.gold, (truoc.gold || 0) - 100, "2 × 50 lượng");
  const count=h=>h.bag.filter(b=>b.k==='potion:1').reduce((n,b)=>n+b.n,0);
  assert.equal(count(r.j.nv)-count(truoc),2,'Sale99 noStack vẫn mua đủ2 chai');
  const x = await goi("a", "POST", "/api/do", { o: 0, act: "mua", k: "ms:206", n: 1 });
  assert.equal(x.status, 409);
  assert.equal((await lay()).gold, r.j.nv.gold, "mua hỏng không trừ lượng");
});

await kiem("mua: chỉ món PC bán (hang-ban.json); thuốc PC không bán / ngựa ngoài cửa hàng PC / món lạ → 409, không trừ lượng", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const HB = (await import("../src/hang-ban.json")).default, shop = doc('../src/cua-hang-vi-tri.json').sites.find(s=>s.shop===46);
  let h = await lay(); h.viTri = { z: shop.bai, x: shop.x, y: shop.y }; h.srv = { ...(h.srv || {}), vt: { z: shop.bai, x: shop.x, y: shop.y, t: Date.now() } }; h.gold = 5000000;
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const ngoai = ["potion:3", "potion:4", "horse:1", "horse:2", "townportal:1", "horse:999"].filter((k) => !HB.tatCa.includes(k));
  assert.ok(ngoai.length >= 4, "danh sách thử: " + ngoai);
  for (const k of ngoai) assert.equal((await goi("a", "POST", "/api/do", { o: 0, act: "mua", k, n: 1 })).status, 409, k);
  assert.equal((await lay()).gold, 5000000, "mua hỏng không trừ lượng");
  const offer=doc('../src/cua-hang-nguon.json').shops['46'].items[0],trongPc=offer.k;
  const r = await goi("a", "POST", "/api/do", { o: 0, act: "mua", k: trongPc, n: 1,shop:46,goods:offer.goods });
  assert.equal(r.status, 200, trongPc + " " + JSON.stringify(r.j));
});

await kiem("lưu nhân vật: attr vượt điểm / chiêu lạ / điểm Tống Kim tự thêm — máy chủ giữ bản DB + cảnh báo; attr hợp lệ vẫn nhận", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const truoc = await lay();
  // hợp lệ: cấp 15 -> 5 × 14 = 70 điểm, cộng 10 vẫn trong mức
  const ok = await goi("a", "PUT", "/api/nv/0", { hero: { ...truoc, last: Date.now(), attr: { str: 10, dex: 0, vit: 0, eng: 0 } } });
  assert.equal(ok.status, 200);
  assert.equal((await lay()).attr.str, 10, "attr hợp lệ phải được nhận");
  // số ảo: attr 9999, chiêu không có trong skills.json, điểm Tống Kim tự thêm
  const sauOk = await lay();
  const xau = { ...sauOk, last: Date.now(), attr: { str: 9999, dex: 0, vit: 0, eng: 0 }, skills: { 99999: 20 }, diemTk: 999999 };
  const r = await goi("a", "PUT", "/api/nv/0", { hero: xau });
  assert.equal(r.status, 200);
  const sau = await lay();
  assert.deepEqual(sau.attr, sauOk.attr, "attr ảo phải bị trả lại");
  assert.deepEqual(sau.skills, sauOk.skills, "chiêu lạ phải bị trả lại");
  assert.equal(Number(sau.diemTk) || 0, Number(sauOk.diemTk) || 0, "điểm Tống Kim do máy chủ giữ");
  const cb = await db.prepare("SELECT loai FROM canh_bao WHERE ten = 'chuanhoa1' AND loai = 'nv-so-ao'").first();
  assert.ok(cb, "thiếu cảnh báo nv-so-ao");
});

await kiem("chiêu chưa học: nhịp báo luyen của chiêu lạ -> nhipBo.chieuLa; chiêu đã học -> 0", async () => {
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, luyen: [[99999, 3]] });
  assert.equal(r.j.nhipBo.chieuLa, 1);
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const h = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  h.skills = { 1055: 1 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, luyen: [[1055, 3]] });
  assert.equal(r2.j.nhipBo.chieuLa, 0);
});

await kiem("di chuyển: nhảy quá ngân sách bị kéo về mốc cũ, đi 50 px hợp lệ", async () => {
  { // Mốc hợp lệ của zone 2 là (2050,750); đặt sẵn cách đây 300 ms => ngân sách ~760 px.
    const u0 = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
    const h0 = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u0.id).first()).data);
    h0.viTri = { z: 2, x: 2050, y: 750 };
    h0.srv = { ...(h0.srv || {}), vt: { z: 2, x: 2050, y: 750, c: 0, t: Date.now() - 300, credit: 0 } };
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h0), u0.id).run();
  }
  const b1 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 2050, y: 750 }, luyen: [[1055, 1]] });
  assert.equal(b1.j.nhipBo.vt, null, "đứng yên tại mốc hợp lệ -> không kéo");
  const b2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 2680, y: 2680 }, luyen: [[1055, 1]] });
  assert.ok(b2.j.nhipBo.vt, "nhảy quá ngân sách phải bị kéo về");
  assert.equal(b2.j.nhipBo.vt.x, 2050, "kéo về đúng mốc cũ: " + JSON.stringify(b2.j.nhipBo.vt));
  assert.equal(b2.j.nhipBo.vt.y, 750);
  const b3 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 2050, y: 800 }, luyen: [[1055, 1]] });
  assert.equal(b3.j.nhipBo.vt, null, "đi 50 px phải hợp lệ");
});

await kiem("vứt đồ xuống đất: món rời túi, trả `vut` (mã g) cho client vẽ; món lạ vẫn 409", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const truoc = await lay();
  const mon = (truoc.bag || []).find((b) => (Number(b.n) || 0) > 0);
  assert.ok(mon, "túi rỗng, không kiểm được");
  const r = await goi("a", "POST", "/api/do", { o: 0, act: "dat", u: mon.u, x: 120, y: 80, z: 2 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.ok(r.j.vut && /^u/.test(r.j.vut.g), "thiếu mã món trên đất: " + JSON.stringify(r.j.vut));
  assert.equal(r.j.vut.x, 120); assert.equal(r.j.vut.y, 80); assert.equal(r.j.vut.z, 2);
  const sau = await lay();
  const con = (sau.bag || []).find((b) => Number(b.u) === Number(mon.u));
  assert.equal(Number(con ? con.n : 0), Number(mon.n) - 1, "phải rời túi 1 món");
  assert.equal((await goi("a", "POST", "/api/do", { o: 0, act: "dat", u: 987654321, x: 1, y: 1 })).status, 409);
});

await kiem("máu/nội lực: máy chủ giữ mốc, chặn hồi ảo (2%/giây); hồi trong mức thì không sửa", async () => {
  const n1 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 10, mp: 10, luyen: [[1055, 1]] });
  assert.equal(n1.j.nhipBo.hp, null, "nhịp đầu chỉ ghi mốc");
  const n2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 100, mp: 100, luyen: [[1055, 1]] });
  assert.ok(n2.j.nhipBo.hp, "hồi 90% trong 1 nhịp phải bị chặn");
  assert.ok(n2.j.nhipBo.hp.hp < n2.j.nhipBo.hp.hpMax * 0.2, "máu bị kẹp: " + JSON.stringify(n2.j.nhipBo.hp));
  const n3 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 10, mp: 10, luyen: [[1055, 1]] });
  assert.equal(n3.j.nhipBo.hp, null, "gần mốc thì không bị sửa");
});

await kiem("uống thuốc hồi máu: máy chủ cộng theo bảng thuốc (potion:1 = 10×10), trả máu mới cho client", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay();
  h.bag = (h.bag || []).filter((b) => b.k !== "potion:1");
  h.bag.push({ u: 4321, n: 1, k: "potion:1" });
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const b1 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 10, mp: 10 });
  assert.equal(b1.j.nhipBo.hp, null, "ghi mốc máu 10%");
  const b2 = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 10, mp: 10, uong: [[4321, 1]] });
  assert.equal(b2.j.nhipBo.uong, 1);
  assert.ok(b2.j.nhipBo.hp && b2.j.nhipBo.hp.hp > b2.j.nhipBo.hp.hpMax * 0.12, "máu phải tăng sau khi uống: " + JSON.stringify(b2.j.nhipBo.hp));
  assert.equal(b2.j.tui.bag.find((b) => b.u === 4321), undefined, "hết chai phải rời túi");
});

await kiem("quái chung: chỉ biên nhận lưu bền được cộng EXP, không tin qcKq lặp", async () => {
  // phòng giả trả qcKq để kiểm phần cộng EXP ở worker
  const env2 = { ...env, PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response(JSON.stringify({ ai: [], tin: [], tinId: 0, online: 1, qcKq: { kn: 700, tin: ["x"] } })) }) } };
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const {roomRewardSchema}=await import('../src/room-rewards.js');await roomRewardSchema(db);
  await db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,?,0,(SELECT id FROM characters WHERE user_id=? AND slot=0),?,?,?)').bind('normalization-fixture',u.id,u.id,2,700,JSON.stringify({kind:'qcKq',tin:['x']})).run();
  const truoc = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const res = await mod.default.fetch(new Request("https://t/api/nhip", { method: "POST", headers: { "Content-Type": "application/json", Cookie: jar.a }, body: JSON.stringify({ o: 0, s: { z: 2, x: 1, y: 1 }, hp: 50, mp: 50 }) }), env2);
  const j = await res.json();
  assert.equal(j.qcKq.kn, 700);
  const sau = JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const tang = (Number(sau.exp) || 0) - (Number(truoc.exp) || 0) + (Number(sau.lvl) > Number(truoc.lvl) ? EXP_TABLE[Number(truoc.lvl) - 1] : 0);
  assert.ok(Math.abs(tang - 700) < 5, `EXP phải tăng ~700, thực ${tang}`);
});

await kiem("lưu nhân vật: `start`/`series` do máy chủ giữ; pts/skPts tính lại từ cấp (client không tự đặt)", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const truoc = await lay();
  const r = await goi("a", "PUT", "/api/nv/0", { hero: { ...truoc, last: Date.now(), start: { str: 9999, dex: 9999, vit: 9999, eng: 9999 }, series: 4, pts: 999999, skPts: 999999 } });
  assert.equal(r.status, 200);
  const sau = await lay();
  assert.deepEqual(sau.start, truoc.start, "start phải giữ bản DB");
  assert.equal(sau.series, truoc.series, "series phải giữ bản DB");
  const lvl = Math.max(1, Number(sau.lvl) || 1);
  assert.ok(Number(sau.pts) <= 5 * (lvl - 1) + Math.max(0, Number(sau.tiemNangThem) || 0), "pts=" + sau.pts);
  assert.ok(Number(sau.skPts) <= (lvl - 1) + Math.max(0, Number(sau.mt) || 0), "skPts=" + sau.skPts);
});

await kiem("vòng sáng / báo chết: chiêu chưa học -> cảnh báo; báo chết khi máu máy chủ còn -> cảnh báo", async () => {
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, vs: [[2222, 1], [1055, 3]], chet: 1 });
  assert.equal(r.j.nhipBo.buffLa, 1, "chỉ chiêu 2222 là lạ");
  const cb = await db.prepare("SELECT loai FROM canh_bao WHERE ten = 'chuanhoa1' AND loai IN ('buff-la','chet-ao')").all();
  const loai = new Set((cb.results || []).map((x) => x.loai));
  assert.ok(loai.has("buff-la"), "thiếu cảnh báo buff-la");
  assert.ok(loai.has("chet-ao"), "thiếu cảnh báo chet-ao");
});

await kiem("nâng chiêu do máy chủ: 240 lần trúng -> +1 cấp (GH.luyen.soLan), trả skills/skPts trong nhịp", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay();
  h.lvl = 30; h.mt = 5; h.skills = { 4: 1 }; h.skMin = {}; delete h.srv;
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, luyen: [[4, 240]] });
  assert.ok(r.j.nhipBo.luyen >= 1, "phải lên cấp chiêu: " + JSON.stringify(r.j.nhipBo));
  assert.equal(r.j.nhipBo.skills["4"], 2);
  assert.equal(Number(r.j.nhipBo.skPts), 32, "còn 32 điểm (1×(30−1) + mt 5 − 2 đã dùng)");
  const sau = await lay();
  assert.equal(sau.skills["4"], 2, "DB phải lưu cấp mới");
});

await kiem("nâng chiêu bằng điểm: `act:\"nang\"` tăng 1 cấp và trừ điểm; quá trần / thiếu điểm bị từ chối", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay();
  h.lvl = 40; h.mt = 0; h.skills = { 4: 1 }; h.skMin = {}; delete h.srv;
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/do", { o: 0, act: "nang", k: 4 });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  assert.equal(r.j.nv.skills["4"], 2, "phải lên cấp 2");
  assert.equal(Number(r.j.nv.skPts), 37, "39 điểm − 2 đã dùng");
  // chiêu 1055 cần cấp 150 -> nhân vật cấp 40 không nâng được
  const x = await goi("a", "POST", "/api/do", { o: 0, act: "nang", k: 1055 });
  assert.equal(x.status, 409);
});

await kiem("client không còn tự đặt cấp chiêu: PUT gửi skills khác DB bị giữ nguyên; sách mới học thì nhận cấp 1", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const truoc = await lay();
  const r = await goi("a", "PUT", "/api/nv/0", { hero: { ...truoc, last: Date.now(), skills: { 4: 9, 6: 5 }, books: [6] } });
  assert.equal(r.status, 200);
  const sau = await lay();
  assert.equal(sau.skills["4"], 2, "cấp 4 phải giữ nguyên (không nhận 9)");
  assert.ok(!sau.skills["6"], "books do client gửi KHÔNG còn mở chiêu (books do máy chủ giữ — kiểm phát hành 11/11)");
  // books nằm sẵn trong DB (quản trị/API sách) thì lần lưu kế tiếp mở chiêu cấp 1, không cho cấp 5
  const t2 = await lay(); t2.books = [6]; delete t2.srv;
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(t2), u.id).run();
  await goi("a", "PUT", "/api/nv/0", { hero: { ...t2, last: Date.now(), skills: { 4: 9, 6: 5 } } });
  const s2 = await lay();
  assert.ok(s2.skills["6"] >= 1, "sách trong DB phải mở chiêu cấp 1"); assert.ok(s2.skills["6"] <= 1, "sách không cho nhận cấp 5");
});

await kiem("chết/hồi sinh: máu 0 -> phạt EXP một lần; client s��ng lại (về thành) thì máy chủ nhận ngay (không giam)", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay();
  h.lvl = 40; h.exp = 100000; delete h.srv;
  h.npcStates = { 441: { level: 1, value: 10, untilOnline: 3600 } };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, hp: 20, mp: 20 });     // ghi mốc
  let phat = null, d = null;
  for (let i = 0; i < 15 && !phat; i++) {                                         // mỗi nhịp chỉ mất tối đa 35%/giây
    d = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 1, y: 1 }, hp: 0, mp: 20 });
    if (d.j.nhipBo.phat) phat = d.j.nhipBo.phat;
  }
  assert.ok(phat && phat.exp > 0, "phải phạt EXP: " + JSON.stringify(d.j.nhipBo));
  const sauChet = await lay();
  assert.ok(Number(sauChet.exp) < 100000, "EXP phải giảm");
  assert.ok(sauChet.srv.chet, "phải ghi trạng thái chết");
  // hồi sinh: client về thành báo máu > 0 -> nhận ngay, xoá trạng thái chết, trả máu cho client
  const rv = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 11, x: 1, y: 1 }, hp: 100, mp: 100, chet: 1 });
  const h3 = await lay();
  assert.ok(!h3.srv.chet, "hồi sinh phải xoá trạng thái chết (không giam 3 phút)");
  assert.equal(h3.npcStates[441], undefined, "441 bị xóa khi hồi sinh như ClearStateSkillEffect native");
  assert.ok(h3.srv.mau.hp > 0, "máu phải > 0 sau hồi sinh");
  assert.ok(rv.j.nhipBo.hp && rv.j.nhipBo.hp.hp > 0, "phải trả máu cho client: " + JSON.stringify(rv.j.nhipBo.hp));
});

await kiem("client nâng chiêu qua máy chủ: windows.js gọi act:\"nang\", không tự tăng cấp chiêu; bùa `bl` kiểm chiêu đã học", async () => {
  const w = fs.readFileSync(new URL("../../src/game/windows.js", import.meta.url), "utf8");
  assert.match(w, /act: "nang", k: id/, "client chưa gọi act nang");
  assert.ok(!/h\.skills\[id\]\s*=\s*lv \+ 1/.test(w), "client vẫn tự tăng cấp chiêu");
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, bl: [9999, "potion:1"] });
  assert.equal(r.j.nhipBo.buaLa, 1, "chỉ mã số 9999 là bùa lạ: " + JSON.stringify(r.j.nhipBo));
});

await kiem("đánh quái vẫn có EXP khi nhịp không khai bãi: lấy bãi đã lưu của nhân vật", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay(); h.viTri = { z: 2, x: 100, y: 100 }; h.lvl = 20; h.exp = 0;
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { x: 100, y: 100 }, hp: 50, mp: 50, k: [K(2, 11, 15, 0, 0, 100, 100)] });
  assert.equal(r.j.nhipBo.bai, 0, "không được bỏ kill khi nhịp thiếu vị trí");
  assert.ok(r.j.tui.exp > 0, "phải có EXP: " + JSON.stringify(r.j.tui));
});

await kiem("EXP mỗi kill đúng bảng PC: need(cấp quái) / killCanThiet(cấp quái), không phụ thuộc cấp nhân vật", async () => {
  const { killCanThiet, GH } = await import("../src/gioihan.js");
  const EXP_TABLE = (await import("../src/exp-table.json")).default;
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay(); h.lvl = 20; h.exp = 0; h.viTri = { z: 2, x: 100, y: 100 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, k: [K(2, 11, 20, 0, 1, 100, 100)] });
  const mong = Math.max(1, Math.round(EXP_TABLE[18] / killCanThiet(19))); // Heo rừng nguồn tối đa19.
  assert.equal(r.j.tui.exp, mong, `EXP phải = ${mong}`);
  assert.ok(GH.exp.killNen > 0 && GH.exp.killMoiCap > 0);
});

await kiem("map 19 cấp 25: EXP không đổi khi client khai cấp quái ngoài khoảng map", async () => {
  const { killCanThiet } = await import("../src/gioihan.js");
  const EXP = doc("../src/exp-table.json");
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  try {
    for (const claimed of [1, 25, 100]) {
      const h = JSON.parse(original);
      h.lvl = 30; h.exp = 0; delete h.srv;
      h.viTri = { z: 19, x: 100, y: 100 };
      await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
      const r = await goi("a", "POST", "/api/nhip", { o: 0, s: h.viTri, k: [[19, 11, claimed, 0, 0, 100, 100, 0, 0, 336, 0, 0]] });
      assert.equal(r.status, 200);
      assert.equal(r.j.nhipBo.mau, 0, "kill cần được nhận để kiểm thưởng");
      assert.equal(r.j.tui.exp, Math.max(1, Math.round(EXP[24] / killCanThiet(25))), `cấp khai ${claimed}`);
    }
  } finally {
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run();
  }
});

await kiem('Linh Miêu Hoa Sơn: cấp khai1/15/199 đều chuẩn hóa15; máu giả1 bị bỏ',async()=>{
 const {killCanThiet}=await import('../src/gioihan.js'),EXP=doc('../src/exp-table.json');
 const uid=(await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first()).id;
 const original=(await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data;
 try{
  for(const claimed of [1,15,199]){
   const h=JSON.parse(original);h.lvl=30;h.exp=0;delete h.srv;h.viTri={z:2,x:100,y:100};
   await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
   const r=await goi('a','POST','/api/nhip',{o:0,s:h.viTri,hit:Array.from({length:300},()=>[34,0,0]),k:[[2,34,claimed,0,2,100,100]]});
   assert.equal(r.status,200);assert.equal(r.j.nhipBo.mau,0);assert.equal(r.j.tui.exp,Math.max(1,Math.round(EXP[14]/killCanThiet(15))));
  }
  const h=JSON.parse(original);h.lvl=30;h.exp=0;delete h.srv;h.viTri={z:2,x:100,y:100};
  await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
  const r=await goi('a','POST','/api/nhip',{o:0,s:h.viTri,k:[[2,34,1,0,2,100,100,0,1]]});
  assert.equal(r.status,200);assert.equal(r.j.nhipBo.mau,1);assert.equal(r.j.tui.exp,0);
 }finally{await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(original,uid).run();}
});

await kiem('Cặp cấp/hệ nguồn: Tuyết Báo chỉ Mộc/Thủy, Linh Miêu15 chỉ hệ2; sai cặp không nhận EXP/tiền',async()=>{
 const uid=(await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first()).id;
 const original=(await db.prepare('SELECT data FROM characters WHERE user_id=? AND slot=0').bind(uid).first()).data;
 try{
  for(const[zone,tpl,lv,se,valid]of [[145,3,31,0,false],[145,3,31,3,false],[145,3,31,4,false],[145,3,31,1,true],[145,3,31,2,true],[2,34,15,0,false],[2,34,15,2,true],[2,34,15,2.5,false]]){
   const h=JSON.parse(original);h.lvl=40;h.exp=0;h.gold=1234;delete h.srv;h.viTri={z:zone,x:100,y:100};
   await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(JSON.stringify(h),uid).run();
   const r=await goi('a','POST','/api/nhip',{o:0,s:h.viTri,hit:Array.from({length:300},()=>[tpl,0,0]),k:[[zone,tpl,lv,0,se,100,100]]});
   assert.equal(r.status,200);assert.equal(r.j.nhipBo.bai,valid?0:1);
   if(valid){assert.equal(r.j.nhipBo.mau,0);assert.ok(r.j.tui.exp>0);}
   else{assert.equal(r.j.tui.exp,0);assert.equal(r.j.tui.gold,1234);assert.ok(!r.j.dat?.length);}
  }
 }finally{await db.prepare('UPDATE characters SET data=? WHERE user_id=? AND slot=0').bind(original,uid).run();}
});

await kiem("bãi thiếu dữ liệu điểm đặt quái: client sinh 48 điểm quanh chỗ vào (không còn bãi trống)", async () => {
  const w = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
  assert.match(w, /Array\.isArray\(zone\.at\)/, "thiếu fallback điểm quái");
  assert.match(w, /i < 48/, "thiếu vòng sinh điểm");
});

await kiem("lên cấp khi đủ EXP: kill làm đầy thanh -> +1 cấp, EXP dư giữ lại", async () => {
  const { killCanThiet } = await import("../src/gioihan.js");
  const EXP_TABLE = (await import("../src/exp-table.json")).default;
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay();
  h.lvl = 20; h.exp = EXP_TABLE[19] - 1; h.viTri = { z: 2, x: 100, y: 100 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, k: [K(2, 11, 20, 0, 1, 100, 100)] });
  assert.equal(r.j.tui.lvl, 21, "phải lên cấp 21: " + JSON.stringify(r.j.tui));
  const mong = Math.max(1, Math.round(EXP_TABLE[18] / killCanThiet(19)));
  assert.equal(r.j.tui.exp, mong - 1, "EXP dư phải giữ lại");
});

await kiem("uống thuốc khi máu đầy: không vượt máu tối đa, vẫn trừ chai", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay();
  h.bag = (h.bag || []).filter((b) => b.k !== "potion:1");
  h.bag.push({ u: 5555, n: 1, k: "potion:1" });
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 100, mp: 100 });   // ghi mốc đầy máu
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 100, mp: 100, uong: [[5555, 1]] });
  assert.equal(r.j.nhipBo.uong, 1, "phải uống được chai");
  assert.ok(r.j.nhipBo.hp.hp <= r.j.nhipBo.hp.hpMax, "máu không vượt tối đa");
  assert.equal(r.j.nhipBo.hp.hp, r.j.nhipBo.hp.hpMax, "đang đầy thì vẫn đầy");
});

await kiem("hook kiểm thử hồi sinh: chỉ bật khi ?test=1 và gọi đúng nút OK hộp trọng thương", async () => {
  const w = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
  assert.match(w, /if \(\/\[\?&\]test=1\\b\/\.test\(location\.search\)\) window\.__hoiSinh = \(\) => go\(\);/, "thiếu hook __hoiSinh gated ?test=1");
  assert.match(w, /function deathBox\(town\)/, "thiếu deathBox");
});

await kiem("PvE sát thương do máy chủ tính: khai thiếu máu hoặc khai khống thì bỏ kill, khai đúng thì nhận", async () => {
  const { mauQuai } = await import("../src/mobhp.js");
  const hp = mauQuai(11, 1, 19);
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay(); h.lvl = 20; h.exp = 0; h.viTri = { z: 2, x: 100, y: 100 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const k = (dmg) => [[2, 11, 20, 0, 1, 100, 100, 0, hp, dmg, 0, 0]];
  const a = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, k: k(Math.round(hp * 0.2)) });
  assert.equal(a.j.nhipBo.mau, 1, "khai thiếu sát thương phải bị bỏ");
  assert.equal(a.j.tui.exp, 0, "bỏ kill thì không EXP");
  const b = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, k: k(hp * 10) });
  assert.equal(b.j.nhipBo.mau, 1, "khai khống phải bị bỏ");
  const c = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, k: k(hp) });
  assert.equal(c.j.nhipBo.mau, 0, "khai đúng phải nhận");
  assert.ok(c.j.tui.exp > 0, "phải có EXP");
});

await kiem("PvE máy chủ cộng dồn từng đòn: chưa đủ sát thương thì bỏ kill, đủ thì nhận", async () => {
  const { mauQuai } = await import("../src/mobhp.js");
  const hp = mauQuai(11, 1, 19);
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay(); h.lvl = 20; h.exp = 0; delete h.srv; h.viTri = { z: 2, x: 100, y: 100 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const hit = (n) => Array.from({ length: n }, () => [11, 0, 0]);
  const a = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, hit: hit(2), k: [[2, 11, 20, 0, 1, 100, 100, 0, hp]] });
  assert.equal(a.j.nhipBo.mau, 1, "2 đòn chưa đủ máu -> bỏ kill");
  assert.equal(a.j.tui.exp, 0);
  const b = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, hit: hit(40), k: [[2, 11, 20, 0, 1, 100, 100, 0, hp]] });
  assert.equal(b.j.nhipBo.mau, 0, "đủ sát thương máy chủ cộng -> nhận kill");
  assert.ok(b.j.tui.exp > 0, "phải có EXP");
});

await kiem("bùa/vòng sáng chiêu chưa học bị BỎ khỏi bản phát cho người khác (không chỉ cảnh báo)", async () => {
  let nhan = null;
  const env3 = { ...env, PHONG: { idFromName: (n) => n, get: () => ({ fetch: async (u, init) => { try { nhan = JSON.parse(init.body); } catch {} return new Response("{}"); } }) } };
  const res = await mod.default.fetch(new Request("https://t/api/nhip", { method: "POST", headers: { "Content-Type": "application/json", Cookie: jar.a }, body: JSON.stringify({ o: 0, s: { z: 2, x: 1, y: 1, vs: [[9999, 1], [4, 1]], bl: [9999, "potion:1"] }, hp: 50, mp: 50 }) }), env3);
  await res.json();
  assert.ok(nhan && nhan.s && Array.isArray(nhan.s.vs), "không bắt được body gửi phòng");
  assert.deepEqual(nhan.s.vs.map((x) => x[0]), [4], "chỉ giữ vòng sáng của chiêu đã học");
  assert.deepEqual(nhan.s.bl, ["potion:1"], "bỏ bùa mã số chưa học, giữ mã chuỗi");
});

await kiem("nhịp khai bãi0 không được dùng kill để tự chuyển sang bãi2 nhận thưởng", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay(); h.lvl = 20; h.exp = 0; h.viTri = { z: 0, x: 100, y: 100 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const r = await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 0, x: 100, y: 100 }, hp: 50, mp: 50, k: [K(2, 11, 20, 0, 1, 100, 100)] });
  assert.equal(r.j.nhipBo.bai, 1, "kill bãi2 khác bãi0 phải bị từ chối");
  assert.equal(r.j.tui.exp, 0, "kill sai bãi không được cấp EXP");
});

await kiem("bùa/vòng sáng không làm tăng sát thương máy chủ tính: cùng chiso, có buff vs hay không đều như nhau", async () => {
  const { satThuongPvp } = await import("../src/pvp.js");
  const base = { ten: "X", chiso: { dmg: [1000, 2000] }, skills: { 4: 5 } };
  const a = satThuongPvp({ ...base }, "", 0);
  const b = satThuongPvp({ ...base, buffs: { 4: 3 }, vs: [[4, 5]] }, "", 0);
  const c = satThuongPvp({ ...base, vs: [[4, 5]], bl: [4] }, "4", 0);
  assert.equal(a, 1500, "đòn thường = trung bình dmg");
  assert.equal(b, a, "buff không được làm tăng sát thương (máy chủ không mô hình buff)");
  assert.equal(c, Math.round(1500 * 2.5), "chiêu đã học dùng hệ số chiêu");
});

await kiem("nhiệm vụ ngày: đánh đủ số quái -> nhận EXP đúng 1 lần/ngày; chưa đủ thì từ chối", async () => {
  const { GH } = await import("../src/gioihan.js");
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const lay = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const h = await lay(); h.lvl = 20; h.exp = 0; delete h.nvDaily; h.viTri = { z: 2, x: 100, y: 100 };
  await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const g0 = await goi("a", "GET", "/api/nhiem-vu?o=0");
  assert.equal(g0.j.nv.dem, 0, "đầu ngày dem = 0");
  assert.equal(g0.j.nv.can, GH.nv.can);
  const chua = await goi("a", "POST", "/api/nhiem-vu?o=0", { viec: "nhan" });
  assert.equal(chua.status, 409, "chưa đủ quái phải từ chối");
  // đánh đủ can quái thường
  const ks = Array.from({ length: GH.nv.can }, () => K(2, 11, 20, 0, 1, 100, 100));
  await goi("a", "POST", "/api/nhip", { o: 0, s: { z: 2, x: 100, y: 100 }, hp: 50, mp: 50, k: ks });
  const g1 = await goi("a", "GET", "/api/nhiem-vu?o=0");
  assert.ok(g1.j.nv.dem >= GH.nv.can, "tiến độ phải đủ: " + JSON.stringify(g1.j.nv));
  const nhan = await goi("a", "POST", "/api/nhiem-vu?o=0", { viec: "nhan" });
  assert.equal(nhan.status, 200, JSON.stringify(nhan.j));
  assert.ok(nhan.j.hero.exp > 0, "phải được EXP");
  const lai = await goi("a", "POST", "/api/nhiem-vu?o=0", { viec: "nhan" });
  assert.equal(lai.status, 409, "mỗi ngày chỉ nhận 1 lần");
});

await kiem("bãi 37 Biện Kinh là THÀNH (kind 'thành') nên 0 quái là đúng PC; bãi luyện thiếu zone.m thì lấy mẫu quái từ mapnpcs", async () => {
  const M = doc("../../assets/web/map/map.json");
  const z37 = (M.zones || []).find((x) => Number(x.id) === 37);
  assert.ok(z37, "thiếu zone 37");
  assert.equal(z37.kind, "thành", "Biện Kinh phải là thành (PC: thành không có quái đồng)");
  const w = fs.readFileSync(new URL("../../src/game/main.js", import.meta.url), "utf8");
  assert.match(w, /if \(L && L\.mobs && L\.mobs\.length && \(!zone\.m \|\| !zone\.m\.length\)\) zone\.m = /, "thiếu suy zone.m từ mapnpcs cho bãi luyện");
  assert.match(w, /i < 48/, "thiếu fallback điểm đặt quái");
});

await kiem("Thịt tươi: nhặt tăng task1065, tiêu món; replay và PUT không giả tiến độ", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  try {
    const h = JSON.parse(original); h.taskPc = { 1000: 10, 1065: 0 }; delete h.srv;
    h.viTri = { z: 2, x: 100, y: 100 };
    h.dat = [1, 2, 3].map((i) => ({ g: `meat${i}`, k: "ms:392", n: 1, z: 2, x: 100, y: 100, t: Date.now() }));
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
    const ids = h.dat.map((d) => d.g);
    const r = await goi("a", "POST", "/api/nhip", { o: 0, s: h.viTri, nhat: [...ids, ids[0]] });
    assert.equal(r.status, 200);
    assert.equal(r.j.tui.taskPc[1065], 3);
    assert.equal(r.j.nhipBo.nhat, 3);
    let after = await read();
    assert.deepEqual(after.bag, h.bag, "thịt được tiêu bởi PickUp, không thêm túi");
    assert.equal(after.dat.length, 0);
    await goi("a", "POST", "/api/nhip", { o: 0, s: h.viTri, nhat: ids });
    assert.equal((await read()).taskPc[1065], 3);
    const forged = { ...(await read()), taskPc: { 1000: 1000, 1065: 99999 } };
    assert.equal((await goi("a", "PUT", "/api/nv/0", { hero: forged })).status, 200);
    assert.deepEqual((await read()).taskPc, { 1000: 10, 1065: 3 });
  } finally {
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run();
  }
});

await kiem("Sơ nhập: nhận Long Ngũ, giao3 thịt cho Võ sư, học võ và trả Long Ngũ đúng một lần", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const call = async (npc, viec, buoc) => goi("a", "POST", "/api/so-nhap", { o: 0, npc, viec, buoc: buoc ?? (Number((await read()).taskPc?.[1000]) || 0) });
  try {
    const h = JSON.parse(original); h.lvl = 1; h.exp = 0; h.series = 0; h.skills = {}; h.skMin = {};
    h.taskPc = {}; delete h.srv; h.viTri = { z: 53, x: 100, y: 100 }; h.dat = [];
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
    assert.equal((await call("vosu", "tra")).status, 409);
    assert.equal((await call("longngu", "nhan")).status, 200);
    assert.equal((await read()).taskPc[1000], 10);
    for (const npc of ["duocsi", "theren", "taphoa"]) {
      const menu = await goi("a", "POST", "/api/so-nhap", { o: 0, npc, viec: "ds" });
      assert.equal(menu.j.options.length, 0, `${npc} không được giả menu Võ sư`);
    }
    assert.equal((await call("longngu", "nhan")).status, 409);
    assert.equal((await call("vosu", "tra")).status, 409);
    const collecting = await read();
    collecting.dat = [1, 2, 3].map((i) => ({ g: `so-nhap-${i}`, k: "ms:392", n: 1, z: 53, x: 100, y: 100, t: Date.now() }));
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(collecting), u.id).run();
    await goi("a", "POST", "/api/nhip", { o: 0, s: h.viTri, nhat: collecting.dat.map((d) => d.g) });
    const responses = await Promise.all([call("vosu", "tra"), call("vosu", "tra")]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
    let after = await read();
    assert.equal(after.taskPc[1000], 40); assert.equal(after.taskPc[1065], 0);
    assert.equal(after.skills[445], 1); assert.equal(after.skMin[445], 1);
    assert.equal((await call("longngu", "tra")).status, 200);
    after = await read(); assert.equal(after.taskPc[1000], 60);
    assert.equal((await call("longngu", "tra", 40)).status, 409);
    const expTable = doc("../src/exp-table.json");
    const totalExp = expTable.slice(0, after.lvl - 1).reduce((s, n) => s + n, 0) + after.exp;
    assert.equal(totalExp, 700);
    after.viTri.z = 37; if (after.srv?.vt) after.srv.vt.z = 37;
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(after), u.id).run();
    assert.equal((await call("vosu", "ds")).status, 409);
  } finally {
    await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run();
  }
});

await kiem("Sơ nhập cửa hàng: đúng thứ tự, cấp3, thuốc/giày/phù và rollback khi túi thiếu chỗ", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const call = (npc, buoc) => goi("a", "POST", "/api/so-nhap", { o: 0, npc, viec: "tra", buoc });
  try {
    const h = JSON.parse(original); h.lvl = 2; h.exp = 0; h.sex = "m"; h.taskPc = { 1000: 60 }; h.bag = []; delete h.srv;
    h.viTri = { z: 53, x: 100, y: 100 }; await save(h);
    assert.equal((await call("longngu", 60)).status, 409);
    h.lvl = 3; await save(h);
    assert.equal((await call("longngu", 60)).status, 200);
    assert.equal((await call("theren", 80)).status, 409);
    assert.equal((await call("duocsi", 80)).status, 200);
    assert.equal((await call("duocsi", 80)).status, 409);
    assert.equal((await call("theren", 100)).status, 200);
    assert.equal((await call("taphoa", 120)).status, 200);
    assert.equal((await call("longngu", 140)).status, 200);
    let after = await read(); assert.equal(after.taskPc[1000], 160);
    assert.equal(after.bag.find((b) => b.k === "potion:2").n, 3);
    assert.equal(after.bag.find((b) => b.k === "townportal:1").n, 2);
    assert.ok(after.bag.some((b) => b.k === "boot:11" && b.s === 1 && b.m === 1));
    const table = doc("../src/exp-table.json");
    assert.equal(table.slice(0, after.lvl - 1).reduce((s, n) => s + n, 0) + after.exp - table[0] - table[1], 950);
    h.sex = "f"; h.taskPc[1000] = 120; h.bag = []; await save(h);
    assert.equal((await call("taphoa", 120)).status, 200);
    assert.ok((await read()).bag.some((b) => b.k === "boot:31"));
    h.bag = [];
    for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) {
      if (x < 2 && y < 2) continue;
      h.bag.push({ u: 1000 + y * 6 + x, k: "ms:9101", n: 1, x, y });
    }
    await save(h);
    assert.equal((await call("taphoa", 120)).status, 409);
    assert.deepEqual(await read(), h, "không cấp dở dang giày rồi mất phần phù");
  } finally { await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run(); }
});

await kiem("Võ sư bán thịt: thưởng theo số lượng, giới hạn danh vọng bằng giờ online, chặn replay", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const call = (viec, lan) => goi("a", "POST", "/api/so-nhap", { o: 0, npc: "thittuoi", viec, buoc: 0, lan });
  const r0 = Math.random;
  try {
    const h = JSON.parse(original); h.lvl = 10; h.exp = 0; h.gold = 0; h.repute = 0; h.taskPc = { 1065: 50 };
    h.viTri = { z: 53, x: 100, y: 100 }; h.srv = { vt: { ...h.viTri }, totalOnlineSeconds: 0 }; await save(h);
    Math.random = () => 0;
    assert.equal((await call("tra", 0)).status, 409);
    for (let seq = 0; seq < 4; seq++) {
      assert.equal((await call("nhan", seq)).status, 200);
      assert.equal((await read()).taskPc[1066], 5);
      assert.equal((await call("nhan", seq + 1)).status, 409);
      assert.equal((await call("tra", seq + 1)).status, 200);
      assert.equal((await call("tra", seq + 1)).status, 409);
    }
    let after = await read();
    assert.equal(after.repute, 3); assert.equal(after.taskPc[1068], 43200);
    assert.equal(after.exp, 200); assert.equal(after.gold, 400); assert.equal(after.taskPc[1065], 30);
    after.srv.totalOnlineSeconds = 2160; await save(after);
    assert.equal((await call("nhan", 4)).status, 200);
    assert.equal((await call("tra", 4)).status, 409, "menu của lượt trước không được trả lượt mới");
    assert.equal((await call("tra", 5)).status, 200);
    after = await read(); assert.equal(after.repute, 4); assert.equal(after.gold, 500); assert.equal(after.exp, 250);
    const forged = { ...after, repute: 99999, taskPc: { 1065: 99999 } };
    await goi("a", "PUT", "/api/nv/0", { hero: forged });
    assert.equal((await read()).repute, 4); assert.equal((await read()).taskPc[1065], 25);
    Math.random = () => 1 - Number.EPSILON;
    assert.equal((await call("nhan", 5)).status, 200);
    after = await read(); assert.equal(after.taskPc[1066], 20);
    after.taskPc[1065] = 19; await save(after);
    assert.equal((await call("tra", 6)).status, 409);
    assert.deepEqual(await read(), after, "chưa đủ thịt không mất tiến độ hoặc đổi thưởng");
  } finally { Math.random = r0; await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run(); }
});

await kiem("Sơ nhập cấp5: Long Ngũ thưởng800EXP, giao Võ sư và không nhận lặp", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const call = (viec, buoc, npc = "longngu") => goi("a", "POST", "/api/so-nhap", { o: 0, npc, viec, buoc });
  try {
    const h = JSON.parse(original); h.lvl = 4; h.exp = 0; h.taskPc = { 1000: 160, 1065: 5 }; delete h.srv;
    h.viTri = { z: 53, x: 100, y: 100 }; await save(h);
    assert.equal((await call("ds")).j.options.length, 0);
    assert.equal((await call("tra", 160)).status, 409);
    assert.deepEqual(await read(), h, "chưa đủ cấp không đổi bước hoặc thưởng");
    h.lvl = 5; await save(h);
    assert.equal((await call("ds")).j.options[0][1], "tra");
    assert.equal((await call("tra", 160, "vosu")).status, 409);
    const r = await call("tra", 160);
    assert.equal(r.status, 200); assert.equal(r.j.nv.taskPc[1000], 180);
    const after = await read();
    const exp = doc("../src/exp-table.json");
    const total = (v) => exp.slice(0, v.lvl - 1).reduce((s, n) => s + n, 0) + v.exp;
    assert.equal(total(after) - total(h), 800);
    assert.equal(after.taskPc[1065], 5, "Long Ngũ không thu thịt thay Võ sư");
    assert.equal((await call("tra", 160)).status, 409);
    assert.equal((await call("tra", 180)).status, 409);
    assert.deepEqual(await read(), after);
    h.taskPc[1000] = 170; await save(h);
    assert.equal((await call("tra", 170)).status, 200, "tiếp tục được bước hội thoại170 dang dở");
    h.viTri.z = 2; h.taskPc[1000] = 160; await save(h);
    assert.equal((await call("tra", 160)).status, 409, "không nhận từ map luyện công");
  } finally { await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run(); }
});

await kiem("Sơ nhập Võ sư cấp5: đúng2món/hệ/giới, đổiquyền/hoànđiểm, rollback và chống nhậnlặp", async () => {
  const { diemKyNang } = await import("../src/luyen.js");
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const call = (buoc, npc = "vosu") => goi("a", "POST", "/api/so-nhap", { o: 0, npc, viec: "tra", buoc });
  const exp = doc("../src/exp-table.json"), total = (h) => exp.slice(0, h.lvl - 1).reduce((s, n) => s + n, 0) + h.exp;
  const base = () => {
    const h = JSON.parse(original); h.lvl = 10; h.exp = 0; h.bag = []; h.equip = {}; h.mt = 2;
    h.skills = { 445: 3 }; h.skMin = { 445: 1 }; h.series = 0; h.sex = "m"; h.taskPc = { 1000: 180, 1065: 5 };
    delete h.srv; h.viTri = { z: 53, x: 100, y: 100 }; return h;
  };
  try {
    for (const sex of ["m", "f"]) for (let he = 0; he < 5; he++) {
      const h = base(); h.sex = sex; h.series = he; h.skills = { [445 + he]: 3 }; h.skMin = { [445 + he]: 1 };
      h.oChieu = { trai: 445 + he, phai: 14 }; h.nhanh = [{ s: 445 + he }, { k: "potion:1" }, null];
      h.auto = { danh: { chieu: 445 + he, noi: { id: 445 + he } }, pk: { chieu: 445 + he } }; await save(h);
      const r = await call(180); assert.equal(r.status, 200);
      const after = await read(); assert.equal(after.taskPc[1000], 200); assert.equal(after.taskPc[1065], 0);
      assert.equal(after.taskPc[1067], 10); assert.equal(after.skills[445 + he], undefined);
      assert.equal(after.skMin[445 + he], undefined); assert.equal(after.skills[534 + he], 1);
      assert.equal(diemKyNang(after).con - diemKyNang(h).con - (after.lvl - h.lvl), 3, "AddMagicPoint trả đúng cả3cấp cũ");
      assert.equal(r.j.nv.mt, after.mt); assert.equal(r.j.nv.skPts, diemKyNang(after).con);
      assert.deepEqual(after.oChieu, { trai: 534 + he, phai: 14 });
      assert.deepEqual(after.nhanh, [{ s: 534 + he }, { k: "potion:1" }, null]);
      assert.equal(after.auto.danh.chieu, 534 + he); assert.equal(after.auto.danh.noi.id, 534 + he); assert.equal(after.auto.pk.chieu, 534 + he);
      assert.deepEqual(r.j.nv.oChieu, after.oChieu); assert.deepEqual(r.j.nv.nhanh, after.nhanh);
      assert.equal(total(after) - total(h), 800); assert.equal(after.bag.length, 2);
      const weapon = after.bag.find((b) => b.k === "meleeweapon:1"), neck = after.bag.find((b) => b.k.startsWith("amulet:"));
      assert.equal(weapon.s, [3, 2, 4, 1, 1][he]); assert.equal(neck.s, [1, 0, 3, 2, 2][he]);
      assert.equal(neck.k, sex === "f" ? "amulet:1" : "amulet:11");
      assert.equal(weapon.pcReward.seed, 3); assert.deepEqual(weapon.pcReward.levels, [1, 2]);
      assert.deepEqual(neck.pcReward.levels, [2, 2]);
      assert.equal((await call(180)).status, 409); assert.equal((await call(200)).status, 409);
      assert.deepEqual(await read(), after);
    }
    const h = base(); h.taskPc[1065] = 4; await save(h);
    assert.equal((await call(180)).status, 409); assert.deepEqual(await read(), h);
    h.taskPc[1065] = 5; h.bag = [];
    for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) {
      if (x === 0 && y < 3) continue; // chỉ đủ chỗ cho vũkhí, không đủ dây chuyền
      h.bag.push({ u: 1000 + y * 6 + x, k: "ms:9101", n: 1, x, y });
    }
    await save(h); assert.equal((await call(180)).status, 409);
    assert.deepEqual(await read(), h, "không mất thịt/đổi chiêu/cấp dở dang món thứnhất khi túi đầy");
    h.bag = []; h.taskPc = { 1000: 190, 1065: 0 }; await save(h);
    assert.equal((await call(190)).status, 200, "bước190 đã giao thịt không trừ thêm");
    assert.equal((await read()).taskPc[1065], 0);
    const concurrent = base(); await save(concurrent);
    const rr = await Promise.all([call(180), call(180)]);
    assert.equal(rr.filter((r) => r.status === 200).length, 1);
    assert.equal((await read()).bag.length, 2);
  } finally { await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run(); }
});

await kiem("Long Ngũ sau Võsư: +400EXP, cấp10+3000EXP, hướngdẫn nhậpphái một lần", async () => {
  const u = await db.prepare("SELECT id FROM users WHERE ten = 'chuanhoa1'").first();
  const original = (await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data;
  const read = async () => JSON.parse((await db.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = 0").bind(u.id).first()).data);
  const save = (h) => db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(JSON.stringify(h), u.id).run();
  const call = (buoc) => goi("a", "POST", "/api/so-nhap", { o: 0, npc: "longngu", viec: "tra", buoc });
  const exp = doc("../src/exp-table.json"), total = (h) => exp.slice(0, h.lvl - 1).reduce((s, n) => s + n, 0) + h.exp;
  try {
    const h = JSON.parse(original); h.lvl = 5; h.exp = 0; h.taskPc = { 1000: 200 }; delete h.srv;
    h.viTri = { z: 53, x: 100, y: 100 }; await save(h);
    assert.equal((await call(200)).status, 200);
    let after = await read(); assert.equal(after.taskPc[1000], 220); assert.equal(total(after) - total(h), 400);
    assert.equal((await call(200)).status, 409); assert.equal((await call(220)).status, 409);
    after.lvl = 10; after.exp = 0; await save(after);
    const before = after; const r = await call(220); assert.equal(r.status, 200);
    after = await read(); assert.equal(after.taskPc[1000], 240); assert.equal(total(after) - total(before), 3000);
    assert.match(r.j.text, /Đệ tử tiếp dẫn/); assert.equal((await call(220)).status, 409);
    assert.deepEqual(await read(), after);
  } finally { await db.prepare("UPDATE characters SET data = ? WHERE user_id = ? AND slot = 0").bind(original, u.id).run(); }
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
