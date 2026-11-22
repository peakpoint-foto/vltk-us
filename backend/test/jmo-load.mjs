import assert from "node:assert/strict";
import { GameMap } from "../../src/game/map.js";

const obs = Buffer.alloc(13).toString("base64");
const grid = { w: 100, h: 100, gw: 10, gh: 10, cw: 10, ch: 10, regions: 1, blocked: 0, obs };
const meta = (jmo = "c1", files = [jmo]) => ({
  maps: { [jmo]: { w: 100, h: 100, jmo, tiles: { dir: `full/${jmo}/`, size: 8, nx: 1, ny: 1, n: 1 } } },
  jmo: {},
  jmoFiles: files,
});

const realFetch = globalThis.fetch;
const deletedCache = [];
globalThis.location = { href: "https://local.test/game.html" };
globalThis.caches = { open: async () => ({ delete: async (k) => { deletedCache.push(k); return true; } }) };
globalThis.self = { caches: globalThis.caches };
const realSetTimeout = globalThis.setTimeout;
const calls = [];
let loiLan = 0;
let body = grid;
globalThis.fetch = async (url, opt) => {
  calls.push({ url: String(url), cache: opt?.cache });
  if (loiLan > 0) {
    loiLan--;
    return new Response("loi", { status: 500 });
  }
  return new Response(JSON.stringify(body), { status: 200 });
};
globalThis.setTimeout = (fn) => { fn(); return 0; };

try {
  let m = meta();
  let map = await GameMap.load(m, "c1");
  assert.ok(map.grid, "lazy jmo phải có grid");
  assert.equal(calls.length, 1, "lần đầu tải 1 lần");

  map = await GameMap.load(m, "c1");
  assert.ok(map.grid, "warm cache trong meta");
  assert.equal(calls.length, 1, "warm không tải lại");

  calls.length = 0;
  m = meta();
  loiLan = 1;
  map = await GameMap.load(m, "c1");
  assert.ok(map.grid, "retry lần 2 thành công");
  assert.equal(calls.length, 2, "phải retry đúng 1 lần");
  assert.match(calls[1].url, /\?l=/, "retry phải cache-bust");
  assert.equal(calls[1].cache, "no-store", "retry phải no-store");
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(deletedCache, ["/assets/web/map/full/jmo/c1.json"], "retry phải xoá cache jmo cũ");

  for (const bad of [null, {}, { ...grid, an: "!bad!" }, { ...grid, an: "AAAA" }]) {
    calls.length = 0;
    body = bad;
    m = meta();
    await assert.rejects(() => GameMap.load(m, "c1"), /không hợp lệ|Không tải/, "body hỏng phải throw");
    assert.equal(m.jmo.c1, undefined, "không được gán collision rỗng");
    assert.equal(calls.length, 5, "phải thử đủ THU_LAI");
  }

  body = grid;
  calls.length = 0;
  m = meta("c1", []);
  await assert.rejects(() => GameMap.load(m, "c1"), /manifest/, "thiếu jmoFiles phải throw");
  assert.equal(calls.length, 0, "thiếu manifest không được fetch");

  calls.length = 0;
  const c2 = { ...grid };
  m = { ...meta("c2"), maps: { c2: { w: 100, h: 100, jmo: "c2", tiles: { dir: "full/c2/", size: 8, nx: 1, ny: 1, n: 1 } } } };
  map = await GameMap.load(m, "c2");
  assert.ok(map.grid, "đổi bãi tải jmo mới");
  assert.equal(calls.length, 1);
} finally {
  globalThis.fetch = realFetch;
  globalThis.setTimeout = realSetTimeout;
}

const listeners = {};
globalThis.self = { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting() {}, clients: { claim: async () => {} } };
const kho = ["vl-tn-1", "vl-tn-2", "other"];
const daXoa = [];
globalThis.caches = { keys: async () => kho, delete: async (k) => { daXoa.push(k); return true; } };
await import("../../src/sw.js?activate");
let cho;
listeners.activate({ waitUntil: (p) => { cho = p; } });
await cho;
assert.deepEqual(daXoa.sort(), ["vl-tn-1"], "activate chỉ xoá kho vl-tn-* cũ");

console.log("jmo-load: ok");
