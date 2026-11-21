// Chụp màn hình các trang portal: node portal/test/shoot.mjs <thư-mục-ra> [cổng]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || 'shots'; const port = process.argv[3] || 8787;
const base = 'http://localhost:' + port;
const cookies = JSON.parse(readFileSync(new URL('./.cookies.json', import.meta.url)));
const pages = (process.env.PAGES || [
  'trang-chu:/', 'tin-tuc:/tin-tuc/', 'su-kien:/su-kien/', 'cam-nang:/huong-dan/', 'bai-viet:/tin-tuc/khai-mo-may-chu-cong-thanh-chien/',
  'dang-nhap:/dang-nhap/', 'dang-ky:/dang-ky/', '404:/khong-ton-tai/', 'dieu-khoan:/dieu-khoan/',
  'tai-khoan:/tai-khoan/@player', 'hanh-trinh-tuan:/tai-khoan/hanh-trinh-tuan/@player', 'luc-chien:/tai-khoan/luc-chien/@player', 'huy-hieu:/tai-khoan/huy-hieu/@player', 'bao-mat:/tai-khoan/bao-mat/@player',
  'admin:/admin/@admin', 'admin-soan-bai:/admin/bai-viet/1/@admin', 'admin-giao-dien:/admin/giao-dien/@admin', 'admin-tai-khoan:/admin/tai-khoan/@admin', 'admin-nhat-ky:/admin/nhat-ky/@admin', 'admin-thu-vien:/admin/thu-vien/@admin',
].join(',')).split(',');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [label, width, height] of [['mobile', 390, 844], ['desktop', 1440, 900]]) {
  for (const entry of pages) {
    const [name, rest] = entry.split(/:(.*)/s); const [path, who] = rest.split('@');
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    if (who) { const [k, v] = cookies[who].split(/=(.*)/s); await ctx.addCookies([{ name: k, value: v, url: base }]); }
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const res = await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts?.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: `${out}/${name}-${label}.jpg`, fullPage: true, type: 'jpeg', quality: 72 });
    console.log(`${label} ${name} ${res.status()}${overflow > 0 ? ' TRÀN-NGANG=' + overflow : ''}${errors.length ? ' LỖI: ' + [...new Set(errors)].join(' | ').slice(0, 300) : ''}`);
    await ctx.close();
  }
}
await browser.close();
