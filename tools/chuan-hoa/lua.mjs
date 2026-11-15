// Trình thông dịch Lua 4/5.0 tối giản (chỉ đủ cho script\npclevelscript\*.lua của máy chủ PC) — không cần cài gói.
// Hỗ trợ: function/local/if/elseif/while/for số/for in pairs/repeat/return/break, bảng, %upvalue, nối chuỗi, ép chuỗi->số.
// Hàm có sẵn: floor ceil abs mod min max getn strfind strsub strlen tonumber tostring format print Include.
const KW = new Set("and break do else elseif end false for function if in local nil not or repeat return then true until while".split(" "));
function lex(src) {
  const t = []; let i = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "\n" || c === " " || c === "\t" || c === "\r" || c === "﻿") { i++; continue; }
    if (c === "-" && src[i + 1] === "-") {
      if (src[i + 2] === "[" && src[i + 3] === "[") { const e = src.indexOf("]]", i + 4); i = e < 0 ? n : e + 2; continue; }
      while (i < n && src[i] !== "\n") i++; continue;
    }
    if (/[A-Za-z_\x80-￿]/.test(c)) { let j = i + 1; while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++; const w = src.slice(i, j); t.push(KW.has(w) ? { k: w } : { k: "name", v: w }); i = j; continue; }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1]))) {
      const m = /^(0x[0-9a-fA-F]+|[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?)/.exec(src.slice(i, i + 64)); t.push({ k: "num", v: Number(m[1]) }); i += m[1].length; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1, s = "";
      while (j < n && src[j] !== c) {
        if (src[j] === "\\") { const m = /^[0-9]{1,3}/.exec(src.slice(j + 1, j + 4)); if (m) { s += String.fromCharCode(+m[0]); j += 1 + m[0].length; continue; } const d = src[j + 1]; s += d === "n" ? "\n" : d === "t" ? "\t" : d === "r" ? "\r" : d; j += 2; } else s += src[j++];
      }
      t.push({ k: "str", v: s }); i = j + 1; continue;
    }
    if (c === "[" && src[i + 1] === "[") { const e = src.indexOf("]]", i + 2); t.push({ k: "str", v: src.slice(i + 2, e).replace(/^\r?\n/, "") }); i = e + 2; continue; }
    const two = src.slice(i, i + 3) === "..." ? "..." : src.slice(i, i + 2);
    if (["==", "~=", "<=", ">=", "..", "..."].includes(two)) { t.push({ k: two }); i += two.length; continue; }
    t.push({ k: c }); i++;
  }
  t.push({ k: "eof" }); return t;
}
function parse(src) {
  const T = lex(src); let p = 0;
  const pk = () => T[p], nx = () => T[p++], ac = (k) => (T[p].k === k ? T[p++] : null);
  const ex = (k) => { if (T[p].k !== k) throw new Error(`Lua: cần '${k}' gặp '${T[p].k}${T[p].v !== undefined ? " " + T[p].v : ""}' (token ${p})`); return T[p++]; };
  const blockEnd = () => ["end", "else", "elseif", "until", "eof"].includes(pk().k);
  function block() { const b = []; while (!blockEnd()) { if (pk().k === "return") { nx(); const e = blockEnd() || pk().k === ";" ? [] : exprList(); ac(";"); b.push({ t: "ret", e }); break; } const s = stat(); if (s) b.push(s); ac(";"); } return b; }
  function funcBody() { ex("("); const ps = []; let va = false; if (pk().k !== ")") do { if (ac("...")) { va = true; break; } ps.push(ex("name").v); } while (ac(",")); ex(")"); const b = block(); ex("end"); return { t: "fn", ps, va, b }; }
  function stat() {
    const k = pk().k;
    if (k === ";") { nx(); return null; }
    if (k === "if") { nx(); const cs = []; let c = expr(); ex("then"); cs.push([c, block()]); let els = null;
      while (true) { if (ac("elseif")) { c = expr(); ex("then"); cs.push([c, block()]); } else if (ac("else")) { els = block(); } else break; }
      ex("end"); return { t: "if", cs, els }; }
    if (k === "while") { nx(); const c = expr(); ex("do"); const b = block(); ex("end"); return { t: "while", c, b }; }
    if (k === "do") { nx(); const b = block(); ex("end"); return { t: "do", b }; }
    if (k === "repeat") { nx(); const b = block(); ex("until"); return { t: "rep", b, c: expr() }; }
    if (k === "break") { nx(); return { t: "brk" }; }
    if (k === "for") { nx(); const a = ex("name").v;
      if (ac("=")) { const s = expr(); ex(","); const e = expr(); const st = ac(",") ? expr() : null; ex("do"); const b = block(); ex("end"); return { t: "fornum", v: a, s, e, st, b }; }
      const ns = [a]; while (ac(",")) ns.push(ex("name").v); ex("in"); const es = exprList(); ex("do"); const b = block(); ex("end"); return { t: "forin", ns, es, b }; }
    if (k === "function") { nx(); let tgt = { t: "name", v: ex("name").v }, self = false;
      while (pk().k === "." || pk().k === ":") { const d = nx().k; const nm = ex("name").v; tgt = { t: "idx", o: tgt, i: { t: "k", v: nm } }; if (d === ":") { self = true; break; } }
      const f = funcBody(); if (self) f.ps.unshift("self"); return { t: "set", ts: [tgt], es: [f] }; }
    if (k === "local") { nx(); if (ac("function")) { const nm = ex("name").v; return { t: "localfn", nm, f: funcBody() }; }
      const ns = [ex("name").v]; while (ac(",")) ns.push(ex("name").v); const es = ac("=") ? exprList() : []; return { t: "local", ns, es }; }
    const e = suffixed();
    if (pk().k === "=" || pk().k === ",") { const ts = [e]; while (ac(",")) ts.push(suffixed()); ex("="); return { t: "set", ts, es: exprList() }; }
    if (e.t !== "call") throw new Error("Lua: câu lệnh không hợp lệ ở token " + p);
    return { t: "expr", e };
  }
  function exprList() { const l = [expr()]; while (ac(",")) l.push(expr()); return l; }
  function primary() {
    if (ac("(")) { const e = expr(); ex(")"); return { t: "par", e }; }
    if (ac("%")) return { t: "name", v: ex("name").v };
    return { t: "name", v: ex("name").v };
  }
  function args() {
    if (pk().k === "str") return [{ t: "k", v: nx().v }];
    if (pk().k === "{") return [table()];
    ex("("); const a = pk().k === ")" ? [] : exprList(); ex(")"); return a;
  }
  function suffixed() {
    let e = primary();
    for (;;) {
      const k = pk().k;
      if (k === ".") { nx(); e = { t: "idx", o: e, i: { t: "k", v: ex("name").v } }; }
      else if (k === "[") { nx(); const i = expr(); ex("]"); e = { t: "idx", o: e, i }; }
      else if (k === ":") { nx(); const nm = ex("name").v; e = { t: "call", f: { t: "idx", o: e, i: { t: "k", v: nm } }, a: args(), self: e }; }
      else if (k === "(" || k === "str" || k === "{") e = { t: "call", f: e, a: args() };
      else return e;
    }
  }
  function table() {
    ex("{"); const items = [];
    while (pk().k !== "}") {
      if (pk().k === "[") { nx(); const kk = expr(); ex("]"); ex("="); items.push({ kk, v: expr() }); }
      else if (pk().k === "name" && T[p + 1].k === "=") { const nm = nx().v; nx(); items.push({ kk: { t: "k", v: nm }, v: expr() }); }
      else items.push({ v: expr() });
      if (!ac(",") && !ac(";")) break;
    }
    ex("}"); return { t: "tbl", items };
  }
  function simple() {
    const k = pk().k;
    if (k === "num" || k === "str") return { t: "k", v: nx().v };
    if (k === "nil") { nx(); return { t: "k", v: undefined }; }
    if (k === "true") { nx(); return { t: "k", v: true }; }
    if (k === "false") { nx(); return { t: "k", v: false }; }
    if (k === "...") { nx(); return { t: "va" }; }
    if (k === "{") return table();
    if (k === "function") { nx(); return funcBody(); }
    return suffixed();
  }
  const BIN = { or: [1, 1], and: [2, 2], "<": [3, 3], ">": [3, 3], "<=": [3, 3], ">=": [3, 3], "~=": [3, 3], "==": [3, 3], "..": [5, 4], "+": [6, 6], "-": [6, 6], "*": [7, 7], "/": [7, 7], "%": [7, 7], "^": [10, 9] };
  function expr(lim = 0) {
    let e;
    const k = pk().k;
    if (k === "not" || k === "-" || k === "#") { nx(); e = { t: "un", op: k, e: expr(8) }; } else e = simple();
    for (;;) { const op = pk().k, b = BIN[op]; if (!b || b[0] <= lim) break; nx(); e = { t: "bin", op, a: e, b: expr(b[1]) }; }
    return e;
  }
  const b = block(); ex("eof"); return b;
}
// ---------- thực thi
export class LTable { constructor() { this.h = new Map(); } get(k) { return this.h.get(nk(k)); } set(k, v) { k = nk(k); if (v === undefined || v === null) this.h.delete(k); else this.h.set(k, v); } n() { let i = 0; while (this.h.has(i + 1)) i++; return i; } }
const nk = (k) => (typeof k === "string" && k !== "" && !isNaN(+k) && false ? +k : k);
const BRK = { brk: 1 };
class Ret { constructor(v) { this.v = v; } }
const truthy = (v) => v !== undefined && v !== null && v !== false;
const tonum = (v) => { if (typeof v === "number") return v; if (typeof v === "string" && v.trim() !== "" && !isNaN(+v)) return +v; return undefined; };
const arith = (v, op) => { const x = tonum(v); if (x === undefined) throw new Error(`Lua: phép ${op} trên giá trị không phải số (${JSON.stringify(v)})`); return x; };
function luaPat(p) { // chuyển mẫu Lua đơn giản sang RegExp
  let r = ""; for (let i = 0; i < p.length; i++) { const c = p[i];
    if (c === "%") { const d = p[++i]; r += { d: "\\d", a: "[A-Za-z]", s: "\\s", w: "\\w", l: "[a-z]", u: "[A-Z]", p: "[!-/:-@\\[-`{-~]" }[d] || "\\" + d; }
    else if (c === "-") r += "*?"; else if ("|\\/{}".includes(c)) r += "\\" + c; else r += c; }
  return new RegExp(r);
}
export class Lua {
  constructor(opts = {}) {
    this.G = new Map(); this.hoist = !!opts.hoist; this.doc = opts.doc || (() => { throw new Error("Include không có trình đọc tệp"); }); this.daNap = new Set();
    const G = this.G, f = (fn) => ({ js: fn });
    const def = { floor: (x) => Math.floor(arith(x)), ceil: (x) => Math.ceil(arith(x)), abs: (x) => Math.abs(arith(x)), mod: (a, b) => { a = arith(a); b = arith(b); return a - Math.floor(a / b) * b; },
      min: (...a) => Math.min(...a.map((x) => arith(x))), max: (...a) => Math.max(...a.map((x) => arith(x))), sqrt: (x) => Math.sqrt(arith(x)),
      getn: (t) => (t instanceof LTable ? t.n() : 0), tonumber: (x) => tonum(x), tostring: (x) => str(x), strlen: (s) => String(s).length,
      strsub: (s, i = 1, j = -1) => { s = str(s); const L = s.length; i = arith(i); j = arith(j); if (i < 0) i = L + i + 1; if (j < 0) j = L + j + 1; if (i < 1) i = 1; if (j > L) j = L; return i > j ? "" : s.slice(i - 1, j); },
      strfind: (s, pat, init = 1, plain) => { s = str(s); pat = str(pat); init = arith(init); const from = init < 0 ? Math.max(0, s.length + init) : init - 1;
        if (plain || !/[\^$*+?.()[\]%-]/.test(pat)) { const k = s.indexOf(pat, from); return k < 0 ? undefined : [k + 1, k + pat.length]; }
        const m = luaPat(pat).exec(s.slice(from)); return m ? [from + m.index + 1, from + m.index + m[0].length] : undefined; },
      format: (fm, ...a) => { let i = 0; return str(fm).replace(/%[-0-9.]*([dsfx%])/g, (m, c) => (c === "%" ? "%" : c === "d" ? String(Math.trunc(arith(a[i++]))) : c === "f" ? String(arith(a[i++])) : str(a[i++]))); },
      print: () => undefined, type: (x) => (x === undefined || x === null ? "nil" : typeof x === "number" ? "number" : typeof x === "string" ? "string" : typeof x === "boolean" ? "boolean" : x instanceof LTable ? "table" : "function"), random: (a, b) => (b === undefined ? (a === undefined ? 0.5 : 1) : arith(a)),
      Include: (path) => { this.include(str(path)); }, IncludeLib: () => undefined,
      pairs: (t) => { const ks = t instanceof LTable ? [...t.h.keys()] : []; let i = 0; return [f(() => (i < ks.length ? [ks[i], t.h.get(ks[i++])] : [undefined])), t, undefined]; },
    };
    for (const [k, v] of Object.entries(def)) G.set(k, f(v));
    G.set("ipairs", G.get("pairs"));
    G.set("tinsert", f((t, a, b) => { if (!(t instanceof LTable)) return; if (b === undefined) t.set(t.n() + 1, a); else { const n = t.n(); for (let i = n; i >= a; i--) t.set(i + 1, t.get(i)); t.set(a, b); } }));
    G.set("tremove", f((t, a) => { if (!(t instanceof LTable)) return; const n = t.n(); a = a ?? n; const v = t.get(a); for (let i = a; i < n; i++) t.set(i, t.get(i + 1)); t.set(n, undefined); return v; }));
    G.set("strupper", f((s) => str(s).toUpperCase())); G.set("strlower", f((s) => str(s).toLowerCase()));
  }
  include(path) { const key = path.toLowerCase().replace(/\//g, "\\"); if (this.daNap.has(key)) return; this.daNap.add(key); this.run(this.doc(key), key); }
  // hoist: định nghĩa mọi hàm cấp đầu tệp TRƯỚC khi chạy (mô phỏng trạng thái Lua dùng chung đã có hàm từ tệp khác)
  run(src, ten = "?") { let ast; try { ast = parse(src); } catch (e) { throw new Error(`${ten}: ${e.message}`); } if (this.hoist) for (const st of ast) if (st.t === "set" && st.es[0] && st.es[0].t === "fn" && st.ts[0].t === "name") this.G.set(st.ts[0].v, { f: st.es[0], env: null }); this.exec(ast, null); }
  get(name) { const v = this.G.get(name); return v; }
  call(fn, args) { if (typeof fn === "string") fn = this.G.get(fn); if (!fn) throw new Error("Lua: không có hàm"); return this.callv(fn, args)[0]; }
  callv(fn, args) {
    if (!fn) throw new Error("Lua: gọi giá trị nil");
    if (fn.js) { const r = fn.js(...args); return Array.isArray(r) ? r : [r]; }
    if (!fn.f) throw new Error("Lua: gọi giá trị không phải hàm (" + (fn instanceof LTable ? "bảng" : typeof fn) + ")");
    const sc = { v: new Map(), up: fn.env };
    fn.f.ps.forEach((nm, i) => sc.v.set(nm, args[i]));
    if (fn.f.va) { const t = new LTable(); args.slice(fn.f.ps.length).forEach((x, i) => t.set(i + 1, x)); t.set("n", args.length - fn.f.ps.length); sc.v.set("arg", t); }
    const r = this.exec(fn.f.b, sc); return r instanceof Ret ? r.v : [];
  }
  look(sc, nm) { for (let s = sc; s; s = s.up) if (s.v.has(nm)) return s; return null; }
  exec(b, sc) {
    for (const s of b) {
      const r = this.st(s, sc); if (r) return r;
    }
    return null;
  }
  st(s, sc) {
    switch (s.t) {
      case "ret": return new Ret(this.list(s.e, sc));
      case "brk": return BRK;
      case "expr": this.ev(s.e, sc, true); return null;
      case "local": { const v = this.list(s.es, sc); const ns = { v: new Map(), up: sc }; // khai báo trong khối hiện tại
        if (sc) s.ns.forEach((n, i) => sc.v.set(n, v[i])); else s.ns.forEach((n, i) => this.G.set(n, v[i])); return null; }
      case "localfn": { const fo = { f: s.f, env: sc }; if (sc) sc.v.set(s.nm, fo); else this.G.set(s.nm, fo); fo.env = sc; return null; }
      case "set": { const v = this.list(s.es, sc); s.ts.forEach((t, i) => this.assign(t, v[i], sc)); return null; }
      case "if": { for (const [c, b] of s.cs) if (truthy(this.ev(c, sc))) return this.exec(b, { v: new Map(), up: sc }); return s.els ? this.exec(s.els, { v: new Map(), up: sc }) : null; }
      case "while": { while (truthy(this.ev(s.c, sc))) { const r = this.exec(s.b, { v: new Map(), up: sc }); if (r === BRK) break; if (r) return r; } return null; }
      case "do": return this.exec(s.b, { v: new Map(), up: sc });
      case "rep": { for (;;) { const inner = { v: new Map(), up: sc }; const r = this.exec(s.b, inner); if (r === BRK) break; if (r) return r; if (truthy(this.ev(s.c, inner))) break; } return null; }
      case "fornum": { const a = arith(this.ev(s.s, sc)), e = arith(this.ev(s.e, sc)), st = s.st ? arith(this.ev(s.st, sc)) : 1;
        for (let i = a; st > 0 ? i <= e : i >= e; i += st) { const inner = { v: new Map([[s.v, i]]), up: sc }; const r = this.exec(s.b, inner); if (r === BRK) break; if (r) return r; } return null; }
      case "forin": { let [f, st0] = this.list(s.es, sc); let ctl;
        if (f instanceof LTable) { const t = f; const ks = [...t.h.keys()]; let i = 0; f = { js: () => (i < ks.length ? [ks[i], t.h.get(ks[i++])] : [undefined]) }; } // Lua 4: for k, v in bảng do
        for (;;) { const vs = this.callv(f, [st0, ctl]); if (vs[0] === undefined || vs[0] === null) break; ctl = vs[0]; const inner = { v: new Map(s.ns.map((n, i) => [n, vs[i]])), up: sc }; const r = this.exec(s.b, inner); if (r === BRK) break; if (r) return r; } return null; }
    }
    throw new Error("Lua: lệnh lạ " + s.t);
  }
  assign(t, v, sc) {
    if (t.t === "name") { const s = this.look(sc, t.v); if (s) s.v.set(t.v, v); else if (v === undefined) this.G.delete(t.v); else this.G.set(t.v, v); return; }
    if (t.t === "idx") { const o = this.ev(t.o, sc); if (!(o instanceof LTable)) throw new Error("Lua: gán chỉ số vào giá trị không phải bảng"); o.set(this.ev(t.i, sc), v); return; }
    throw new Error("Lua: không gán được");
  }
  list(es, sc) {
    const out = [];
    es.forEach((e, i) => { if (i === es.length - 1 && (e.t === "call" || e.t === "va")) out.push(...this.multi(e, sc)); else out.push(this.ev(e, sc)); });
    return out;
  }
  multi(e, sc) {
    if (e.t === "va") { const s = this.look(sc, "arg"); const t = s && s.v.get("arg"); const r = []; if (t) for (let i = 1; i <= t.n(); i++) r.push(t.get(i)); return r; }
    const f = this.ev(e.f, sc); const a = this.list(e.a, sc); if (e.self) a.unshift(this.ev(e.self, sc));
    if (!f) throw new Error("Lua: gọi hàm nil: " + (e.f.v || (e.f.i && e.f.i.v) || "?"));
    if (!f.js && !f.f) throw new Error("Lua: gọi giá trị không phải hàm: " + (e.f.v || (e.f.i && e.f.i.v) || e.f.t));
    return this.callv(f, a);
  }
  ev(e, sc) {
    switch (e.t) {
      case "k": return e.v;
      case "name": { const s = this.look(sc, e.v); return s ? s.v.get(e.v) : this.G.get(e.v); }
      case "par": return this.ev(e.e, sc);
      case "idx": { const o = this.ev(e.o, sc); if (typeof o === "string") return undefined; if (!(o instanceof LTable)) throw new Error("Lua: chỉ số trên giá trị không phải bảng: " + (e.o.v || "?")); return o.get(this.ev(e.i, sc)); }
      case "call": return this.multi(e, sc)[0];
      case "va": return this.multi(e, sc)[0];
      case "fn": return { f: e, env: sc };
      case "tbl": { const t = new LTable(); let n = 1; e.items.forEach((it, i) => { if (it.kk) t.set(this.ev(it.kk, sc), this.ev(it.v, sc)); else if (i === e.items.length - 1 && (it.v.t === "call" || it.v.t === "va")) for (const x of this.multi(it.v, sc)) t.set(n++, x); else t.set(n++, this.ev(it.v, sc)); }); return t; }
      case "un": { const v = this.ev(e.e, sc); if (e.op === "not") return !truthy(v); if (e.op === "-") return -arith(v, "-"); return v instanceof LTable ? v.n() : String(v).length; }
      case "bin": {
        const op = e.op;
        if (op === "and") { const a = this.ev(e.a, sc); return truthy(a) ? this.ev(e.b, sc) : a; }
        if (op === "or") { const a = this.ev(e.a, sc); return truthy(a) ? a : this.ev(e.b, sc); }
        const a = this.ev(e.a, sc), b = this.ev(e.b, sc);
        switch (op) {
          case "+": return arith(a, op) + arith(b, op); case "-": return arith(a, op) - arith(b, op); case "*": return arith(a, op) * arith(b, op);
          case "/": return arith(a, op) / arith(b, op); case "%": { const x = arith(a), y = arith(b); return x - Math.floor(x / y) * y; } case "^": return Math.pow(arith(a), arith(b));
          case "..": return str(a) + str(b);
          case "==": return a === b || (a == null && b == null); case "~=": return !(a === b || (a == null && b == null));
          case "<": return cmp(a, b) < 0; case ">": return cmp(a, b) > 0; case "<=": return cmp(a, b) <= 0; case ">=": return cmp(a, b) >= 0;
        }
      }
    }
    throw new Error("Lua: biểu thức lạ " + e.t);
  }
}
function str(v) { if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(+v.toPrecision(14)); if (v === undefined || v === null) return "nil"; return String(v); }
function cmp(a, b) { if (typeof a === "number" && typeof b === "number") return a - b; if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0; throw new Error(`Lua: so sánh ${typeof a} với ${typeof b}`); }
export { parse, str as luaStr };
