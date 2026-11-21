// GET /api/toi và đăng nhập chỉ ĐỌC: không hồi sinh nhân vật nào. Hồi sinh "chết → thoát → vào lại" chạy ở bước vào nhân vật
// (POST /api/drink-stream, lần đầu của một phiên chơi), chỉ cho ô được vào; Tống Kim / hoạt động giữ nguyên để luồng riêng đối soát.
// Tình huống hai tab: tab B tải trang / đăng nhập không được hồi sinh nhân vật đang chết ở tab A.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {makeDB} from "./d1shim.mjs";
import worker from "../src/index.js";
import TK from "../src/tong-kim.json" with {type: "json"};

const db = makeDB(fileURLToPath(new URL("../schema.sql", import.meta.url)));
const env = {REALM_COMPAT: "1", DB: db, SESSION_KEY: "k", SESSION_TTL: "604800",
  PHONG: {idFromName: n => n, get: () => ({fetch: async () => new Response("{}")})},
  ASSETS: {fetch: async () => new Response("", {status: 404})}};
const tab = () => ({cookie: ""});
const call = async (t, method, path, body) => {
  const r = await worker.fetch(new Request("https://t/api/" + path, {method,
    headers: {"Content-Type": "application/json", ...(t.cookie ? {Cookie: t.cookie} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)}), env);
  const sc = r.headers.get("Set-Cookie");
  if (sc) t.cookie = sc.split(";")[0];
  return {status: r.status, j: await r.json().catch(() => null)};
};
let pass = 0;
const ok = m => { pass++; console.log("PASS", m); };

const A = tab(), B = tab();
assert.equal((await call(A, "POST", "dang-ky", {ten: "toichidoc", mk: "secret123"})).status, 200);
const uid = (await db.prepare("SELECT id FROM users WHERE ten='toichidoc'").first()).id;

const chet = (z, x = 100, y = 100) => ({name: "Chet" + z, lvl: 20, gold: 0, series: 0, bag: [], equip: {},
  viTri: {z, x, y},
  srv: {vt: {z, x, y, t: Date.now(), credit: 0}, chet: {luc: Date.now()}, mau: {hp: 0, mp: 0, t: Date.now()}, travelEpoch: 0}});
const put = (slot, h) => db.prepare("INSERT INTO characters(user_id,slot,data) VALUES(?,?,?) ON CONFLICT(user_id,slot) DO UPDATE SET data=excluded.data")
  .bind(uid, slot, JSON.stringify(h)).run();
const row = slot => db.prepare("SELECT id,data,ver FROM characters WHERE user_id=? AND slot=?").bind(uid, slot).first();
const snap = async () => JSON.stringify([await row(0), await row(1), await row(2)]);

await put(0, chet(2));          // chết ở bãi thường
await put(2, chet(5));          // chết ở bãi thường khác: chỉ ô được vào mới hồi sinh
await put(1, chet(TK.bai, 7548, 3966)); // chết trong chiến trường Tống Kim (giữ nguyên); toạ độ này cho drink-stream khởi tạo neo vị trí
const truoc = await snap();

// 1) GET /api/toi: chỉ đọc, kể cả khi gọi nhiều lần và từ nhiều tab
let r = await call(A, "GET", "toi");
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.ok(r.j.nv[0].srv.chet, "GET /toi vẫn trả nhân vật đang chết");
assert.equal(await snap(), truoc, "GET /toi không được ghi D1");
ok("GET /api/toi không ghi D1 và vẫn trả trạng thái chết");

// 2) tab B đăng nhập + tải trang trong lúc tab A đang chết: không bị hồi sinh
assert.equal((await call(B, "POST", "dang-nhap", {ten: "toichidoc", mk: "secret123"})).status, 200);
assert.equal((await call(B, "GET", "toi")).status, 200);
assert.equal(await snap(), truoc, "đăng nhập / tải trang ở tab B không được hồi sinh");
ok("hai tab: đăng nhập và GET /toi ở tab B không hồi sinh nhân vật đang chết");

// 3) tab A vẫn thấy nhân vật chết và có death token để hồi sinh bằng luồng chính thức
r = await call(A, "POST", "travel", {o: 0, kind: "revive-info"});
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.death.dead, true);
assert.ok(typeof r.j.death.id === "string" && r.j.death.id.length > 0, "death token còn nguyên");
ok("revive-info của tab A vẫn thấy chết + death token");

// 4) vào nhân vật ô 0 (chết ở bãi thường): hồi sinh tại Ba Lăng, chỉ ô này đổi
r = await call(B, "POST", "drink-stream", {o: 0});
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.nv.srv.chet, undefined, "đã xóa trạng thái chết");
assert.ok(r.j.nv.srv.mau.hp > 0, "máu > 0 sau hồi sinh");
const z0 = r.j.nv.srv.vt?.z ?? r.j.nv.viTri.z;
assert.equal(z0, 53, "hồi sinh ở Ba Lăng huyện");
assert.equal(r.j.nv.viTri.z, 53, "client đọc hero.viTri: cũng phải là thành");
assert.notDeepEqual([r.j.nv.viTri.x, r.j.nv.viTri.y], [100, 100], "toạ độ đã chuyển về điểm của thành");
const sau0 = JSON.parse((await row(0)).data);
assert.equal(sau0.srv.chet, undefined, "D1 ghi trạng thái đã hồi sinh");
assert.equal(JSON.stringify(await row(1)), JSON.stringify(JSON.parse(truoc)[1]), "ô 1 không bị đụng");
assert.equal(JSON.stringify(await row(2)), JSON.stringify(JSON.parse(truoc)[2]), "ô 2 (chết ở bãi thường) không bị hồi sinh khi vào ô 0");
ok("vào nhân vật ô 0: hồi sinh tại thành, ô khác nguyên vẹn");

// 5) vào ô 1 (Tống Kim): giữ nguyên chết, không hồi sinh
r = await call(B, "POST", "drink-stream", {o: 1});
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.ok(r.j.nv.srv.chet, "Tống Kim: giữ trạng thái chết");
assert.equal(JSON.parse((await row(1)).data).srv.mau.hp, 0);
ok("vào nhân vật đang chết ở Tống Kim: không hồi sinh");

// 6) nhân vật còn sống: vào lại không đổi chỗ, không đổi máu
const song = JSON.parse((await row(0)).data);
const hp = song.srv.mau.hp, zz = song.srv.vt?.z ?? song.viTri.z;
r = await call(B, "POST", "drink-stream", {o: 0});
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.nv.srv.mau.hp, hp);
assert.equal(r.j.nv.srv.vt?.z ?? r.j.nv.viTri.z, zz);
ok("nhân vật còn sống: vào lại không đổi vị trí và máu");

// 7) chết trên thuyền có pld: vào nhân vật xóa pld cho client (Object.assign không xóa khóa vắng, nên trả pld:null)
await put(0, {...chet(337), pld: {bac: 0, ben: 1, id: "trip"}});
r = await call(B, "POST", "drink-stream", {o: 0});
assert.equal(r.status, 200, JSON.stringify(r.j));
assert.equal(r.j.nv.pld, null, "client phải nhận pld:null để xóa chuyến phà cũ");
assert.equal(r.j.nv.viTri.z, 53);
assert.equal(JSON.parse((await row(0)).data).pld, undefined, "D1 không còn pld");
ok("chết trên thuyền: hồi sinh ở thành, pld được xóa cho client");

// 8) lỗi tính hồi sinh (chỉ số hỏng): vẫn vào được nhân vật, giữ nguyên trạng thái chết
await put(0, {...chet(2), attr: {str: 1e300, dex: 1e300, vit: 1e300, eng: 1e300}}); // hpMax không còn là số nguyên an toàn
r = await call(B, "POST", "drink-stream", {o: 0});
assert.equal(r.status, 200, "lỗi hồi sinh không được chặn việc vào nhân vật: " + JSON.stringify(r.j));
assert.ok(r.j.nv.srv.chet, "giữ nguyên trạng thái chết khi không hồi sinh được");
ok("hồi sinh lỗi: vẫn vào được, giữ trạng thái chết");

console.log(`toi-chi-doc: ${pass} PASS`);
