// B2 — lưới an toàn: công tắc từ xa UI V5, script tắt nhanh đúng 16 khoá, canary đúng ngưỡng mục 6.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { makeDB } from "./d1shim.mjs";
import { MAC_DINH_TAT } from "../src/congtac.js";
import { timBash } from "../../tools/tim-bash.mjs";
import { danhGia, NGUONG } from "../../tools/deploy/canary.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// 1) Script tắt nhanh phải phủ ĐÚNG bộ công tắc mặc định tắt + ui_v5.
const sh = readFileSync(ROOT + "tools/deploy/tat-nhanh.sh", "utf8");
assert.equal(MAC_DINH_TAT.size, 16, "MAC_DINH_TAT phải có đúng 16 khoá");
for (const ten of MAC_DINH_TAT) assert.ok(new RegExp(`(^|\\s)${ten}(\\s|$)`).test(sh), "tat-nhanh.sh thiếu công tắc " + ten);
assert.ok(sh.includes("ui_v5"), "tat-nhanh.sh phải tắt cả UI V5");
assert.ok(sh.includes("CONFIRM"), "phải có xác nhận trước khi ghi D1");
assert.ok(sh.includes("DRY"), "phải hỗ trợ DRY=1");
assert.equal(spawnSync(timBash(), ["-n", "tools/deploy/tat-nhanh.sh"], { cwd: ROOT }).status, 0, "tat-nhanh.sh phải parse được");
// Chạy DRY=1 để lấy SQL thật, kiểm đủ 16 khoá trong json_object + khoá riêng ui_v5.
const dry = spawnSync(timBash(), ["tools/deploy/tat-nhanh.sh"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, DRY: "1" } });
assert.equal(dry.status, 0, dry.stderr);
const sql = String(dry.stdout).split("== SQL tắt nhanh ==")[1].split("DRY=1")[0].trim();
const obj = sql.match(/json_object\(([\s\S]*?)\)\) ON CONFLICT/)?.[1] || "";
for (const ten of MAC_DINH_TAT) assert.ok(obj.includes(`'${ten}', json('false')`), "SQL json_object thiếu khoá " + ten);
assert.equal((obj.match(/json\('false'\)/g) || []).length, 16, "json_object phải có đúng 16 khoá false");
assert.ok(sql.includes("VALUES ('ui_v5', json('false'))"), "phải tắt UI V5 bằng khoá RIÊNG ui_v5");
assert.ok(!sql.includes("'$.ui_v5'"), "ui_v5 không nằm trong object cong_tac");
console.log("PASS tat-nhanh.sh: DRY SQL đúng 16 khoá + khoá riêng ui_v5, bash -n OK");

// 2) Canary: ngưỡng mục 6.
assert.equal(NGUONG.tiLe5xx, 0.01);
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 200 }).dat, true);
assert.equal(danhGia({ tong: 100, loi5xx: 2, play: 200 }).dat, false, "5xx 2% phải vượt");
assert.equal(danhGia({ tong: 1000, loi5xx: 10, play: 200 }).dat, true, "đúng 1% chưa vượt");
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 503 }).dat, false, "/play/ khác 200 phải vượt");
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 200, dangNhapLoi: 4, nenDangNhap: 1 }).dat, false, "login > 3× nền");
assert.equal(danhGia({ tong: 100, loi5xx: 0, play: 200, dangNhapLoi: 3, nenDangNhap: 1 }).dat, true, "đúng 3× chưa vượt");
const nho = danhGia({ tong: 10, loi5xx: 1, play: 200 });
assert.equal(nho.dat, true, "mẫu nhỏ: 1 lỗi chưa đủ kết luận (trước đây báo sai vì 10% > 1%)");
const nhoVuot = danhGia({ tong: 3, loi5xx: 3, play: 200 });
assert.equal(nhoVuot.dat, false, "mẫu nhỏ: mất toàn bộ request phải báo");
assert.ok(nhoVuot.lyDo[0].includes("mẫu 3"), nhoVuot.lyDo[0]);
assert.equal(NGUONG.toiThieuMau, 100);
assert.equal(NGUONG.loi5xxTuyetDoi, 3);
assert.equal(danhGia({ tong: 99, loi5xx: 2, play: 200 }).dat, true, "99 mẫu: 2 lỗi dưới ngưỡng tuyệt đối");
assert.equal(danhGia({ tong: 99, loi5xx: 3, play: 200 }).dat, false, "99 mẫu: 3 lỗi đạt ngưỡng tuyệt đối");
console.log("PASS canary: 5xx 1% khi ≥100 mẫu, ≥3 lỗi khi mẫu nhỏ, /play 200, đăng nhập 3× nền");

// 3) Công tắc từ xa UI V5: mặc định bật, tắt/bật được, cấu hình lỗi thì bật (an toàn khi rollback).
const { uiV5Bat, tatUiV5, batUiV5 } = await import("../src/ui-v5-switch.js");
const { quenCauHinh } = await import("../src/cauhinh.js");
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

// SQL của tat-nhanh.sh khi áp thật phải làm uiV5Bat = false và đủ 16 công tắc false.
{
  const db2 = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
  const env2 = { ...env, DB: db2 };
  for (const stmt of sql.split(";").map((x) => x.trim()).filter(Boolean)) await db2.prepare(stmt).run();
  quenCauHinh("ui_v5");
  assert.equal(await uiV5Bat(env2), false, "sau SQL tắt nhanh, UI V5 phải tắt");
  const ct = JSON.parse((await db2.prepare("SELECT gia FROM cau_hinh WHERE khoa='cong_tac'").first()).gia);
  for (const ten of MAC_DINH_TAT) assert.equal(ct[ten], false, "công tắc " + ten + " phải false");
}
console.log("PASS áp SQL tắt nhanh: uiV5Bat=false, 16 công tắc false");

// 4) /api/toi trả sv.uiV5 cho client.
const mod = await import("../src/index.js");
quenCauHinh("ui_v5");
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
const reg = await goi("POST", "/api/dang-ky", { ten: "luoi_at", mk: "secret123" });
assert.equal(reg.status, 200);
assert.equal(reg.j.sv.uiV5, true, "đăng ký phải trả sv.uiV5");
await goi("POST", "/api/nv/0", { hero: { name: "LuoiAT", lvl: 10, exp: 0, series: 0, sex: "m", start: { str: 35, dex: 25, vit: 25, eng: 15 }, gold: 0, xu: 0, bag: [], equip: {}, skills: {}, attr: {}, viTri: { z: 19, x: 100, y: 100 } } });
const toi = await goi("GET", "/api/toi");
assert.equal(toi.status, 200);
assert.equal(toi.j.sv.uiV5, true, "client phải đọc được sv.uiV5");
await tatUiV5(env2);
const reg2 = await goi("POST", "/api/dang-ky", { ten: "luoi_at2", mk: "secret123" });
assert.equal(reg2.status, 200);
assert.equal(reg2.j.sv.uiV5, false, "server tắt: đăng ký mới không được bật V5");
const login = await goi("POST", "/api/dang-nhap", { ten: "luoi_at", mk: "secret123" });
assert.equal(login.status, 200);
assert.equal(login.j.sv.uiV5, false, "server tắt: đăng nhập không được bật V5");
const toiOff = await goi("GET", "/api/toi");
assert.equal(toiOff.j.sv.uiV5, false, "server tắt: /api/toi vẫn tắt");
await batUiV5(env2);
const loginOn = await goi("POST", "/api/dang-nhap", { ten: "luoi_at", mk: "secret123" });
assert.equal(loginOn.j.sv.uiV5, true, "bật lại: đăng nhập trả V5");
console.log("PASS login/register//api/toi cùng sv.uiV5: OFF thắng localStorage/query");

// 5) /media/<mã hoá hỏng> là 404, không được để URIError thành 500 (prod có binding MEDIA).
// "/media/%" không có dấu chấm nên portal trả trang 404 trước; muốn chạm nhánh media phải có phần mở rộng.
{
  const envMedia = { ...env2, MEDIA: { get: async () => null } };
  for (const path of ["/media/%x.png", "/media/%zz.webp", "/media/%2e%2e%2fetc%2fpasswd.png", "/media/hop-le.png"]) {
    const r = await mod.default.fetch(new Request("https://t" + path), envMedia);
    assert.equal(r.status, 404, path + " phải 404");
  }
  const r = await mod.default.fetch(new Request("https://t/media/%"), envMedia);
  assert.equal(r.status, 404, "portal chặn trước: vẫn 404");
}
console.log("PASS /media: mã hoá hỏng trả 404 thay vì 500");
