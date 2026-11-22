// Bộ chạy portal cục bộ cho test và chụp màn hình: Worker thật (backend/src/index.js) + D1 giả lập
// bằng node:sqlite + R2 giả lập trong bộ nhớ + ASSETS đọc file tĩnh từ thư mục repo.
// Chạy kèm loader JSON: node --import ./backend/test/register.mjs portal/test/...
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ky } from '../../backend/src/util.js';

export const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)));

class Statement {
  constructor(db, sql, args = []) { this.db = db; this.sql = sql; this.args = args; }
  // Như D1: số nguyên JS gắn kiểu INTEGER (node:sqlite mặc định gắn REAL, làm trigger json_type='integer' báo sai).
  bind(...args) { return new Statement(this.db, this.sql, args.map(v => typeof v === 'boolean' ? Number(v) : Number.isSafeInteger(v) ? BigInt(v) : v)); }
  _run() {
    const stmt = this.db.prepare(this.sql);
    if (/^\s*(select|with|pragma)|\breturning\b/i.test(this.sql)) return { rows: stmt.all(...this.args), changes: 0 };
    const info = stmt.run(...this.args);
    return { rows: [], changes: Number(info.changes) };
  }
  async first(col) { const row = this._run().rows[0] ?? null; return col && row ? row[col] : row; }
  async all() { const r = this._run(); return { results: r.rows.map(x => ({ ...x })), meta: { changes: r.changes } }; }
  async run() { const r = this._run(); return { results: r.rows, meta: { changes: r.changes } }; }
  async raw() { return this._run().rows.map(Object.values); }
}

export function d1(file = ':memory:') {
  const db = new DatabaseSync(file);
  return {
    _db: db,
    prepare: sql => new Statement(db, sql),
    async batch(list) {
      db.exec('BEGIN');
      try { const out = list.map(s => { const r = s._run(); return { results: r.rows, meta: { changes: r.changes } }; }); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async exec(sql) { db.exec(sql); return { count: 1 }; },
  };
}

function statements(sql) {
  return sql.replace(/^﻿/, '').split(/;\s*(?:\r?\n|$)/).map(s => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean);
}

// schemaLevel: 'v1' = chỉ các migration cũ (DB production hiện tại), 'v2' = thêm migration portal mới.
export function createDb({ schemaLevel = 'v2' } = {}) {
  const env = d1();
  const files = [join(ROOT, 'backend/schema.sql'), ...readdirSync(join(ROOT, 'portal/migrations')).sort().map(f => join(ROOT, 'portal/migrations', f))]
    .filter(f => schemaLevel === 'v2' || !/0029_portal_v2/.test(f));
  for (const file of files) for (const sql of statements(readFileSync(file, 'utf8'))) {
    try { env._db.exec(sql); } catch (e) { if (!/duplicate column|already exists/i.test(e.message)) { /* các bảng game không dùng trong portal: bỏ qua */ } }
  }
  return env;
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
export const assets = {
  async fetch(request) {
    const url = new URL(typeof request === 'string' ? request : request.url);
    let path = decodeURIComponent(url.pathname);
    if (path === '/game') path = '/game.html';
    if (path.endsWith('/')) path += 'index.html';
    let file = join(ROOT, path);
    if (!file.startsWith(ROOT)) return new Response('Not found', { status: 404 });
    if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
    if (!existsSync(file) || !statSync(file).isFile()) return new Response('Not found', { status: 404 });
    return new Response(readFileSync(file), { headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' } });
  },
};

export function memoryR2() {
  const store = new Map();
  return {
    store,
    async put(key, bytes, opts = {}) { store.set(key, { bytes: new Uint8Array(bytes), httpMetadata: opts.httpMetadata || {}, uploaded: new Date() }); },
    async get(key) {
      const o = store.get(key); if (!o) return null;
      return { body: o.bytes, httpEtag: '"x"', writeHttpMetadata(h) { if (o.httpMetadata.contentType) h.set('Content-Type', o.httpMetadata.contentType); } };
    },
    async list({ prefix = '', limit = 1000, cursor } = {}) {
      const keys = [...store.keys()].filter(k => k.startsWith(prefix)).sort().reverse();
      const start = cursor ? Number(cursor) : 0;
      const objects = keys.slice(start, start + limit).map(key => ({ key, size: store.get(key).bytes.length, uploaded: store.get(key).uploaded, httpMetadata: store.get(key).httpMetadata }));
      const truncated = start + limit < keys.length;
      return { objects, truncated, cursor: truncated ? String(start + limit) : undefined };
    },
  };
}

export async function makeEnv(options = {}) {
  const DB = createDb(options);
  return { DB, MEDIA: memoryR2(), ASSETS: assets, SESSION_KEY: 'test-session-key-for-portal-only', SESSION_TTL: '604800', REALM_COMPAT: '1' };
}

export async function addUser(env, ten, { admin = false } = {}) {
  const row = await env.DB.prepare("INSERT INTO users (ten,muoi,bam,admin) VALUES (?,?,?,?) RETURNING id").bind(ten, 'AAAA', 'x', admin ? 1 : 0).first();
  return row.id;
}
export async function cookieFor(env, id) {
  return 'phien=' + await ky(env, { u: id, t: Date.now() + 3600_000, v: 0 });
}

export async function addPost(env, post) {
  const p = { type: 'news', title: 'Bài', slug: 'bai-' + Math.random().toString(36).slice(2, 8), excerpt: '', content: 'Nội dung.', image: '', status: 'published', published_at: '2026-11-01 08:00:00', ...post };
  if (!await env.DB.prepare('SELECT 1 FROM users WHERE id=1').first()) await env.DB.prepare("INSERT INTO users (id,ten,muoi,bam,admin) VALUES (1,'bientap','AAAA','x',1)").run();
  const cols = Object.keys(p);
  const row = await env.DB.prepare(`INSERT INTO portal_posts (${cols.join(',')},author_id) VALUES (${cols.map(() => '?').join(',')},1) RETURNING id`).bind(...Object.values(p)).first();
  return row.id;
}

let workerPromise;
export function worker() {
  workerPromise ??= import('../../backend/src/index.js').then(m => m.default);
  return workerPromise;
}
export async function request(env, path, { method = 'GET', cookie, body, headers = {}, origin = 'https://portal.test' } = {}) {
  const w = await worker();
  const h = new Headers(headers);
  if (cookie) h.set('Cookie', cookie);
  if (body !== undefined && !(body instanceof FormData)) { h.set('Content-Type', 'application/json'); body = JSON.stringify(body); }
  if (method !== 'GET' && method !== 'HEAD') h.set('Origin', origin);
  const res = await w.fetch(new Request(origin + path, { method, headers: h, body }), env, { waitUntil() {} });
  return res;
}
