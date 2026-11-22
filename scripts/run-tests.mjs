// Chạy toàn bộ test của repo và phân loại kết quả (audit 22/11/2026, F06).
//   node scripts/run-tests.mjs                 # tất cả
//   node scripts/run-tests.mjs cho-market      # lọc theo tên
// Test cần điều kiện ngoài repo được BỎ QUA có lý do, không bị tính là đạt:
//   - "công cụ": cần AUDIT_TOOL_MODULES / AUDIT_MINIFLARE (miniflare + _audit.cjs trên máy tác giả).
//   - "dữ liệu gốc": đọc ../server clone, ../Client_VLTK hoặc tools/ giải mã; chỉ bỏ qua khi thư mục dữ liệu không có.
// Mọi lỗi khác là LỖI và làm lệnh thoát mã 1.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const filter = process.argv[2] || '';
const timeoutMs = Number(process.env.TEST_TIMEOUT_MS || 180000);
const hasTools = !!(process.env.AUDIT_TOOL_MODULES || process.env.AUDIT_MINIFLARE);
const hasData = existsSync(join(root, '..', 'server clone')) && existsSync(join(root, '..', 'Client_VLTK'));
const loader = ['--import', './backend/test/register.mjs'];

const backend = readdirSync(join(root, 'backend/test')).filter(f => f.endsWith('.mjs') && !['register.mjs', 'loader.mjs'].includes(f) && !f.includes('fixture'))
  .map(f => ({ name: f.replace(/\.mjs$/, ''), args: [...loader, 'backend/test/' + f], file: 'backend/test/' + f }));
const suites = [
  { name: 'portal', args: [...loader, '--test', 'portal/test/portal.test.mjs'], file: 'portal/test/portal.test.mjs' },
  { name: 'portal-assets', args: ['portal/tools/build-assets.mjs', '--check'], file: 'portal/tools/build-assets.mjs' },
  ...backend,
].filter(s => s.name.includes(filter));

function needs(file) {
  const src = readFileSync(join(root, file), 'utf8');
  if (/AUDIT_TOOL_MODULES|AUDIT_MINIFLARE/.test(src)) return 'tool';
  if (/tools\/|server clone|Client_VLTK|docPc|iniPc|_giai-ma-map/.test(src)) return 'data';
  return '';
}
function run(args) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, args, { cwd: root, env: process.env });
    let out = '';
    child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.on('close', code => { clearTimeout(timer); resolve({ code, out }); });
  });
}
const results = { pass: [], fail: [], skip: [] };
const queue = [...suites], workers = Number(process.env.TEST_JOBS || 4);
await Promise.all(Array.from({ length: workers }, async () => {
  for (let s; (s = queue.shift());) {
    const need = needs(s.file);
    if (need === 'tool' && !hasTools) { results.skip.push([s.name, 'công cụ (đặt AUDIT_TOOL_MODULES)']); continue; }
    const started = Date.now();
    const { code, out } = await run(s.args);
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    if (code === 0) results.pass.push([s.name, secs + 's']);
    else if (need === 'data' && !hasData) results.skip.push([s.name, 'dữ liệu gốc (../server clone, ../Client_VLTK)']);
    else results.fail.push([s.name, code === null ? 'quá thời gian' : out.split('\n').filter(l => /Error|assert|FAIL|not ok/i.test(l))[0]?.trim().slice(0, 200) || 'mã thoát ' + code]);
  }
}));
for (const [kind, label] of [['fail', 'LỖI'], ['skip', 'BỎ QUA'], ['pass', 'ĐẠT']]) {
  if (kind === 'pass' && !process.env.VERBOSE) continue;
  for (const [name, note] of results[kind].sort()) console.log(`${label.padEnd(7)} ${name}  ${note}`);
}
console.log(`\nĐạt ${results.pass.length} · Lỗi ${results.fail.length} · Bỏ qua ${results.skip.length} (công cụ: ${hasTools ? 'có' : 'không'}, dữ liệu gốc: ${hasData ? 'có' : 'không'})`);
process.exit(results.fail.length ? 1 : 0);
