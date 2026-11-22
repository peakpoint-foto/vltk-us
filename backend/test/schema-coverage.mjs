// Audit 22/11/2026 (F05): mọi bảng mà code truy vấn phải được tạo ở đâu đó trong repo
// (schema.sql, portal/migrations, staging-migrations hoặc CREATE TABLE lúc chạy trong code).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const walk = dir => readdirSync(join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const code = [...walk('backend/src'), ...walk('portal/src')].filter(f => f.endsWith('.js')).map(f => readFileSync(join(root, f), 'utf8')).join('\n');
const sql = ['backend/schema.sql', ...readdirSync(join(root, 'portal/migrations')).map(f => 'portal/migrations/' + f), ...readdirSync(join(root, 'backend/staging-migrations')).map(f => 'backend/staging-migrations/' + f)]
  .filter(f => f.endsWith('.sql')).map(f => readFileSync(join(root, f), 'utf8')).join('\n');
const created = new Set([...(sql + '\n' + code).matchAll(/CREATE TABLE (?:IF NOT EXISTS )?([a-z_][a-z0-9_]*)/gi)].map(m => m[1].toLowerCase()));
const ctes = new Set([...code.matchAll(/(?:WITH|,)\s*([a-z_][a-z0-9_]*)\s*\([^)]*\)\s+AS\s*\(/gi)].map(m => m[1].toLowerCase()));
const ignore = new Set(['json_each', 'pragma_table_info', 'sqlite_master', 'd1_migrations', 'set', 'select', 'excluded', 'c', 'in', 'page']);
const used = new Set([...code.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN)\s+([a-z_][a-z0-9_]*)\b/g)].map(m => m[1].toLowerCase()).filter(t => !ignore.has(t) && !ctes.has(t)));
const missing = [...used].filter(t => !created.has(t)).sort();
assert.deepEqual(missing, [], 'Bảng được code dùng nhưng không có CREATE TABLE trong repo: ' + missing.join(', '));
console.log(`PASS schema coverage: ${used.size} bảng code dùng đều có CREATE TABLE trong repo`);
