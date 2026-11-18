// B2 — lưới an toàn: công tắc từ xa UI V5, script tắt nhanh đúng 16 khoá, canary đúng ngưỡng mục 6.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { MAC_DINH_TAT } from "../src/congtac.js";
import { danhGia, NGUONG } from "../../tools/deploy/canary.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// 1) Script tắt nhanh phải phủ ĐÚNG bộ công tắc mặc định tắt + ui_v5.
const sh = readFileSync(ROOT + "tools/deploy/tat-nhanh.sh", "utf8");
assert.equal(MAC_DINH_TAT.size, 16, "MAC_DINH_TAT phải có đúng 16 khoá");
for (const ten of MAC_DINH_TAT) assert.ok(new RegExp(`(^|\\s)${ten}(\\s|$)`).test(sh), "tat-nhanh.sh thiếu công tắc " + ten);
assert.ok(sh.includes("ui_v5"), "tat-nhanh.sh phải tắt cả UI V5");
assert.ok(sh.includes("CONFIRM"), "phải có xác nhận trước khi ghi D1");
assert.ok(sh.includes("DRY"), "phải hỗ trợ DRY=1");
assert.equal(spawnSync("bash", ["-n", "tools/deploy/tat-nhanh.sh"], { cwd: ROOT }).status, 0, "tat-nhanh.sh phải parse được");
console.log("PASS tat-nhanh.sh: đúng 16 công tắc + ui_v5, có CONFIRM/DRY, bash -n OK");

// 2) Canary: ngưỡng mục 6.
assert.equal(NGUONG.tiLe5xx, 0.01);
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 200 }).dat, true);
assert.equal(danhGia({ tong: 100, loi5xx: 2, play: 200 }).dat, false, "5xx 2% phải vượt");
assert.equal(danhGia({ tong: 1000, loi5xx: 10, play: 200 }).dat, true, "đúng 1% chưa vượt");
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 503 }).dat, false, "/play/ khác 200 phải vượt");
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 200, dangNhapLoi: 4, nenDangNhap: 1 }).dat, false, "login > 3× nền");
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 200, dangNhapLoi: 3, nenDangNhap: 1 }).dat, true, "đúng 3× chưa vượt");
const kq = danhGia({ tong: 10, loi5xx: 1, play: 200 });
assert.equal(kq.lyDo.length, 1);
console.log("PASS canary: ngưỡng 5xx 1%, /play 200, đăng nhập 3× nền");

// 3) Công tắc từ xa UI V5: mặc định bật, tắt/bật được, cấu hình lỗi thì bật (an toàn khi rollback).
const { uiV5Bat, tatUiV5, batUiV5 } = await import("../src/ui-v5-switch.js");
const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = { REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800", TEST_MODE: "1" };
assert.equal(await uiV5Bat(env), true, "mặc định bật");
await tatUiV5(env);
assert.equal(await uiV5Bat(env), false);
await batUiV5(env);
assert.equal(await uiV5Bat(env), true);
await db.prepare("UPDATE cau_hinh SET gia = 'hong' WHERE khoa = 'ui_v5'").run();
assert.equal(await uiV5Bat(env), true, "cấu hình lỗi: giữ UI V5 bật thay vì chặn người chơi");
console.log("PASS ui_v5: mặc định bật, tắt/bật được, lỗi cấu hình không chặn");

// 4) /api/toi trả sv.uiV5 cho client.
const mod = await import("../src/index.js");
const env2 = { ...env, DB: makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url))),
  PHONG: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response("{}") }) },
  ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
let cookie = "";
const goi = async (ph, duong, body) => {
  const r = await mod.default.fetch(new Request("https://t" + duong, { method: ph,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env2);
  const sc = r.headers.get("Set-Cookie"); if (sc) cookie = sc.split(";")[0];
  return { status: r.status, j: await r.json().catch(() => null) };
};
assert.equal((await goi("POST", "/api/dang-ky", { ten: "luoi_at", mk: "secret123" })).status, 200);
await goi("POST", "/api/nv/0", { hero: { name: "LuoiAT", lvl: 10, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } } });
const toi = await goi("GET", "/api/toi");
assert.equal(toi.status, 200);
assert.equal(toi.j.sv.uiV5, true, "client phải đọc được sv.uiV5");
console.log("PASS /api/toi trả sv.uiV5");
