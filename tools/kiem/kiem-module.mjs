// Kiểm cú pháp/nạp module client trong Chromium (bắt lỗi ES module trước khi deploy).
// Chạy: node tools/kiem/kiem-module.mjs [cổng]
import { chromium } from "../../_round2_lab/node_modules/playwright/index.mjs";

const PORT = Number(process.argv[2] || 3010);
const browser = await chromium.launch();
const page = await browser.newPage();
const loi = [];
page.on("pageerror", (e) => loi.push(e.message));
await page.goto(`http://localhost:${PORT}/tools/kiem/kiem-module.html`, { waitUntil: "load" });
await page.waitForFunction(() => window.__kq, null, { timeout: 60000 });
const kq = await page.evaluate(() => window.__kq);
for (const x of kq) console.log(`${x.ok ? "OK  " : "LỖI "} ${x.m}${x.ok ? " -> " + x.exports.join(",") : " -> " + x.loi}`);
console.log(loi.length ? "lỗi trang: " + loi.join(" | ") : "không có lỗi trang");
await browser.close();
process.exit(kq.every((x) => x.ok) && !loi.length ? 0 : 1);
