import { referenceHome, heroSources } from './reference-view.js';
import {portalHome} from './home-view.js';
import { CSS_V, JS_V } from './asset-version.js';
export const BRAND = 'Huyền Thiết Khai Phong';
export const TYPES = { news: 'Tin tức', event: 'Sự kiện', guide: 'Cẩm nang' };
export const ROUTES = { news: '/tin-tuc', event: '/su-kien', guide: '/huong-dan' };
export const DEFAULTS = {
  title: BRAND,
  tagline: 'Huyền thiết xuất thế · Giang hồ khai phong',
  subtitle: 'Một thanh kiếm. Vạn dặm giang hồ.',
  hero: '/portal/public/reference/hero-v3.png',
  announcement: 'Chào mừng chư vị anh hùng đến với Huyền Thiết Khai Phong.',
  community: '', support: '', logo: '', footer: 'Huyền Thiết Khai Phong · Võ Lâm Truyền Kỳ',
  accent: '#b88a42', popup: '', popup_enabled: false,
};
export function preloadAssets(settings, path) {
  const font = '<link rel="preload" as="font" type="font/woff2" href="/portal/public/lora-bold.woff2" crossorigin>';
  if (path !== '/') return font;
  const hero = heroSources(settings);
  return `<link rel="preload" as="image" href="${esc(hero.desktop)}" media="(min-width:681px)" fetchpriority="high"><link rel="preload" as="image" href="${esc(hero.mobile)}" media="(max-width:680px)" fetchpriority="high">${font}`;
}
export function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
export function safeUrl(value = '') {
  if (/["'<>\\\s]/.test(value)) return '';
  if (/^\/(?!\/)[^\s\\]*$/.test(value)) return value;
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}
export function paragraphs(text = '') {
  return text.split(/\n\s*\n/).map(p => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
}
export function articleLink(p) { return `${ROUTES[p.type]}/${encodeURIComponent(p.slug)}/`; }
export function articleDescription(post){
  if(post.seo_description||post.excerpt)return post.seo_description||post.excerpt;
  const body=String(post.content||'').replace(/^#{1,6}\s+/gm,'').replace(/\s+/g,' ').trim();
  const text=[post.title,body].filter(Boolean).join('. '),chars=Array.from(text);
  return chars.length>200?chars.slice(0,197).join('')+'…':text;
}
export function date(value) { return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z')); }
export function isoDate(value){
  const text=String(value||'');
  if(!/^\d{4}-\d\d-\d\d(?:[ T]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?)?$/.test(text))return '';
  const normalized=/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(?:\.\d+)?$/.test(text)?text.replace(' ','T')+'Z':text;
  const parsed=new Date(normalized);return Number.isNaN(parsed.getTime())?'':parsed.toISOString();
}
export function postRows(posts) {
  return posts.map(p => `<a class="news-row" href="${articleLink(p)}"><span class="tag">${TYPES[p.type]}</span><strong>${esc(p.title)}</strong><time>${date(p.published_at)}</time><span aria-hidden="true">↗</span></a>`).join('') || '<p class="empty">Các thông báo mới sẽ được cập nhật tại đây.</p>';
}
export function ldScript(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}
export function siteLd(settings, origin) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': origin + '/#org', name: settings.title, url: origin + '/', logo: origin + '/portal/public/mark.svg' },
      {
        '@type': 'WebSite', '@id': origin + '/#site', url: origin + '/', name: settings.title,
        publisher: { '@id': origin + '/#org' }, inLanguage: 'vi-VN',
        potentialAction: { '@type': 'SearchAction', target: origin + '/tin-tuc/?q={search_term_string}', 'query-input': 'required name=search_term_string' },
      },
    ],
  };
}
export function articleLd(post, origin) {
  const url = origin + articleLink(post);
  const published=isoDate(post.published_at),modified=isoDate(post.updated_at||post.published_at);
  const image = safeUrl(post.og_image || '') || safeUrl(post.image || '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': post.type==='news'?'NewsArticle':'Article', headline: post.title, description: articleDescription(post),
        image: [image ? new URL(image, origin).href : origin + '/portal/public/og-cover.jpg'],
        ...(published?{datePublished:published}:{}),...(modified?{dateModified:modified}:{}),
        inLanguage: 'vi-VN', mainEntityOfPage: url,
        author: { '@type': 'Organization', name: 'Huyền Thiết Khai Phong' },
        publisher: { '@type': 'Organization', name: 'Huyền Thiết Khai Phong', logo: { '@type': 'ImageObject', url: origin + '/portal/public/mark.svg' } },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: origin + '/' },
          { '@type': 'ListItem', position: 2, name: TYPES[post.type], item: origin + ROUTES[post.type] + '/' },
          { '@type': 'ListItem', position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
}
export function shell({ title, description = '', body, settings = DEFAULTS, user = null, path = '/', canonicalPath = '', status = 200, origin = '', image = '', type = 'website', published = '', jsonld = null, noindex = false, wikiEnabled = false }) {
  title = title === settings.title ? 'Trang chủ' : title;
  const nav = [['/', 'Trang chủ'], ...(wikiEnabled?[['/wiki/', 'Wiki']]:[]), ['/tin-tuc/', 'Tin tức'], ['/su-kien/', 'Sự kiện'], ['/huong-dan/', 'Cẩm nang']];
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | ${esc(settings.title)}</title><meta name="description" content="${esc(description || settings.subtitle)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description || settings.subtitle)}"><meta property="og:type" content="${esc(type)}"><meta property="og:image" content="${esc(image || origin + '/portal/public/og-cover.jpg')}"><meta property="og:url" content="${esc(origin + (canonicalPath || path))}"><meta property="og:site_name" content="${esc(settings.title)}"><meta property="og:locale" content="vi_VN"><meta name="twitter:card" content="summary_large_image">${published ? `<meta property="article:published_time" content="${esc(published)}">` : ''}${status >= 400 || noindex ? '<meta name="robots" content="noindex">' : ''}<meta name="theme-color" content="#211103"><link rel="canonical" href="${esc(origin + (canonicalPath || path))}"><link rel="icon" href="/portal/public/mark.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/portal/public/icon-180.png"><link rel="manifest" href="/portal/public/manifest.webmanifest"><link rel="stylesheet" href="/portal/public/portal.css?v=${CSS_V}">${preloadAssets(settings, path)}${jsonld ? ldScript(jsonld) : ''}<script type="module" src="/portal/public/app.js?v=${JS_V}"></script></head><body style="--gold:${esc(settings.accent)}"><a class="skip" href="#main">Đến nội dung</a><header class="header"><a class="brand" href="/">${settings.logo ? `<img src="${esc(safeUrl(settings.logo))}" alt="">` : '<span class="seal">劍</span>'}<span>HUYỀN THIẾT<small>KHAI PHONG</small></span></a><button class="menu-toggle" aria-label="Mở menu" aria-expanded="false" aria-controls="site-nav">☰</button><nav id="site-nav" aria-label="Điều hướng chính">${nav.map(([href, label]) => `<a href="${href}" ${(path === href || (href !== '/' && path.startsWith(href))) ? 'aria-current="page"' : ''}>${label}</a>`).join('')}${settings.community ? `<a href="${esc(safeUrl(settings.community))}" target="_blank" rel="noopener">Cộng đồng ↗</a>` : ''}</nav><a class="account-link" href="${user ? '/tai-khoan/' : '/dang-nhap/'}"><span class="account-name">${user ? esc(user.ten) : 'Đăng nhập'}</span> <span aria-hidden="true">↗</span></a></header><main id="main" tabindex="-1">${path === '/' ? body : `<div class="reference-home reference-inner">${body}</div>`}</main><footer><a class="brand" href="/"><span class="seal">劍</span><span>HUYỀN THIẾT<small>KHAI PHONG</small></span></a><div><p>${esc(settings.footer)}</p><p class="muted">Chơi điều độ, giữ gìn sức khỏe và cân bằng cuộc sống.</p></div><div><a href="/dieu-khoan/">Điều khoản</a><a href="/chinh-sach/">Chính sách</a>${settings.support ? `<a href="${esc(safeUrl(settings.support))}">Hỗ trợ</a>` : ''}${user?.admin ? '<a href="/admin/">Quản trị</a>' : ''}</div></footer><div id="toast" role="status" aria-live="polite"></div>${settings.popup_enabled && settings.popup && path === '/' ? `<dialog id="event-popup" aria-labelledby="popup-title"><button data-close-popup aria-label="Đóng">×</button><h2 id="popup-title">Thông báo giang hồ</h2><p>${esc(settings.popup)}</p></dialog>` : ''}</body></html>`;
  return new Response(html, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  }});
}
export function home(settings, posts, options={}) {
  return options.v2 ? portalHome(settings,posts,options) : referenceHome(settings, posts);
}
export function authPage(register, opts = {}) {
  return `<section class="page narrow"><p class="eyebrow">HUYỀN THIẾT KHAI PHONG</p><h1>${register ? 'Gia nhập giang hồ' : 'Bằng hữu trở lại'}</h1><p class="muted">Một tài khoản cho cổng thông tin và thế giới Võ Lâm.</p><form data-auth="${register ? 'dang-ky' : 'dang-nhap'}"><label>Tên tài khoản<input name="ten" required minlength="3" maxlength="20" autocomplete="username" pattern="[A-Za-z0-9_]+" placeholder="Tên đăng nhập"></label><label>Mật khẩu<input name="mk" type="password" required minlength="${register ? 8 : 1}" maxlength="64" autocomplete="${register ? 'new-password' : 'current-password'}" placeholder="Mật khẩu"></label>${register ? '<label>Nhập lại mật khẩu<input name="repeat" type="password" required autocomplete="new-password" maxlength="64"></label>' : ''}<p class="form-error" role="alert"></p><button class="play-button" type="submit">${register ? 'Tạo tài khoản' : 'Đăng nhập'} ↗</button></form><p>${register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} ${register || !opts.registrationClosed ? `<a href="${register ? '/dang-nhap/' : '/dang-ky/'}">${register ? 'Đăng nhập' : 'Đăng ký ngay'} ↗</a>` : 'Đăng ký công khai đang đóng.'}</p></section>`;
}
export function accountPage(user) {
  return `<section class="page"><p class="eyebrow">TÀI KHOẢN</p><h1>Chào ${esc(user.ten)}</h1><div class="account-grid"><div class="panel"><h2>Tiếp tục hành trình</h2><p>Tài khoản của bạn dùng chung với game trên trình duyệt.</p><a class="play-button" href="/play/">Chơi ngay ↗</a>${(user.admin || user.cmsRole === 'editor') ? '<p><a href="/admin/">Mở trang quản trị →</a></p>' : ''}<button class="text-button" data-logout>Đăng xuất</button></div><form class="panel" data-password><h2>Đổi mật khẩu</h2><label>Mật khẩu hiện tại<input name="current" type="password" required autocomplete="current-password" maxlength="64"></label><label>Mật khẩu mới<input name="password" type="password" required minlength="8" maxlength="64" autocomplete="new-password"></label><label>Nhập lại mật khẩu mới<input name="repeat" type="password" required autocomplete="new-password" maxlength="64"></label><p class="form-error" role="alert"></p><button class="outline-button">Lưu mật khẩu</button></form></div></section>`;
}
export function adminPage(posts, settings, users) {
  return `<section class="page admin"><p class="eyebrow">BIÊN TẬP & VẬN HÀNH</p><h1>Quản trị cổng thông tin</h1><div class="admin-nav"><a href="#articles">Bài viết (${posts.length})</a><a href="#settings">Giao diện & cấu hình</a><a href="#users">Tài khoản</a><a href="/">Xem website ↗</a></div><section id="articles" class="panel"><h2>Bài viết</h2><div class="editor-grid"><form data-post><input name="id" type="hidden"><label>Tiêu đề<input name="title" required maxlength="180"></label><label>Đường dẫn (slug)<input name="slug" required maxlength="160" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><div class="two-fields"><label>Loại<select name="type">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>Trạng thái<select name="status"><option value="draft">Bản nháp</option><option value="published">Đã đăng</option><option value="hidden">Đã ẩn</option></select></label></div><label>Lịch đăng<input type="datetime-local" name="published_at" required></label><label>Ảnh đại diện (URL HTTPS hoặc /assets/)<input name="image" maxlength="2048"></label><label class="upload-field">Hoặc tải ảnh lên (tự thu nhỏ ≤1600 px, WebP)<input type="file" accept="image/webp,image/png,image/jpeg" data-upload-for="image"><span class="muted" data-upload-status></span></label><details class="seo-fields"><summary>SEO &amp; chia sẻ</summary><label>Tiêu đề SEO (≤70 ký tự)<input name="seo_title" maxlength="70" placeholder="Để trống sẽ dùng tiêu đề bài"></label><label>Mô tả SEO (≤200 ký tự)<textarea name="seo_description" maxlength="200" rows="2" placeholder="Để trống sẽ dùng tóm tắt"></textarea></label><label>Ảnh chia sẻ (URL, tỉ lệ 1200×630)<input name="og_image" maxlength="2048" placeholder="Để trống sẽ dùng ảnh đại diện"></label></details><label>Tóm tắt<textarea name="excerpt" maxlength="500" rows="2"></textarea></label><label>Nội dung<textarea name="content" required maxlength="100000" rows="12"></textarea></label><p class="muted">Tách đoạn bằng một dòng trống. Dùng ## ở đầu đoạn để tạo tiêu đề.</p><p class="form-error" role="alert"></p><div class="button-row"><button class="play-button">Lưu bài viết</button><button type="reset" class="outline-button">Bài mới</button></div></form><div class="post-manager">${posts.map(p=>`<article><span class="tag">${TYPES[p.type]} · ${esc(p.status)}</span><h3>${esc(p.title)}</h3><a href="/admin/preview/${p.id}/" target="_blank" rel="noopener">Xem trước</a><button data-edit="${p.id}">Sửa</button><button data-hide="${p.id}">Ẩn bài</button></article>`).join('') || '<p>Chưa có bài viết. Tạo bài đầu tiên ở biểu mẫu bên cạnh.</p>'}</div></div></section><section id="settings" class="panel"><h2>Giao diện & cấu hình</h2><form data-settings>${[['title','Tên website'],['tagline','Dòng giới thiệu'],['subtitle','Mô tả ngắn'],['hero','Ảnh banner chính'],['logo','URL logo'],['announcement','Thông báo'],['community','URL cộng đồng'],['support','URL hỗ trợ'],['footer','Nội dung chân trang'],['popup','Nội dung popup']].map(([k,label])=>`<label>${label}<input name="${k}" value="${esc(settings[k])}" maxlength="2048" ${k==='title'?'required':''}></label>`).join('')}<label>Màu nhấn<input name="accent" type="color" value="${esc(settings.accent)}"></label><label class="checkbox"><input type="checkbox" name="popup_enabled" ${settings.popup_enabled?'checked':''}>Bật popup trang chủ</label><p class="form-error" role="alert"></p><button class="play-button">Lưu cấu hình</button></form></section><section id="users" class="panel"><h2>Người dùng gần đây</h2><p class="muted">Hiển thị tối đa 50 tài khoản mới nhất.</p><div class="user-list">${users.map(u=>`<div><strong>${esc(u.ten)}</strong><span>${u.admin?'Quản trị':'Người chơi'}</span><time>${date(u.tao_luc)}</time></div>`).join('')}</div></section></section>`;
}
