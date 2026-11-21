import { html, raw, esc, safeUrl, ldScript } from '../html.js';
import { CSS_V, JS_V, ADMIN_V } from '../asset-version.js';
import { BRAND, OG_DEFAULT } from './site.js';
import { mark, icon } from './art.js';

const NAV = [['/', 'Trang chủ'], ['/tin-tuc/', 'Tin tức'], ['/su-kien/', 'Sự kiện'], ['/huong-dan/', 'Cẩm nang']];
const FONT = '/portal/public/fonts/';
export const CSP = "default-src 'self'; img-src 'self' https: data:; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
export const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': CSP,
};

function brand(settings) {
  const logo = safeUrl(settings.logo);
  const name = settings.title === BRAND ? html`<b>Huyền Thiết</b><small>Khai Phong</small>` : html`<b>${settings.title}</b>`;
  return html`<a class="brand" href="/" aria-label="${settings.title} – Trang chủ">${logo ? html`<img src="${logo}" alt="" width="44" height="44">` : mark(44)}<span class="brand-text">${name}</span></a>`;
}
const current = (path, href) => href === '/' ? path === '/' : path.startsWith(href);

function header(settings, user, path) {
  const community = safeUrl(settings.community);
  const account = user ? html`<a class="header-account" href="/tai-khoan/">${icon('user', 18)}<span>${user.ten}</span></a>` : html`<a class="header-account" href="/dang-nhap/">${icon('user', 18)}<span>Đăng nhập</span></a>`;
  return html`<header class="site-header"><div class="wrap header-inner">
    ${brand(settings)}
    <nav id="site-nav" class="site-nav" aria-label="Điều hướng chính">
      ${NAV.map(([href, label]) => html`<a href="${href}"${current(path, href) ? raw(' aria-current="page"') : ''}>${label}</a>`)}
      ${community ? html`<a href="${community}" target="_blank" rel="noopener">Cộng đồng ${icon('external', 14)}</a>` : ''}
      <a class="nav-account" href="${user ? '/tai-khoan/' : '/dang-nhap/'}">${user ? 'Tài khoản' : 'Đăng nhập'}</a>
      ${user ? '' : html`<a class="nav-account" href="/dang-ky/">Đăng ký</a>`}
    </nav>
    <div class="header-actions">
      ${account}
      <a class="btn btn-primary btn-sm" href="/play/">${icon('play', 14)}<span>Chơi ngay</span></a>
      <button class="menu-toggle" type="button" aria-label="Mở menu" aria-expanded="false" aria-controls="site-nav">${icon('menu', 22)}</button>
    </div>
  </div></header>`;
}

function footer(settings, user) {
  const support = safeUrl(settings.support), community = safeUrl(settings.community);
  return html`<footer class="site-footer"><div class="wrap footer-grid">
    <div class="footer-brand">${brand(settings)}<p>${settings.subtitle}</p></div>
    <nav aria-label="Khám phá"><h2>Khám phá</h2><a href="/tin-tuc/">Tin tức</a><a href="/su-kien/">Sự kiện</a><a href="/huong-dan/">Cẩm nang</a><a href="/play/">Chơi ngay</a></nav>
    <nav aria-label="Hỗ trợ"><h2>Hỗ trợ</h2><a href="${user ? '/tai-khoan/' : '/dang-ky/'}">${user ? 'Tài khoản' : 'Đăng ký tài khoản'}</a>${support ? html`<a href="${support}">Trung tâm hỗ trợ</a>` : ''}${community ? html`<a href="${community}" target="_blank" rel="noopener">Cộng đồng</a>` : ''}<a href="/dieu-khoan/">Điều khoản</a><a href="/chinh-sach/">Chính sách</a>${user?.admin ? html`<a href="/admin/">Quản trị</a>` : ''}</nav>
  </div><div class="wrap footer-bottom"><p>${settings.footer}</p><p>Chơi điều độ, giữ gìn sức khỏe và cân bằng cuộc sống.</p></div></footer>`;
}

export function head({ title, description, path, origin, image, type, published, jsonld, noindex, status, settings, extraCss = '', preloadHero = false }) {
  const desc = description || settings.subtitle;
  const ogImage = image || origin + OG_DEFAULT;
  return html`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title === settings.title ? settings.title : `${title} | ${settings.title}`}</title>
<meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="${type}"><meta property="og:image" content="${ogImage}"><meta property="og:url" content="${origin + path}"><meta property="og:site_name" content="${settings.title}"><meta property="og:locale" content="vi_VN"><meta name="twitter:card" content="summary_large_image">
${published ? html`<meta property="article:published_time" content="${published}">` : ''}${status >= 400 || noindex ? raw('<meta name="robots" content="noindex">') : ''}
<meta name="theme-color" content="#14100c"><meta name="color-scheme" content="dark"><link rel="canonical" href="${origin + path}">
<link rel="icon" href="/portal/public/img/mark.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/portal/public/img/icon-180.png"><link rel="manifest" href="/portal/public/manifest.webmanifest">
<link rel="preload" as="font" type="font/woff2" href="${FONT}lora-latin-wght-normal.woff2" crossorigin><link rel="preload" as="font" type="font/woff2" href="${FONT}be-vietnam-pro-latin-400-normal.woff2" crossorigin>
${preloadHero ? raw(`<link rel="preload" as="image" href="${esc(preloadHero)}" fetchpriority="high">`) : ''}
<link rel="stylesheet" href="/portal/public/portal.css?v=${CSS_V}">${extraCss}
${jsonld ? ldScript(jsonld) : ''}`;
}

export function shell({ title, description = '', body, settings, user = null, path = '/', status = 200, origin = '', image = '', type = 'website', published = '', jsonld = null, noindex = false, scripts = [], admin = false, preloadHero = false }) {
  const scriptTags = [`/portal/public/app.js?v=${JS_V}`, ...(admin ? [`/portal/public/admin.js?v=${ADMIN_V}`] : []), ...scripts];
  const accent = settings.accent && settings.accent !== '#c9a45c' ? raw(` style="--gold:${esc(settings.accent)}"`) : '';
  const popup = settings.popup_enabled && settings.popup && path === '/'
    ? html`<dialog id="event-popup" aria-labelledby="popup-title"><button type="button" class="dialog-close" data-close-popup aria-label="Đóng">${icon('close', 20)}</button><p class="eyebrow">Thông báo</p><h2 id="popup-title">Tin giang hồ</h2><p>${settings.popup}</p><button type="button" class="btn btn-primary" data-close-popup>Đã hiểu</button></dialog>` : '';
  const page = html`<!doctype html><html lang="vi"><head>${head({ title, description, path, origin, image, type, published, jsonld, noindex, status, settings, preloadHero })}${scriptTags.map(src => html`<script type="module" src="${src}"></script>`)}</head>
<body class="${admin ? 'is-admin' : ''}"${accent}><a class="skip-link" href="#main">Đến nội dung chính</a>
${header(settings, user, path)}
<main id="main">${body}</main>
${admin ? '' : footer(settings, user)}
<div id="toast" class="toast" role="status" aria-live="polite"></div>${popup}</body></html>`;
  return new Response(String(page), { status, headers: HEADERS });
}

// Trang lỗi không phụ thuộc DB (dùng khi D1 lỗi).
export function unavailable() {
  const page = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tạm gián đoạn | ${BRAND}</title><meta name="robots" content="noindex"><link rel="icon" href="/portal/public/img/mark.svg" type="image/svg+xml"><link rel="stylesheet" href="/portal/public/portal.css?v=${CSS_V}"></head><body><main id="main" class="status-page"><div class="status-card">${mark(72)}<p class="eyebrow">Mã 503</p><h1>Cổng thông tin đang tạm nghỉ</h1><p>Máy chủ đang bận hoặc bảo trì. Vui lòng thử lại sau ít phút.</p><div class="btn-row"><a class="btn btn-primary" href="">Thử lại</a><a class="btn btn-ghost" href="/play/">Vào game</a></div></div></main></body></html>`;
  return new Response(page, { status: 503, headers: { ...HEADERS, 'Retry-After': '60' } });
}
