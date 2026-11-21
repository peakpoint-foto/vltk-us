// Kiểm tra tương tác trên trình duyệt thật (cần serve.mjs đang chạy): node portal/test/e2e.mjs [cổng]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = 'http://localhost:' + (process.argv[2] || 8787);
const cookies = JSON.parse(readFileSync(new URL('./.cookies.json', import.meta.url)));
const browser = await chromium.launch();
async function page(who, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  if (who) { const [k, v] = cookies[who].split(/=(.*)/s); await ctx.addCookies([{ name: k, value: v, url: base }]); }
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.errors = errors; return p;
}
const step = (name) => console.log('✓', name);

let p = await page(null, { width: 390, height: 844 });
await p.goto(base + '/');
assert.equal(await p.isVisible('#site-nav'), false);
await p.click('.menu-toggle');
assert.equal(await p.isVisible('#site-nav a[href="/su-kien/"]'), true);
await p.keyboard.press('Escape');
assert.equal(await p.isVisible('#site-nav'), false); step('menu di động mở/đóng (Esc)');
await p.click('[data-filter="guide"]');
await p.waitForFunction(() => document.querySelector('[data-filter="guide"]').getAttribute('aria-pressed') === 'true');
const chips = await p.$$eval('#news-list .chip', n => n.map(x => x.textContent));
assert.ok(chips.length > 0 && chips.every(c => c === 'Cẩm nang')); step('tab lọc tin trang chủ');

p = await page(null);
await p.goto(base + '/dang-ky/');
await p.fill('#f-ten', 'ab'); await p.click('button[type=submit]');
assert.match(await p.textContent('.form-error'), /.+/); step('kiểm tra form đăng ký phía trình duyệt');
await p.click('[data-reveal]');
assert.equal(await p.getAttribute('#f-mk', 'type'), 'text'); step('hiện/ẩn mật khẩu');

p = await page('admin');
await p.goto(base + '/admin/bai-viet/moi/');
await p.fill('#e-title', 'Bài kiểm thử tự động');
assert.equal(await p.inputValue('#e-slug'), 'bai-kiem-thu-tu-dong'); step('slug tự sinh từ tiêu đề');
await p.selectOption('#e-type', 'event');
assert.equal(await p.isVisible('#e-start'), true);
assert.equal(await p.isVisible('#e-category'), false); step('trường theo loại bài (sự kiện)');
await p.fill('#e-content', 'Đoạn mở đầu');
await p.click('#e-content'); await p.keyboard.press('Control+A'); await p.click('[data-md="bold"]');
assert.equal(await p.inputValue('#e-content'), '**Đoạn mở đầu**'); step('thanh định dạng');
await p.click('[data-editor-tab="preview"]');
await p.waitForSelector('[data-preview] strong');
assert.equal(await p.textContent('[data-preview] strong'), 'Đoạn mở đầu'); step('xem trước nội dung');
await p.click('[data-editor-tab="write"]');
await p.selectOption('#e-status', 'published');
await p.fill('#e-start', '2026-11-01T08:00'); await p.fill('#e-end', '2099-12-01T08:00');
await p.fill('#e-tags', 'Kiểm thử, E2E');
await p.click('.editor-side button[type=submit]');
await p.waitForURL(/\/admin\/bai-viet\/\d+\/\?da-luu=1$/);
assert.match(await p.textContent('.notice-ok'), /Đã lưu/);
assert.equal(await p.inputValue('#e-start'), '2026-11-01T08:00'); step('lưu bài + giờ sự kiện giữ nguyên múi giờ');
await p.goto(base + '/su-kien/?trang-thai=dang-dien-ra');
assert.ok(await p.isVisible('text=Bài kiểm thử tự động')); step('bài mới hiện ở "Đang diễn ra"');

await p.goto(base + '/admin/tai-khoan/');
p.on('dialog', d => d.accept());
await p.click('[data-username="tieudao"]');
await p.waitForFunction(() => document.querySelector('[data-username="tieudao"]').textContent === 'Mở khoá');
await p.click('[data-username="tieudao"]');
await p.waitForFunction(() => document.querySelector('[data-username="tieudao"]').textContent === 'Khoá'); step('khoá / mở khoá tài khoản');

await p.goto(base + '/admin/giao-dien/');
await p.fill('#s-announcement', 'Thông báo E2E');
await p.click('.sticky-actions button');
await p.waitForSelector('#toast.on');
const anon = await page(null); await anon.goto(base + '/');
assert.ok(await anon.isVisible('text=Thông báo E2E')); step('lưu cấu hình và hiện ở trang chủ');

for (const x of [p, anon]) assert.deepEqual(x.errors, []);
await browser.close();
console.log('E2E: tất cả đạt');
