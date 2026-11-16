// Săn Nhím do máy chủ điều khiển: node --import ./register.mjs sannhim.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const mod = await import("../src/index.js");
const { SAN_NHIM } = await import("../src/phong/san-nhim.js");
const {readSnQuota}=await import('../src/phong/sn-quota.js');
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT:'1', DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) }, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const p = new mod.Phong({}, env);
let ok = 0; const kiem = (ten, f) => Promise.resolve().then(f).then(() => { ok++; console.log("  ok  " + ten); }, (e) => { console.log("  LOI " + ten + ": " + e.message); process.exitCode = 1; });
const identity=ten=>({uid:1,o:0,characterId:ten==='Nguoi2'?2:ten==='taikhoan3'?3:1,tk:ten,ten});
const sock = (ten, lvl, dmg) => ({ ...identity(ten), lvl, zone: 37, chiso: { dmg }, skills: {}, ws: { send() {} } });
const tick=async(ph,ten,zone,lvl)=>SAN_NHIM.tick(ph,ten,zone,lvl,zone===37?await readSnQuota(ph,identity(ten)):null);
const dam=async(ph,who,m)=>SAN_NHIM.dam(ph,who,m,await readSnQuota(ph,who));

await kiem("mở đợt săn: 6 con ở bãi 37, máu do bảng quái, có hạn giờ", async () => {
  const t = await tick(p, "Nguoi1", 37, 60);
  assert.ok(t && t.snh, "không trả snh");
  const s = t.snh;
  assert.equal(s.ds.length, 6);
  assert.equal(s.ket, 0);
  assert.ok(s.het > Date.now());
  assert.equal(s.ds[0][1], 37);
  assert.ok(s.ds[0][6] > 1, "máu tối đa phải > 1");
  assert.equal(s.ds[0][7], 0, "chưa đánh thì nhan = 0");
});

await kiem("sát thương săn nhím: khai 9.999.999 bị cắt, máu trừ đúng, nhan cộng theo người", async () => {
  const s = SAN_NHIM.lay(p), m = [...s.ds.values()][0], a = sock("Nguoi1", 60, [1000, 2000]);
  m.mau = 1_000_000; m.mauMax = 1_000_000;          // đủ dai để đo mức trần
  const truoc = m.mau;
  await dam(p, a, { u: m.u, d: 9_999_999 });
  const toiDa = Math.round(1500 * 2) * 50;
  assert.equal(truoc - m.mau, Math.max(1, toiDa), "máu phải trừ đúng mức trần");
  assert.equal(m.nhan.get("Nguoi1"), Math.max(1, toiDa), "phần máy chủ nhận phải là mức trần");
  const bao = SAN_NHIM.bao(p, "Nguoi1",await readSnQuota(p,a));
  assert.equal(bao.ds[0][7], m.nhan.get("Nguoi1"), "nhan phải trả trong snh");
});

await kiem("bắt được nhím: máy chủ đánh dấu ai, cộng lượt, xếp thưởng EXP vào nhịp", async () => {
  const s = SAN_NHIM.lay(p), m = [...s.ds.values()].find((x) => !x.ai), a = sock("Nguoi1", 60, [1000, 2000]);
  m.mau = 1;
  await dam(p, a, { u: m.u, d: 5000 });
  assert.equal(m.ai, "Nguoi1");
  assert.equal(s.dem, 1);
  const t = await tick(p, "Nguoi1", 37, 60);
  assert.ok(Array.isArray(t.snThuong) && t.snThuong[0].kn > 0, JSON.stringify(t).slice(0, 200));
  assert.equal(t.snThuong[0].dem, 1);
  const t2 = await tick(p, "Nguoi1", 37, 60);
  assert.equal(t2.snThuong, undefined, "chỉ trả thưởng 1 lần");
});

await kiem("bắt hết đợt: đóng đợt + nghỉ; bãi khác không có snh; người khác không nhận thưởng", async () => {
  const s = SAN_NHIM.lay(p), a = sock("Nguoi1", 60, [1000, 2000]);
  for (const m of s.ds.values()) { if (m.ai) continue; m.mau = 1;const who=(await readSnQuota(p,a)).dem<3?a:sock('Nguoi2',60,[1000,2000]);await dam(p,who,{u:m.u,d:5000}); }
  assert.equal(p.snh.ket, 1, "hết con phải đóng đợt");
  assert.ok(p.snh.het > Date.now(), "phải có giờ nghỉ");
  assert.equal(await tick(p, "Nguoi1", 11, 60), null, "bãi khác không có snh");
  assert.equal(p.snCho.get("Nguoi3"), undefined, "người không đánh không có thưởng");
});

await kiem("mẫu nhím gửi client phải có trong monsters.json (id 242 cũ không tồn tại nên client không sinh được con nào)", async () => {
  const { GH } = await import("../src/gioihan.js");
  const fs = await import("node:fs");
  const mon = JSON.parse(fs.readFileSync(new URL("../../assets/data/monsters.json", import.meta.url), "utf8")).mons || {};
  const t = await tick(p, "Nguoi1", 37, 60);
  assert.equal(t.snh.tpl, Number(GH.sn.tpl), "máy chủ phải gửi mẫu trong GH.sn.tpl");
  assert.ok(mon[String(t.snh.tpl)], "mẫu " + t.snh.tpl + " không có trong monsters.json → client không sinh được nhím");
  assert.equal(t.snh.tpl, 12, "mẫu Nhím của client là 12");
});

await kiem("đòn 'nst' từ WS: máu nhím do máy chủ trừ, hạ con thì thưởng ghi theo KHOÁ TÀI KHOẢN và nhịp đọc được", async () => {
  const p2 = new mod.Phong({}, env);
  const st = await tick(p2, "taikhoan3", 37, 60);
  assert.ok(st && st.snh, "thiếu đợt");
  const u = st.snh.ds[0][0], mau0 = st.snh.ds[0][5];
  const s3 = { ...identity('taikhoan3'),ten: "NhanVatZ", lvl: 60, zone: 37, chiso: { dmg: [1000, 2000] }, skills: {}, ws: { send() {} } };
  await dam(p2, s3, { u, d: 500 });
  const sau = await tick(p2, "taikhoan3", 37, 60);
  assert.ok(sau.snh.ds.find((r) => r[0] === u)[5] < mau0, "máu nhím phải giảm sau đòn nst");
  // đánh chết
  const con = SAN_NHIM.lay(p2).ds.get(u);
  con.mau = 1;
  await dam(p2, s3, { u, d: 500 });
  assert.ok(p2.snCho.get("taikhoan3"), "thưởng phải nằm dưới khoá tài khoản");
  assert.equal(p2.snCho.get("NhanVatZ"), undefined, "không được ghi theo tên nhân vật");
  const nhip = await tick(p2, "taikhoan3", 37, 60);
  assert.ok(nhip.snThuong && nhip.snThuong[0].kn > 0, "nhịp phải nhận được thưởng: " + JSON.stringify(nhip.snThuong));
});

await kiem("hai lỗi gốc đã sửa còn nguyên trong mã: kênh WS mở đúng zone, và thưởng máy chủ không bị kẹp 5.000", async () => {
  const fs = await import("node:fs");
  const net = fs.readFileSync(new URL("../../src/game/net.js", import.meta.url), "utf8");
  assert.match(net, /new URL\("\/api\/ws" \+ \(zone \? "\?zone=" \+ zone : ""\)/, "wsMo phải mở /api/ws?zone=<bãi>");
  const nhip = fs.readFileSync(new URL("../src/api/nhip.js", import.meta.url), "utf8");
  assert.ok(!nhip.includes("Math.min(5000, knThem)"), "không được kẹp 5.000 EXP cho thưởng do máy chủ tính");
  const {roomRewardSchema,claimRoomRewards}=await import('../src/room-rewards.js');
  const {envNT}=await import('../src/nguyentu.js');
  const {tongExp}=await import('../src/thuong.js');
  await roomRewardSchema(db);
  await db.prepare('INSERT INTO users(id,ten,muoi,bam) VALUES(999,?,?,?)').bind('fullreward','fixture','fixture').run();
  const h={name:'FullReward',lvl:60,exp:0,gold:0,bag:[],equip:{}};
  await db.prepare('INSERT INTO characters(user_id,slot,data) VALUES(999,0,?)').bind(JSON.stringify(h)).run();
  await db.prepare('INSERT INTO room_rewards(id,user_id,slot,character_id,zone,exp,payload) VALUES(?,999,0,(SELECT id FROM characters WHERE user_id=999 AND slot=0),?,?,?)').bind('full-reward-fixture',37,1250000,JSON.stringify({kind:'snThuong',tin:[]})).run();
  const claimed=await claimRoomRewards(envNT(env),999,0);
  assert.equal(tongExp(claimed.hero)-tongExp(h),1250000,'phải cộng đủ thưởng, không kẹp5000');
});

console.log(process.exitCode ? "CÓ LỖI" : `tất cả ${ok} kiểm tra đạt`);
process.exit(process.exitCode || 0);
