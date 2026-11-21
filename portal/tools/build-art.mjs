// Sinh toàn bộ hình ảnh thương hiệu của portal (tự dựng, không dùng ảnh bên ngoài):
//   img/hero.svg (núi thủy mặc · trăng · mây), img/mark.svg (ấn triện), img/og-cover.png, img/icon-*.png
// Chạy: node portal/tools/build-art.mjs   (PNG cần Playwright + Chromium có sẵn trên máy)
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const out = new URL('../public/img/', import.meta.url);
const fonts = new URL('../public/fonts/', import.meta.url);

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Đường sống núi: tổng vài sóng sin pha ngẫu nhiên + đỉnh nhọn, làm mượt bằng đường cong bậc hai.
function ridge(seed, { base, amp, w = 1600, h = 900, step = 16, peaks = [] }) {
  const r = rng(seed), waves = [0, 1, 2, 3].map(i => ({ f: (i + 1) * (0.9 + r()) * Math.PI * 2 / w, p: r() * 6.28, a: 1 / (i + 1.4) }));
  const pts = [];
  for (let x = -step; x <= w + step; x += step) {
    let y = waves.reduce((s, v) => s + Math.sin(x * v.f + v.p) * v.a, 0) / 1.6;
    for (const [px, ph, pw] of peaks) y += ph * Math.exp(-((x - px) ** 2) / (2 * pw * pw));
    y += (r() - 0.5) * 0.06;
    pts.push([x, base - amp * (0.5 + y / 2)]);
  }
  let d = `M${pts[0][0]},${h} L${pts[0][0]},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    d += ` Q${x},${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)},${((y + ny) / 2).toFixed(1)}`;
  }
  return d + ` L${pts.at(-1)[0]},${h} Z`;
}
const layers = [
  { seed: 7, base: 520, amp: 300, fill: 'url(#m1)', peaks: [[420, 0.9, 90], [1250, 0.5, 140]] },
  { seed: 19, base: 610, amp: 250, fill: 'url(#m2)', peaks: [[260, 0.7, 70], [980, 1.0, 80]] },
  { seed: 31, base: 705, amp: 190, fill: 'url(#m3)', peaks: [[640, 0.6, 110], [1480, 0.8, 70]] },
  { seed: 43, base: 815, amp: 120, fill: '#14100c', peaks: [[120, 0.9, 120], [1350, 0.4, 160]] },
];
const crane = (x, y, s) => `<path d="M${x},${y} q${6 * s},${-5 * s} ${12 * s},${-1 * s} q${5 * s},${-6 * s} ${12 * s},${-2 * s}" />`;
// Đình nhỏ trên đỉnh núi xa (mái cong).
const pavilion = (x, y) => `<g transform="translate(${x} ${y})" fill="#2b1f15"><path d="M-26,0 h52 l-4,-6 h-44 z"/><rect x="-16" y="-22" width="32" height="16"/><path d="M-30,-22 q14,-4 30,-16 q16,12 30,16 z"/><rect x="-10" y="-46" width="20" height="10"/><path d="M-20,-46 q10,-3 20,-12 q10,9 20,12 z"/></g>`;

const hero = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
<defs>
<radialGradient id="sky" cx="70%" cy="26%" r="80%"><stop offset="0" stop-color="#3a2614"/><stop offset=".35" stop-color="#21170e"/><stop offset="1" stop-color="#0e0b08"/></radialGradient>
<radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#e3b768" stop-opacity=".35"/><stop offset="1" stop-color="#e3b768" stop-opacity="0"/></radialGradient>
<radialGradient id="moon" cx="40%" cy="38%" r="70%"><stop offset="0" stop-color="#fbeac2"/><stop offset=".7" stop-color="#e2be78"/><stop offset="1" stop-color="#b98d47"/></radialGradient>
<linearGradient id="m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a4128"/><stop offset=".55" stop-color="#2c2016" stop-opacity=".9"/><stop offset="1" stop-color="#2c2016" stop-opacity=".2"/></linearGradient>
<linearGradient id="m2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#43301e"/><stop offset=".6" stop-color="#22190f"/><stop offset="1" stop-color="#22190f" stop-opacity=".6"/></linearGradient>
<linearGradient id="m3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f2216"/><stop offset="1" stop-color="#18120c"/></linearGradient>
<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a45c" stop-opacity="0"/><stop offset=".5" stop-color="#c9a45c" stop-opacity=".09"/><stop offset="1" stop-color="#c9a45c" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1600" height="900" fill="url(#sky)"/>
<circle cx="1130" cy="240" r="300" fill="url(#glow)"/>
<circle cx="1130" cy="240" r="112" fill="url(#moon)"/>
<g fill="#0e0b08" opacity=".55"><ellipse cx="1060" cy="262" rx="210" ry="9"/><ellipse cx="1210" cy="292" rx="170" ry="6"/><ellipse cx="980" cy="318" rx="260" ry="7" opacity=".6"/></g>
<g fill="none" stroke="#d9b56c" stroke-width="2.2" stroke-linecap="round" opacity=".7">${crane(860, 200, 1.4)}${crane(905, 176, 1.1)}${crane(940, 214, .9)}</g>
<path d="${ridge(layers[0].seed, layers[0])}" fill="${layers[0].fill}"/>
${pavilion(420, 228)}
<rect y="380" width="1600" height="220" fill="url(#mist)"/>
<path d="${ridge(layers[1].seed, layers[1])}" fill="${layers[1].fill}"/>
<rect y="520" width="1600" height="200" fill="url(#mist)"/>
<path d="${ridge(layers[2].seed, layers[2])}" fill="${layers[2].fill}"/>
<rect y="640" width="1600" height="160" fill="url(#mist)" opacity=".8"/>
<path d="${ridge(layers[3].seed, layers[3])}" fill="${layers[3].fill}"/>
</svg>`;

// Ấn triện: nền đỏ sơn mài, viền kim kép, thanh kiếm dựng đứng.
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect x="2" y="2" width="60" height="60" rx="5" fill="#8f2a19"/>
<rect x="6" y="6" width="52" height="52" rx="3" fill="none" stroke="#e3c27f" stroke-width="2"/>
<rect x="10" y="10" width="44" height="44" rx="2" fill="none" stroke="#e3c27f" stroke-width=".8" opacity=".7"/>
<path d="M32 13 l3.4 6 v19 h-6.8 v-19 z" fill="#f2dca6"/>
<path d="M32 15 v23" stroke="#b98d47" stroke-width="1"/>
<rect x="21" y="38" width="22" height="3.6" rx="1.8" fill="#e3c27f"/>
<rect x="30.2" y="41.6" width="3.6" height="7" fill="#c9a45c"/>
<circle cx="32" cy="51" r="2.6" fill="#e3c27f"/>
</svg>`;
writeFileSync(new URL('hero.svg', out), hero.replace(/\n/g, ''));
writeFileSync(new URL('mark.svg', out), mark.replace(/\n/g, ''));

const fontFace = (family, file, weight) => `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${readFileSync(new URL(file, fonts)).toString('base64')}) format('woff2');font-weight:${weight}}`;
const css = fontFace('Lora', 'lora-latin-wght-normal.woff2', '400 700') + fontFace('Lora', 'lora-vietnamese-wght-normal.woff2', '400 700') + fontFace('BVP', 'be-vietnam-pro-latin-600-normal.woff2', 600) + fontFace('BVP', 'be-vietnam-pro-vietnamese-600-normal.woff2', 600);
const svgUrl = s => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
const og = `<style>${css}*{margin:0}body{width:1200px;height:630px;background:#14100c url(${svgUrl(hero)}) center bottom/cover;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;color:#f3e4c3;font-family:BVP}
img{width:118px;height:118px;filter:drop-shadow(0 6px 20px #000a)}h1{font:700 86px/1.05 Lora;letter-spacing:1px;color:#f1d79a;text-shadow:0 4px 30px #000c}p{font-size:26px;letter-spacing:6px;text-transform:uppercase;color:#e3c27f}
.line{width:380px;height:1px;background:linear-gradient(90deg,transparent,#c9a45c,transparent)}</style>
<img src="${svgUrl(mark)}"><h1>Huyền Thiết Khai Phong</h1><div class="line"></div><p>Võ lâm trên trình duyệt</p>`;
const icon = size => `<style>*{margin:0}body{width:${size}px;height:${size}px;background:#14100c;display:grid;place-items:center}img{width:${Math.round(size * .78)}px}</style><img src="${svgUrl(mark)}">`;
try {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const shot = async (content, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(content); await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: new URL(file, out).pathname, type: file.endsWith('.png') ? 'png' : 'jpeg', ...(file.endsWith('.jpg') ? { quality: 84 } : {}) });
    await page.close();
  };
  await shot(og, 1200, 630, 'og-cover.jpg');
  for (const s of [180, 192, 512]) await shot(icon(s), s, s, `icon-${s}.png`);
  await browser.close();
} catch (e) { console.warn('Bỏ qua PNG (thiếu Playwright?):', e.message); }
console.log('Đã sinh hình ảnh portal vào', out.pathname);
