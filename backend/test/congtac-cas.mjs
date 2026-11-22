// R9 — datCongTac ghi có CAS: hai quản trị đổi cùng lúc không mất thay đổi;
// khoá cong_tac hỏng thì từ chối ghi (không reset về mặc định).
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
const { datCongTac, dangMo, dsCongTac } = await import("../src/congtac.js");
const { damBaoBang } = await import("../src/schema.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1" };
await damBaoBang(env);
const gia = async () => (await db.prepare("SELECT gia FROM cau_hinh WHERE khoa = 'cong_tac'").first())?.gia ?? null;

// 1) Ghi thường.
await datCongTac(env, "bang", true);
assert.equal(await dangMo(env, "bang"), true);
await datCongTac(env, "npc-hang", true);
assert.equal(await dangMo(env, "npc-hang"), true);
assert.equal(await dangMo(env, "uy-thac"), false, "công tắc mặc định tắt vẫn tắt");
const ct1 = JSON.parse(await gia());
assert.equal(ct1.bang, true);
assert.equal(ct1["npc-hang"], true);

// 2) Hai lần ghi song song: ép cả hai đọc cùng giá trị cũ để chắc chắn có xung đột.
{
  const prepareGoc = db.prepare.bind(db);
  let delay = 0;
  db.prepare = (sql) => {
    const st = prepareGoc(sql);
    if (/^\s*SELECT gia FROM cau_hinh/.test(sql)) {
      return { ...st, first: async () => { const r = await st.first(); await new Promise((ok) => setTimeout(ok, 25)); return r; } };
    }
    return st;
  };
  try {
    await Promise.all([
      datCongTac(env, "cong-thanh", true),
      datCongTac(env, "npc-kim-hoang", true),
      datCongTac(env, "thuong-dn", true),
    ]);
  } finally { db.prepare = prepareGoc; }
  const ct = JSON.parse(await gia());
  assert.equal(ct["cong-thanh"], true, "thay đổi 1 không bị mất");
  assert.equal(ct["npc-kim-hoang"], true, "thay đổi 2 không bị mất");
  assert.equal(ct["thuong-dn"], true, "thay đổi 3 không bị mất");
  assert.equal(ct.bang, true, "thay đổi cũ vẫn còn");
}

// 3) Tắt công tắc mặc định bật: xoá khoá; tắt mặc định tắt: xoá khoá.
await datCongTac(env, "bang", false);
assert.equal(await dangMo(env, "bang"), false);
await datCongTac(env, "npc-hang", false);
assert.equal(await dangMo(env, "npc-hang"), false);
const ds = await dsCongTac(env);
assert.ok(ds.tat.includes("bang") && ds.tat.includes("npc-hang"));

// 4) Khoá hỏng: từ chối ghi, giữ nguyên dữ liệu hỏng để người vận hành kiểm tra.
await db.prepare("UPDATE cau_hinh SET gia = ? WHERE khoa = 'cong_tac'").bind("{khong-phai-json").run();
await assert.rejects(() => datCongTac(env, "bang", true), (e) => e.ma === "cong-tac-hong");
assert.equal(await gia(), "{khong-phai-json", "không được reset khoá hỏng");
await db.prepare("UPDATE cau_hinh SET gia = ? WHERE khoa = 'cong_tac'").bind("[]").run();
await assert.rejects(() => datCongTac(env, "bang", true), (e) => e.ma === "cong-tac-hong", "mảng không phải object công tắc");
assert.equal(await gia(), "[]");
// Chuỗi rỗng / NULL trong dòng đã tồn tại cũng là hỏng: không được coi như "chưa cấu hình" rồi ghi đè.
await db.prepare("UPDATE cau_hinh SET gia = '' WHERE khoa = 'cong_tac'").run();
await assert.rejects(() => datCongTac(env, "npc-hang", true), (e) => e.ma === "cong-tac-hong", "chuỗi rỗng phải là hỏng");
assert.equal(await gia(), "");
await db.prepare("UPDATE cau_hinh SET gia = NULL WHERE khoa = 'cong_tac'").run();
await assert.rejects(() => datCongTac(env, "npc-hang", true), (e) => e.ma === "cong-tac-hong", "NULL trong dòng tồn tại phải là hỏng");
assert.equal(await gia(), null);
// Chưa có dòng: lần ghi đầu vẫn tạo mới bình thường.
await db.prepare("DELETE FROM cau_hinh WHERE khoa = 'cong_tac'").run();
await datCongTac(env, "npc-hang", true);
assert.equal(JSON.parse(await gia())["npc-hang"], true);
console.log("PASS congtac-cas: CAS giữ đủ thay đổi song song, khoá hỏng bị từ chối");
