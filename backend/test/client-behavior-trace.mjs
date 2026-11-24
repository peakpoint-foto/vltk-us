import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { keyName, parseCmd, Hotkeys } from "../../src/game/hotkeys.js";
import { UiWindow } from "../../src/game/uiwin.js";
import { TravelQueue } from "../../src/game/travel-queue.js";
import { sendTravel } from "../../src/game/travel-client.js";
import { Net } from "../../src/game/net.js";
import { Hud } from "../../src/game/hud.js";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const trace = [];

function el(tag = "div") {
  const e = {
    tag, nodeType: 1, children: [], style: {}, dataset: {}, textContent: "", title: "", className: "", isConnected: true, scrollWidth: 0,
    listeners: {}, offsetLeft: 0, offsetTop: 0,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      contains(c) { return this._s.has(c); },
      toggle(c, on) { if (on === undefined) return this._s.has(c) ? (this._s.delete(c), false) : (this._s.add(c), true); on ? this._s.add(c) : this._s.delete(c); return on; },
    },
    style: {},
    appendChild(c) { this.children.push(c); return c; },
    replaceChildren(...c) { this.children = c; },
    setAttribute(k, v) { this[k] = v; },
    addEventListener(t, f) { (this.listeners[t] ||= []).push(f); },
    getBoundingClientRect() { return { left: 10, top: 10, width: 100, height: 100, right: 110, bottom: 110 }; },
    closest() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    matches() { return false; },
  };
  e.style = new Proxy({}, { get: (o, k) => (k === "setProperty" ? (a, b) => { o[a] = b; } : o[k]), set: (o, k, v) => ((o[k] = v), true) });
  return e;
}

const body = el("body");
body.classList.add("ui-v5");
body.classList.contains = (c) => c === "ui-v5";
globalThis.MutationObserver = class { observe() {} };
globalThis.requestAnimationFrame = (f) => f();
globalThis.document = { body, createElement: el, elementFromPoint: () => el(), addEventListener() {}, documentElement: { classList: { add() {} } }, querySelector: () => null };
globalThis.window = globalThis;
globalThis.location = { search: "?dt=0", hostname: "local.test", origin: "https://local.test", reload() {} };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { chamGiu } = await import("../../src/game/chamgiu.js");
const winListeners = {};
globalThis.addEventListener = (t, f) => { (winListeners[t] ||= []).push(f); };
globalThis.removeEventListener = (t, f) => { winListeners[t] = (winListeners[t] || []).filter((x) => x !== f); };
globalThis.innerWidth = 1024;
globalThis.innerHeight = 768;
globalThis.MouseEvent = class { constructor(t, o) { Object.assign(this, o, { type: t }); } };

trace.push(["boot", "client module imports"]);

const act = [];
const calls = {
  open: (n) => act.push(["open", n]), toggle: (n) => act.push(["toggle", n]), focusChat: () => act.push(["focus"]),
  clearChat: () => act.push(["clear"]), skill: (i) => act.push(["skill", i]), useItem: (i) => act.push(["use", i]),
  phrase: (i) => act.push(["phrase", i]), move: (d) => act.push(["move", d]), turn: (d) => act.push(["turn", d]),
  zoom: (d) => act.push(["zoom", d]), exit: () => act.push(["exit"]), screenshot: () => act.push(["shot"]), todo: (t) => act.push(["todo", t]),
};
const K = new Hotkeys([
  { key: "Q", cmd: "Open([[status]])" },
  { key: "Ctrl+1", cmd: "ShortcutSkill(0)" },
  { key: "Space", cmd: "Focus()" },
], calls);
const ev = (code, mods = {}) => ({ code, shiftKey: false, ctrlKey: false, altKey: false, preventDefault() { this.prevented = true; }, ...mods });
assert.equal(keyName({ code: "KeyQ" }), "Q");
assert.equal(keyName({ code: "Digit1", ctrlKey: true }), "Ctrl+1");
assert.equal(keyName({ code: "Equal", shiftKey: true }), "+");
assert.deepEqual(parseCmd("MoveTo(16, 0)"), ["MoveTo", [16, 0]]);
const e1 = ev("KeyQ");
assert.equal(K.handle(e1), true, "phím tắt client phải được xử lý");
assert.equal(e1.prevented, true);
assert.deepEqual(act.at(-1), ["open", "status"]);
const e2 = ev("Digit1", { ctrlKey: true });
assert.equal(K.handle(e2), true);
assert.deepEqual(act.at(-1), ["skill", 0]);
const e3 = ev("Space");
assert.equal(K.handle(e3), true);
assert.deepEqual(act.at(-1), ["focus"]);
trace.push(["input", "desktop", "Q", "Ctrl+1", "Space"]);
const no = ev("KeyZ");
assert.equal(K.handle(no), false, "phím không gắn việc không bị chặn");
assert.equal(no.prevented, undefined);

const clickEl = el("div");
clickEl.classList.add("jw-link");
let clicked = 0;
const mgr = { root: el("div"), base: "assets/ui/win/", offY: 0, wins: {} };
mgr.root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1024, height: 768, right: 1024, bottom: 768 });
const def = { n: "Test", order: ["Btn", "Info"], sec: { Main: { x: 0, y: 0, w: 100, h: 100, trans: 0, moveable: 1 }, Btn: { x: 0, y: 0, w: 20, h: 20, label: "Bấm" }, Info: { x: 0, y: 30, w: 50, h: 14, text: "Chữ" } }, pages: {} };
const w = new UiWindow(mgr, "test", def);
assert.equal(w.el.style.backgroundColor, "var(--v5-panel-solid)", "trans:0 + V5 phải fill");
w.on("Btn", () => clicked++);
w.node("Btn").onclick({ stopPropagation() {} });
assert.equal(clicked, 1, "click phải gọi callback");
w.node("Btn").onmouseenter();
assert.equal(w.item("Btn").over, true, "hover phải cập nhật trạng thái");
w.node("Btn").onmouseleave();
assert.equal(w.item("Btn").over, false);
w.node("Btn").onmousedown({ preventDefault() {} });
assert.equal(w.item("Btn").s.label, "Bấm");
trace.push(["window", "create", "trans0", "hover", "click"]);

const down = w.el.listeners.mousedown[0];
down({ target: w.el, clientX: 10, clientY: 10, preventDefault() {} });
for (const f of winListeners.mousemove || []) f({ clientX: 40, clientY: 30 });
assert.equal(w.el.style.left, "30px", "drag ngang");
assert.equal(w.el.style.top, "20px", "drag dọc");
for (const f of winListeners.mouseup || []) f();
trace.push(["window", "drag", "30", "20"]);

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m }; };
const st = store(), q = new TravelQueue(st), cid = 7, stream = "123e4567-e89b-42d3-a456-426614174000";
const opened = (epoch = 0) => ({ drinks: { v: 2, cid, stream, acks: { [stream]: 1 } }, nv: { srv: { travel: { cid, streams: { [stream]: { seq: epoch } } } } } });
assert.equal(q.open("hero1"), true);
assert.equal(q.bind(opened()), true);
const hero = { viTri: { z: 19 }, srv: { travelEpoch: 0 } };
const p1 = q.prepare({ kind: "farm", z: 53 }, hero);
assert.equal(p1.intent.epoch, 0);
assert.equal(p1.intent.seq, 1);
const reply = (p, epoch = 0) => ({ travel: { cid, stream, seq: p.intent.seq }, character: { cid, ver: 2 }, nv: { viTri: { z: 53, x: 1, y: 2 } }, di: { z: 53, at: [1, 2] } });
assert.deepEqual(q.complete(reply(p1)), { ok: true, persisted: true });
assert.equal(q.pending, null);
trace.push(["travel", "prepare", "complete", "epoch0"]);

const p2 = q.prepare({ kind: "town", z: 1 }, { viTri: { z: 53 }, srv: { travelEpoch: 0 } });
let sent = 0;
const timeout = await sendTravel(q, () => new Promise(() => { sent++; }), { timeoutMs: 5 }).then(() => "ok", (e) => e.net ? "net" : "err");
assert.equal(timeout, "net");
assert.deepEqual(q.pending, p2, "timeout phải giữ nguyên packet để replay");
trace.push(["travel", "timeout", "retained"]);
assert.deepEqual(await sendTravel(q, async (packet) => { assert.deepEqual(packet, p2); return reply(p2); }), reply(p2));
trace.push(["travel", "replay", "complete"]);

const p3 = q.prepare({ kind: "farm", z: 19 }, { viTri: { z: 1 }, srv: { travelEpoch: 1 } });
assert.equal(p3.intent.epoch, 1, "đổi map/epoch phải vào packet");
const st2 = new TravelQueue(st);
assert.equal(st2.open("hero1"), true);
assert.deepEqual(st2.pending, p3, "reconnect phải đọc lại packet bền");
assert.equal(st2.bind(opened()), true);
assert.deepEqual(await sendTravel(st2, async (packet) => { assert.deepEqual(packet, p3); return reply(p3); }), reply(p3));
trace.push(["travel", "reconnect", "replay", "epoch1"]);

assert.equal(q.open("hero2"), true);
assert.equal(q.pending, null, "đổi nhân vật phải bỏ packet của phiên cũ");
trace.push(["session", "switch", "hero2"]);

const main = read("src/game/main.js");
const at = (s) => { const i = main.indexOf(s); assert.ok(i >= 0, "main.js thiếu " + s); return i; };
const boot = ["dangKySW()", "LOADING.start", "startScreen().finally"];
for (let i = 1; i < boot.length; i++) assert.ok(at(boot[i - 1]) < at(boot[i]), "boot order: " + boot[i - 1] + " -> " + boot[i]);
assert.ok(at("await Net.check()") < at("else loginScreen();") && at("else loginScreen();") < at('show("s-login")'), "login order: check -> login -> screen");
const ackFalse = at("reviveAck = false; // chết lần mới");
const ackTrue = at("reviveAck = true; w.hide();");
const ackIgnore = at("const sot=reviveAck&&health&&health.hp<=0;");
assert.ok(ackFalse < ackTrue && ackTrue < ackIgnore, "reviveAck: chết -> xác nhận hồi sinh -> bỏ hp0 cũ");
assert.match(main, /localStorage\.getItem\("vl_uiV5"\)|vl_uiV5/, "thiếu cờ UI V5");
const hudSrc = read("src/game/hud.js");
assert.match(hudSrc, /mmX0 = Math\.min\(MM\.x, MM\.pos\.x\)/, "minimap overlay phải giữ neo phải");
assert.match(hudSrc, /this\.mmCv/, "minimap overlay phải vẽ canvas riêng");
const dt = read("src/game/dienthoai.js");
assert.match(dt, /body\.dt/, "mobile phải bật body.dt");
assert.match(read("src/game/chamgiu.js"), /addEventListener\("touchstart"/, "mobile thiếu touchstart");
trace.push(["contract", "boot", "reviveAck", "ui-v5", "minimap", "mobile"]);

const touchTarget = el("div");
touchTarget.closest = (sel) => (sel.includes("#jxwin") || sel.includes("#jxhud") ? touchTarget : null);
const touchEvents = [];
touchTarget.dispatchEvent = (e) => { touchEvents.push(e.type); return true; };
const touchTimers = [];
const realTimeout = globalThis.setTimeout, realInterval = globalThis.setInterval, realClearInterval = globalThis.clearInterval, realClearTimeout2 = globalThis.clearTimeout;
globalThis.setTimeout = (fn, ms) => { touchTimers.push({ fn, ms }); return touchTimers.length; };
globalThis.clearTimeout = () => {};
globalThis.setInterval = () => 0;
globalThis.clearInterval = () => {};
try {
  const G = { itTip: { style: { display: "none" }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }) }, skTip: { style: { display: "none" } }, tipHint: "", _hideTip() {}, _hideSkTip() {} };
  const W = { base: "assets/ui/", M: { market: { sec: { MarketGoods_Buy: { img: { w: 53, h: 20, n: 1, file: "x.png" } } } }, faction: { pages: { base: { sec: { BtnPrevPage: { img: { w: 70, h: 20, n: 1, file: "y.png" } } } }, workshop: { sec: { BtnLearnWorkshop: { img: { w: 98, h: 20, n: 1, file: "z.png" } } } } } } } };
  chamGiu(() => G, () => false, W);
  const start = winListeners.touchstart.at(-1);
  start({ target: touchTarget, touches: [{ clientX: 10, clientY: 10 }], preventDefault() {} });
  touchTimers.at(-1).fn();
  assert.deepEqual(touchEvents, ["mouseover", "mousemove"], "đè giữ phải phát mouseover/mousemove");
  G.itTip.style.display = "block"; G.tipHint = "Bấm: Dùng";
  start({ target: touchTarget, touches: [{ clientX: 20, clientY: 20 }], preventDefault() {} });
  touchTimers.at(-1).fn();
  const hang = document.body.children.at(-1);
  assert.ok(hang && hang.children.some((c) => String(c.className).includes("dt-hn")), "ô xem mở phải dựng nút .dt-hn");
  trace.push(["mobile", "touch", "hold", "buttons"]);
} finally {
  globalThis.setTimeout = realTimeout;
  globalThis.clearTimeout = realClearTimeout2;
  globalThis.setInterval = realInterval;
  globalThis.clearInterval = realClearInterval;
}

const mm = JSON.parse(read("assets/ui/hud/hud.json")).minimap;
const mmCalls = [];
const ctx = {
  fillRect: (...a) => mmCalls.push(["fillRect", ...a]), drawImage: (...a) => mmCalls.push(["drawImage", ...a]),
  beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillStyle: "", strokeStyle: "", lineWidth: 1,
};
const fakeHud = {
  el: {}, mmMap: { key: "c1", toClient: (x, y) => [x, y] }, M: { minimap: mm }, mmImg: { width: 1024, height: 1024 },
  mmCv: { width: mm.rect.w, height: mm.rect.h, getContext: () => ctx }, mmFree: null, mmView: null, mm: { querySelector: () => ({ textContent: "" }) },
};
Hud.prototype.drawMinimap.call(fakeHud, { player: { x: 500, y: 500 }, mobs: [{ alive: true, x: 100, y: 100 }], others: [{ x: 200, y: 200 }], path: [] });
const draw = mmCalls.find((c) => c[0] === "drawImage");
assert.ok(draw && draw[1] === fakeHud.mmImg && Number.isFinite(draw[2]) && Number.isFinite(draw[3]), "minimap phải vẽ ảnh nền đúng ảnh/toạ độ");
assert.ok(mmCalls.filter((c) => c[0] === "fillRect").length >= 3, "minimap phải vẽ nền + mob + other");
assert.ok(Number.isFinite(fakeHud.mmView.x) && Number.isFinite(fakeHud.mmView.y), "minimap phải tính view");
trace.push(["minimap", "canvas", "draw"]);

const wsUrls = [], wsSent = [], timers = [];
class FakeWS {
  constructor(url) { this.url = String(url); this.readyState = 0; wsUrls.push(this.url); }
  send(d) { wsSent.push(d); }
  close() { this.readyState = 3; }
}
const realWebSocket = globalThis.WebSocket, realLocation = globalThis.location;
globalThis.WebSocket = FakeWS;
globalThis.location = { origin: "https://local.test" };
const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout;
globalThis.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
globalThis.clearTimeout = () => {};
try {
  Net.wsDong(); Net.me = { ten: "net" };
  Net.wsMo({ t: "vao", o: 0, zone: 53 });
  assert.equal(wsUrls.at(-1), "wss://local.test/api/ws?zone=53");
  const ws1 = Net.ws; ws1.readyState = 1; ws1.onopen();
  assert.equal(wsSent.at(-1), JSON.stringify({ t: "vao", o: 0, zone: 53 }));
  assert.equal(Net.wsGui({ t: "danh" }), true);
  ws1.onclose();
  assert.equal(timers.at(-1).ms, 1000, "reconnect lần 1 sau 1s");
  timers.at(-1).fn();
  assert.equal(wsUrls.length, 2, "phải mở socket mới");
  Net.ws.readyState = 0; Net.ws.onclose();
  assert.equal(timers.at(-1).ms, 2000, "backoff 2s khi lỗi liên tiếp");
  timers.at(-1).fn();
  assert.equal(wsUrls.length, 3);
  timers.at(-1).fn();
  assert.equal(wsUrls.length, 3);
  Net.ws.readyState = 0; Net.ws.onclose();
  assert.equal(timers.at(-1).ms, 4000, "backoff 4s");
  trace.push(["net", "ws", "53", "reconnect 1s/2s/4s"]);
  timers.at(-1).fn();
  assert.equal(wsUrls.length, 4);
  const retries = timers.length;
  Net.ws.readyState = 3; Net.ws.onclose({ code: 1008, reason: "qua nhieu tin" });
  assert.equal(timers.length, retries + 1, "1008 (quá tải / rời bãi) là tạm thời: vẫn nối lại");
  timers.at(-1).fn();
  assert.equal(wsUrls.length, 5);
  const open5 = wsUrls.length, sessionWs = Net.ws;
  sessionWs.readyState = 3; sessionWs.onclose({ code: 4001, reason: "het-phien" });
  assert.equal(Net.ws, null);
  assert.equal(timers.length, retries + 1, "4001 (mất phiên): không hẹn nối lại");
  assert.equal(wsUrls.length, open5, "4001: không mở socket mới");
  Net.wsMo({ t: "vao", o: 0, zone: 53 });
  assert.equal(wsUrls.length, open5 + 1, "caller chủ động wsMo lại vẫn mở được");
  const kicked = Net.ws, beforeKick = timers.length;
  kicked.readyState = 3; kicked.onclose({ code: 4001, reason: "bi-da" });
  assert.equal(Net.ws, null);
  assert.equal(timers.length, beforeKick + 1, "4001/bi-da (admin chỉ đá khỏi phòng, phiên còn): vẫn nối lại");
  timers.at(-1).fn();
  assert.equal(wsUrls.length, open5 + 2, "bi-da: mở socket mới");
  const fresh = Net.ws, beforeStale = timers.length, urlsBeforeStale = wsUrls.length;
  sessionWs.onclose({ code: 4001, reason: "het-phien" });
  kicked.onclose({ code: 4001, reason: "het-phien" });
  assert.equal(Net.ws, fresh, "socket cũ đóng muộn không đụng socket mới");
  assert.equal(timers.length, beforeStale, "socket cũ không hẹn nối lại");
  assert.equal(wsUrls.length, urlsBeforeStale);
  assert.deepEqual(Net._wsVao, { t: "vao", o: 0, zone: 53 }, "socket cũ không xoá _wsVao của socket mới");
} finally {
  Net.wsDong();
  Net.me = null;
  globalThis.WebSocket = realWebSocket;
  globalThis.location = realLocation;
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
}

let fetchCalls = 0, wsCalls = 0;
globalThis.fetch = () => { fetchCalls++; throw Error("client trace không được gọi remote"); };
globalThis.WebSocket = class { constructor() { wsCalls++; throw Error("client trace không được mở WS thật"); } };
assert.equal(fetchCalls + wsCalls, 0, "trace phải offline");
trace.push(["offline", "no-remote"]);

if (process.env.UPDATE_GOLDEN === "1") {
  mkdirSync(new URL("./fixtures/", import.meta.url), { recursive: true });
  writeFileSync(new URL("./fixtures/client-behavior-trace.json", import.meta.url), JSON.stringify({ trace }, null, 2) + "\n");
  console.log(`client-behavior-trace: đã ghi fixture (${trace.length} mốc)`);
  process.exit(0);
}
const fixture = JSON.parse(read("backend/test/fixtures/client-behavior-trace.json"));
assert.deepEqual(trace, fixture.trace, "client behavior trace lệch fixture");
const mutated = structuredClone(fixture);
mutated.trace[1][2] = "sai";
assert.throws(() => assert.deepEqual(trace, mutated), "đột biến trace phải làm test đỏ");
assert.deepEqual(trace, structuredClone(trace), "trace phải ổn định trong cùng process");
console.log(`client-behavior-trace: ${trace.length} mốc, input/window/travel/reconnect/offline`);
