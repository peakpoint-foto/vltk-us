// Hồi quy S10-3/4/5 (server-offline.mjs) + S10-1/2/7 (công cụ ghi dữ liệu): mọi thứ chạy trong thư mục tạm, không đụng save.json / index.json / JSON sinh thật.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vl-offline-"));
process.on("exit", () => { try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {} });
let n = 0;
const mk = () => { const d = path.join(tmpRoot, "t" + ++n); fs.mkdirSync(d, { recursive: true }); return d; };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- server-offline.mjs ----------
async function batDau(saveText) {
  const dir = mk();
  fs.copyFileSync(path.join(REPO, "server-offline.mjs"), path.join(dir, "server-offline.mjs"));
  if (saveText != null) fs.writeFileSync(path.join(dir, "save.json"), saveText);
  // PORT=0: child tự chọn cổng rồi báo qua stdout (không nhả cổng rồi tái bind).
  const child = spawn(process.execPath, [path.join(dir, "server-offline.mjs")], { cwd: dir, env: { ...process.env, PORT: "0", HOST: "127.0.0.1" }, stdio: ["ignore", "pipe", "ignore"] });
  const s = { dir, port: 0, child, save: path.join(dir, "save.json") };
  try {
    s.port = await new Promise((resolve, reject) => {
      let buf = "", xong = false;
      const t = setTimeout(() => reject(new Error("server-offline không báo cổng")), 10000);
      child.once("exit", () => reject(new Error("server-offline thoát sớm")));
      child.stdout.on("data", (c) => {
        if (xong) return;
        buf += c;
        const m = /Server đang chạy tại: http:\/\/localhost:(\d+)/.exec(buf);
        if (m) { xong = true; clearTimeout(t); resolve(Number(m[1])); }
      });
    });
    assert.ok(s.port > 0);
    const r = await req(s, "GET", "/api/toi");
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(JSON.parse(r.body).nv), "/api/toi của đúng child");
  } catch (e) { dung(s); throw e; }
  return s;
}
function req(s, method, url, body, ms = 5000) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
    const r = http.request({ host: "127.0.0.1", port: s.port, method, path: url, headers: data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}, timeout: ms }, (res) => {
      const ch = []; res.on("data", (c) => ch.push(c));
      res.on("end", () => resolve({ status: res.statusCode, body: Buffer.concat(ch).toString("utf8") }));
    });
    r.on("timeout", () => r.destroy(new Error("timeout " + method + " " + url)));
    r.on("error", reject);
    if (data) r.write(data);
    r.end();
  });
}
const dung = (s) => { try { s.child.kill(); } catch {} };
const files = (d) => fs.readdirSync(d).sort();
const HERO = { name: "A", lv: 5 };

// (a) save.json hỏng: không bị đè bằng dữ liệu rỗng, lần ghi kế tiếp cũng không mất bản hỏng
{
  const hong = '{"ten":"X","nv":[{"name":"Cu"},';
  const s = await batDau(hong);
  try {
    const toi = JSON.parse((await req(s, "GET", "/api/toi")).body);
    assert.deepEqual(toi.nv, [null, null, null], "save hỏng → dùng mặc định");
    const damaged = files(s.dir).filter((f) => /^save\.json\..*\.damaged$/.test(f));
    assert.equal(damaged.length, 1, "bản hỏng phải được đổi tên save.json.<ts>.damaged");
    assert.equal(fs.readFileSync(path.join(s.dir, damaged[0]), "utf8"), hong, "bản hỏng giữ nguyên nội dung");
    assert.equal((await req(s, "POST", "/api/nv/0", { hero: HERO })).status, 200);
    assert.equal(fs.readFileSync(path.join(s.dir, damaged[0]), "utf8"), hong, "ghi kế tiếp không đụng bản hỏng");
    assert.deepEqual(JSON.parse(fs.readFileSync(s.save, "utf8")).nv[0], HERO);
    assert.deepEqual(files(s.dir), [...damaged, "save.json", "server-offline.mjs"].sort(), "không để file tạm sau khi ghi");
  } finally { dung(s); }
}

// (a2) save.json không phải đối tượng có nv[] cũng coi là hỏng
{
  const s = await batDau("[1,2,3]");
  try {
    assert.deepEqual(JSON.parse((await req(s, "GET", "/api/toi")).body).nv, [null, null, null]);
    assert.equal(files(s.dir).filter((f) => /\.damaged$/.test(f)).length, 1);
  } finally { dung(s); }
}

// (b) slot / hero / kích thước body
{
  const s = await batDau(null);
  try {
    assert.equal((await req(s, "POST", "/api/nv/1", { hero: HERO })).status, 200);
    const truoc = fs.readFileSync(s.save, "utf8");
    for (const slot of ["-1", "abc", "3", "01", "1.5", "4294967294", "4000000000", ""]) {
      for (const m of ["POST", "PUT", "DELETE"]) {
        const r = await req(s, m, "/api/nv/" + slot, m === "DELETE" ? null : { hero: HERO });
        assert.equal(r.status, 400, `${m} nv/${slot} phải 400`);
      }
    }
    for (const bad of [{ hero: "x" }, { hero: [1] }, { hero: null }, { hero: 7 }, {}, "{hong", "null", "[]"]) {
      assert.equal((await req(s, "POST", "/api/nv/0", bad)).status, 400, "hero sai kiểu: " + JSON.stringify(bad));
      assert.equal((await req(s, "PUT", "/api/nv/0", bad)).status, 400);
    }
    assert.equal(fs.readFileSync(s.save, "utf8"), truoc, "save.json không đổi sau các request sai");
    assert.equal((await req(s, "PUT", "/api/nv/2", { hero: HERO })).status, 200);
    assert.deepEqual(JSON.parse(fs.readFileSync(s.save, "utf8")).nv[2], HERO, "PUT phải lưu ngay vào file");
    assert.equal((await req(s, "DELETE", "/api/nv/2")).status, 200);
    const nv = JSON.parse(fs.readFileSync(s.save, "utf8")).nv;
    assert.equal(nv.length, 3);
    assert.deepEqual(nv, [null, HERO, null]);

    // ghi lỗi (đích tạm là thư mục): trả 500, save cũ nguyên vẹn, không báo 200 khi chưa lưu; hết lỗi thì ghi lại được
    const luu = fs.readFileSync(s.save, "utf8");
    const chan = `${s.save}.${s.child.pid}.tam.bak`;
    fs.mkdirSync(chan);
    assert.equal((await req(s, "PUT", "/api/nv/0", { hero: { name: "KHONG-LUU" } })).status, 500, "ghi lỗi phải trả 500");
    assert.equal(fs.readFileSync(s.save, "utf8"), luu, "ghi lỗi: save cũ nguyên vẹn");
    fs.rmdirSync(chan);
    assert.equal((await req(s, "DELETE", "/api/nv/0")).status, 200, "hết lỗi thì ghi lại được");
    assert.equal(fs.readFileSync(s.save, "utf8"), luu);
    assert.deepEqual(files(s.dir), ["save.json", "server-offline.mjs"], "không để file tạm");

    const lon = await req(s, "POST", "/api/nv/0", '{"hero":{"x":"' + "a".repeat(2 * 1024 * 1024) + '"}}', 20000);
    assert.equal(lon.status, 413, "body > 1 MB phải 413");
    assert.equal(fs.readFileSync(s.save, "utf8"), JSON.stringify({ ...JSON.parse(truoc), nv: [null, HERO, null] }, null, 2));
    assert.equal((await req(s, "GET", "/api/toi")).status, 200, "server vẫn sống");
  } finally { dung(s); }
}

// (c) không đọc được save.json qua tên chuẩn hoá của Windows
{
  const s = await batDau(null);
  try {
    await req(s, "POST", "/api/nv/0", { hero: { name: "BIMAT" } });
    for (const p of ["/save.json", "/SAVE.JSON", "/save.json.", "/save.json%20", "/save.json..", "/save.json::$DATA", "/save.json.x.damaged", "/./save.json", "//save.json"]) {
      const r = await req(s, "GET", p);
      assert.ok(r.status !== 200 && !r.body.includes("BIMAT"), `GET ${p} không được lộ save.json (nhận ${r.status})`);
    }
    assert.equal((await req(s, "GET", "/server-offline.mjs")).status, 200, "file thường vẫn phục vụ được");
  } finally { dung(s); }
}

// ---------- tools/chuan-hoa/o-vat-pham.mjs ----------
{
  const t = mk();
  const put = (rel, text) => { const f = path.join(t, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
  for (const f of ["o-vat-pham.mjs", "lib.mjs", "lua.mjs"]) put("tools/chuan-hoa/" + f, fs.readFileSync(path.join(REPO, "tools/chuan-hoa", f)));
  put("assets/web/item/items.json", JSON.stringify({ items: [{ k: "a", c: [2, 3] }, { k: "b", c: [1, 1] }] }));
  put("assets/data/thuoc.json", JSON.stringify({ vat: { t1: { c: [1, 2] } } }));
  put("assets/data/vat-pham.json", JSON.stringify({ items: {} }));
  put("assets/data/ky-tran-cac.json", JSON.stringify({ the: [{ hang: [{ k: "k1", gia: 9 }] }], phucDuyen: [{ k: "p1", gia: 4 }] }));
  put("assets/data/do-vang.json", JSON.stringify({ vat: {} }));
  const SENT = "SENTINEL-KHONG-DUOC-GHI";
  const fo = put("backend/src/o-vat-pham.json", SENT), fk = put("backend/src/ktc-gia.json", SENT);
  const chay = (cwd, ...cl) => spawnSync(process.execPath, [path.join(t, "tools/chuan-hoa/o-vat-pham.mjs"), ...cl], { cwd, encoding: "utf8" });

  const kiem = chay(t);
  assert.equal(fs.readFileSync(fo, "utf8"), SENT, "không cờ: không được ghi o-vat-pham.json");
  assert.equal(fs.readFileSync(fk, "utf8"), SENT, "không cờ: không được ghi ktc-gia.json");
  assert.equal(kiem.status, 1, "không cờ: báo lệch bằng exit 1\n" + kiem.stderr);
  assert.match(kiem.stdout + kiem.stderr, /lệch/i);

  const sinh = chay(os.tmpdir(), "--sinh");   // cwd khác vẫn ghi đúng cây của file công cụ
  assert.equal(sinh.status, 0, sinh.stderr);
  assert.equal(fs.readFileSync(fo, "utf8"), JSON.stringify({ a: [2, 3], t1: [1, 2] }));
  assert.equal(fs.readFileSync(fk, "utf8"), JSON.stringify({ xu: { k1: 9 }, pd: { p1: 4 } }));
  const dung2 = chay(os.tmpdir(), "--kiem");
  assert.equal(dung2.status, 0, "sau --sinh thì --kiem đạt\n" + dung2.stdout + dung2.stderr);
}

// ---------- tools/kiem/tham-my-matrix.mjs ----------
{
  const chay = (...cl) => spawnSync(process.execPath, [path.join(REPO, "tools/kiem/tham-my-matrix.mjs"), ...cl], { cwd: tmpRoot, encoding: "utf8", timeout: 20000 });
  const xa = chay("--api", "http://example.invalid", "--xac-nhan");
  assert.equal(xa.status, 2);
  assert.match(xa.stderr, /localhost/i, "--api không phải localhost phải bị từ chối\n" + xa.stderr);
  const thieu = chay("--api", "http://localhost:9");
  assert.equal(thieu.status, 2);
  assert.match(thieu.stderr, /--xac-nhan/, "thiếu --xac-nhan phải bị từ chối\n" + thieu.stderr);
  assert.match(fs.readFileSync(path.join(REPO, "tools/kiem/tham-my-matrix.mjs"), "utf8"), /redirect:\s*"error"[\s\S]*?!r\.ok/, "fetch ghi: redirect error + dừng khi !ok");
}

// ---------- tools/kiem/asset-proxy.mjs ----------
{
  const src = fs.readFileSync(path.join(REPO, "tools/kiem/asset-proxy.mjs"), "utf8");
  assert.match(src, /listen\(3101,\s*"127\.0\.0\.1"/, "proxy chỉ nghe loopback");
  assert.doesNotMatch(src, /\/Volumes\//, "không còn đường dẫn macOS cứng");
  assert.doesNotMatch(src, /startsWith\(r\)/, "so thư mục bằng path.relative");
  assert.match(src, /realpathSync\(path\.join\(r, c\)\)/, "containment trên realpath của file");
  assert.match(src, /realpathSync\(path\.resolve\(r\)\)/, "containment trên realpath của root");
}

console.log("offline-an-toan: OK");
