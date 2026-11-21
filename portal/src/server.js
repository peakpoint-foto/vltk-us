import { nguoiDung, json, loi, bamMatKhau, unb64u, b64u, ky, docCookie, lenhThuHoiPhien } from '../../backend/src/util.js';
import { esc, safeUrl, sqlStamp, html } from './html.js';
import { renderContent, plainText } from './content.js';
import { BRAND, TYPES, ROUTES, CATEGORIES, EVENT_STATES, DEFAULTS, normalizeSettings, articleLink, siteLd, articleLd, postImage } from './views/site.js';
import { shell, unavailable } from './views/layout.js';
import { homePage } from './views/home.js';
import { listPage, articlePage } from './views/posts.js';
import { authPage, accountOverview, accountSecurity, accountWeekly, accountPower, accountBadge } from './views/account.js';
import { adminDashboard, adminPosts, adminEditor, adminMedia, adminSettings, adminUsers, adminAudit, postStatus } from './views/admin.js';
import { legalPage, notFoundPage, forbiddenPage } from './views/pages.js';

const PUBLIC_POST = "status = 'published' AND published_at <= datetime('now')";
const methodWrites = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SECTIONS = /^\/(tin-tuc|su-kien|huong-dan|dang-nhap|dang-ky|tai-khoan|admin|dieu-khoan|chinh-sach)(\/|$)/;
const LEGACY = { '/weekly.html': '/tai-khoan/hanh-trinh-tuan/', '/weekly': '/tai-khoan/hanh-trinh-tuan/', '/luc-chien.html': '/tai-khoan/luc-chien/', '/luc-chien': '/tai-khoan/luc-chien/', '/supporter.html': '/tai-khoan/huy-hieu/', '/supporter': '/tai-khoan/huy-hieu/' };
const ACCOUNT_PAGES = { '/tai-khoan/': ['Tài khoản', accountOverview], '/tai-khoan/bao-mat/': ['Bảo mật', accountSecurity], '/tai-khoan/hanh-trinh-tuan/': ['Hành trình tuần', accountWeekly, '/src/weekly-page.js'], '/tai-khoan/luc-chien/': ['Lực chiến', accountPower, '/src/power-page.js'], '/tai-khoan/huy-hieu/': ['Huy hiệu ủng hộ', accountBadge, '/src/supporter-page.js'] };
const PER_PAGE = 12, ADMIN_PER_PAGE = 20;
const V2_COLUMNS = ['category', 'tags', 'pinned', 'starts_at', 'ends_at'];

// Code mới chạy được trên cả DB chưa áp migration 0020 (v1) lẫn DB đã áp (v2).
const schemaCache = new WeakMap();
export async function portalSchema(env) {
  const hit = schemaCache.get(env.DB);
  if (hit && hit.at > Date.now() - 60000) return hit.value;
  let v2 = false;
  try {
    const rows = (await env.DB.prepare('PRAGMA table_info(portal_posts)').all()).results || [];
    const names = new Set(rows.map(r => r.name));
    v2 = V2_COLUMNS.every(c => names.has(c));
  } catch { v2 = false; }
  const value = { v2 };
  schemaCache.set(env.DB, { at: Date.now(), value });
  return value;
}

async function settingsFor(env) {
  const row = await env.DB.prepare("SELECT value FROM portal_settings WHERE key='site'").first();
  let saved = {};
  try { saved = row ? JSON.parse(row.value) : {}; } catch { saved = {}; }
  return normalizeSettings(saved);
}
function redirect(path, status = 303) { return new Response(null, { status, headers: { Location: path, 'Cache-Control': 'no-store' } }); }
async function readBody(request) {
  if (!request.headers.get('Content-Type')?.includes('application/json')) throw Object.assign(new Error('Yêu cầu JSON'), { status: 415 });
  const text = await request.text();
  if (text.length > 130000) throw Object.assign(new Error('Nội dung quá dài'), { status: 413 });
  try { return JSON.parse(text); }
  catch { throw Object.assign(new Error('JSON chưa hợp lệ'), { status: 400 }); }
}
async function audit(env, user, action, target) {
  await env.DB.prepare('INSERT INTO portal_audit (user_id,action,target) VALUES (?,?,?)').bind(user.id, action, String(target)).run();
}
const bad = message => Object.assign(new Error(message), { status: 400 });
function stamp(value, label) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw bad(label + ' chưa hợp lệ');
  return sqlStamp(d);
}
export function normalizeTags(value) {
  const tags = [...new Set(String(value || '').split(',').map(t => t.trim().replace(/\s+/g, ' ')).filter(Boolean))];
  if (tags.length > 6 || tags.some(t => t.length > 32 || /[<>"]/.test(t))) throw bad('Tối đa 6 thẻ, mỗi thẻ tối đa 32 ký tự');
  return tags.join(',');
}
export function validatePost(body, v2) {
  const post = {};
  for (const key of ['title','slug','type','status','excerpt','content','image','published_at','seo_title','seo_description','og_image']) post[key] = String(body[key] || '').trim();
  if (!post.title || post.title.length > 180 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug) || post.slug.length > 160 || !TYPES[post.type] || !['draft','published','hidden'].includes(post.status) || !post.content || post.content.length > 100000 || post.excerpt.length > 500) throw bad('Kiểm tra tiêu đề, slug, nội dung và trạng thái bài');
  if (post.image && (!safeUrl(post.image) || post.image.length > 2048)) throw bad('URL ảnh chưa hợp lệ');
  if (post.seo_title.length > 70 || post.seo_description.length > 200) throw bad('Tiêu đề SEO tối đa 70 ký tự, mô tả SEO tối đa 200');
  if (post.og_image && (!safeUrl(post.og_image) || post.og_image.length > 2048)) throw bad('URL ảnh chia sẻ chưa hợp lệ');
  post.published_at = stamp(post.published_at, 'Lịch đăng');
  if (v2) {
    post.category = post.type === 'guide' && CATEGORIES[body.category] ? body.category : '';
    post.tags = normalizeTags(body.tags);
    post.pinned = body.pinned === true || body.pinned === 'on' || body.pinned === 1 ? 1 : 0;
    post.starts_at = post.type === 'event' && body.starts_at ? stamp(body.starts_at, 'Giờ bắt đầu sự kiện') : '';
    post.ends_at = post.type === 'event' && body.ends_at ? stamp(body.ends_at, 'Giờ kết thúc sự kiện') : '';
    if (post.starts_at && post.ends_at && post.ends_at < post.starts_at) throw bad('Giờ kết thúc phải sau giờ bắt đầu');
  }
  return post;
}

function imageKind(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { type: 'image/png', ext: 'png' };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}
const likeEscape = value => value.replace(/[\\%_]/g, c => '\\' + c);
function searchSlug(q) {
  return q.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
const orderBy = v2 => v2 ? 'pinned DESC, published_at DESC, id DESC' : 'published_at DESC, id DESC';
const EVENT_SQL = {
  'dang-dien-ra': "starts_at != '' AND starts_at <= datetime('now') AND (ends_at = '' OR ends_at >= datetime('now'))",
  'sap-toi': "starts_at > datetime('now')",
  'da-ket-thuc': "ends_at != '' AND ends_at < datetime('now')",
};
const safeNext = value => /^\/(tai-khoan|admin)\/[a-z0-9\/-]*$/.test(value || '') ? value : '';
const intParam = (value, max = 10000) => Math.min(max, Math.max(1, Number.parseInt(value, 10) || 1));

// D1 UPDATE ... ON CONFLICT increments each window atomically across Worker isolates.
export async function authRateLimit(request, env) {
  if (request.method !== 'POST' || !['/api/dang-nhap', '/api/dang-ky'].includes(new URL(request.url).pathname)) return null;
  const register = new URL(request.url).pathname === '/api/dang-ky';
  const interval = register ? 3600 : 600;
  const now = Math.floor(Date.now()/1000);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  const key = `${register?'register':'login'}:${b64u(digest)}:${Math.floor(now/interval)}`;
  const row = await env.DB.prepare('INSERT INTO portal_rate_limits (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(key, now+interval).first();
  if (row.count > (register?5:20)) return json({loi:'Bạn thử quá nhiều lần. Vui lòng quay lại sau.'},429,{'Retry-After':String(interval)});
  await env.DB.prepare('DELETE FROM portal_rate_limits WHERE expires_at < ?').bind(now).run();
  return null;
}


export async function portal(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (LEGACY[path]) return redirect(LEGACY[path] + url.search, 301);
  if (SECTIONS.test(path) && !path.endsWith('/') && !path.includes('.')) return redirect(path + '/' + url.search, 301);
  if (path.startsWith('/portal/') && !/^\/portal\/public\/(?:[a-z0-9.-]+|fonts\/[a-z0-9.-]+\.(?:woff2|txt)|img\/[a-z0-9.-]+\.(?:svg|png|jpg|webp))$/.test(path)) return new Response('Not found', { status: 404 });
  const portalApi = path.startsWith('/api/portal/');
  const listType = Object.entries(ROUTES).find(([, route]) => path.startsWith(route + '/'));
  // Đường dẫn trông như một trang (không có phần mở rộng, không thuộc tài nguyên/API/game)
  // để trang 404 hiển thị đúng khung site thay vì 404 rỗng của Workers Assets.
  const looksLikePage = !path.includes('.') && !/^\/(api|portal|assets|src|play|media|ws)(\/|$)/.test(path);
  if (!portalApi && !SECTIONS.test(path) && path !== '/' && !looksLikePage && path !== '/sitemap.xml' && path !== '/robots.txt' && path !== '/api/health') return null;
  // HTML ẩn danh: cho edge giữ 60 giây. Chỉ áp cho khách chưa đăng nhập và URL không tham số,
  // nên không có chuyện trả nhầm header của người đã đăng nhập.
  const cacheable = !portalApi && request.method === 'GET' && !url.search && !request.headers.get('Cookie')
    && ['/', '/tin-tuc/', '/su-kien/', '/huong-dan/'].includes(path);
  let cacheKey = null;
  if (cacheable && typeof caches !== 'undefined' && caches.default) {
    try {
      cacheKey = new Request(url.origin + path, { method: 'GET' });
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    } catch { cacheKey = null; }
  }
  const withCache = response => {
    if (!cacheable || response.status !== 200 || !cacheKey) return response;
    const copy = response.clone();
    if (ctx?.waitUntil) ctx.waitUntil(caches.default.put(cacheKey, copy));
    else caches.default.put(cacheKey, copy).catch(() => {});
    return response;
  };
  if (!portalApi && !['GET','HEAD'].includes(request.method)) return new Response('Method not allowed', { status:405, headers:{Allow:'GET, HEAD'} });
  try {
    if (path === '/api/health') {
      try {
        await env.DB.prepare('SELECT 1').first();
        return json({ ok: true, time: new Date().toISOString() }, 200, { 'Cache-Control': 'no-store' });
      } catch { return json({ ok: false }, 503, { 'Cache-Control': 'no-store' }); }
    }
    if (path === '/robots.txt') return new Response('User-agent: *\nDisallow: /admin/\nDisallow: /api/\nDisallow: /tai-khoan/\nSitemap: '+url.origin+'/sitemap.xml', {headers:{'Content-Type':'text/plain'}});
    if (path === '/sitemap.xml') {
      const posts = await env.DB.prepare(`SELECT type,slug,updated_at FROM portal_posts WHERE ${PUBLIC_POST} ORDER BY published_at DESC LIMIT 5000`).all();
      const urls = ['/', '/tin-tuc/', '/su-kien/', '/huong-dan/', '/dieu-khoan/', '/chinh-sach/'].map(p => ({ loc: p, lastmod: '' }))
        .concat(posts.results.map(p => ({ loc: articleLink(p), lastmod: String(p.updated_at).replace(' ', 'T') + 'Z' })));
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(u=>`<url><loc>${esc(url.origin+u.loc)}</loc>${u.lastmod?`<lastmod>${esc(u.lastmod)}</lastmod>`:''}</url>`).join('')+'</urlset>', {headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=1800'}});
    }
    const settingsPromise = portalApi ? null : settingsFor(env);
    const schemaPromise = portalSchema(env);
    let user = await nguoiDung(request, env);
    if (user) {
      const lock = await env.DB.prepare('SELECT den FROM khoa_tk WHERE user_id=?').bind(user.id).first();
      if (lock && (!lock.den || String(lock.den)>sqlStamp())) user=null;
    }
    const { v2 } = await schemaPromise;
    if (portalApi) return await api(request, env, url, user, v2);
    const settings = await settingsPromise;
    const render = (title, body, status=200, description='', meta={}) => shell({title,body,status,description,settings,user,path,origin:url.origin,...meta});
    const notFound = text => render('Không tìm thấy trang', notFoundPage(text), 404, 'Đường dẫn không tồn tại.');

    if (path === '/') {
      const all = (sql, ...args) => env.DB.prepare(sql).bind(...args).all().then(r => r.results);
      const [posts, events, guides] = await Promise.all([
        all(`SELECT * FROM portal_posts WHERE ${PUBLIC_POST} ORDER BY ${orderBy(v2)} LIMIT 7`),
        v2 ? all(`SELECT * FROM portal_posts WHERE type='event' AND ${PUBLIC_POST} AND starts_at != '' AND (ends_at = '' OR ends_at >= datetime('now')) ORDER BY (starts_at > datetime('now')), starts_at LIMIT 3`) : [],
        all(`SELECT * FROM portal_posts WHERE type='guide' AND ${PUBLIC_POST} ORDER BY ${orderBy(v2)} LIMIT 3`),
      ]);
      const hero = safeUrl(settings.hero) || '/portal/public/img/hero.svg';
      return withCache(render(settings.title, homePage({ settings, user, posts, events, guides }), 200, '', { jsonld: siteLd(settings, url.origin), preloadHero: hero }));
    }
    if (path === '/dang-nhap/' || path === '/dang-ky/') {
      const next = safeNext(url.searchParams.get('tiep'));
      if (user) return redirect(next || '/tai-khoan/');
      const register = path === '/dang-ky/';
      return render(register ? 'Đăng ký' : 'Đăng nhập', authPage(register, next), 200, register ? 'Tạo tài khoản chơi Huyền Thiết Khai Phong trên trình duyệt.' : '', { noindex: true });
    }
    if (path.startsWith('/tai-khoan/')) {
      const page = ACCOUNT_PAGES[path];
      if (!page) return notFound();
      if (!user) return redirect('/dang-nhap/?tiep=' + encodeURIComponent(path));
      const [title, view, script] = page;
      return render(title, view(user), 200, '', { noindex: true, scripts: script ? [script] : [] });
    }
    if (path.startsWith('/admin/')) {
      if (!user) return redirect('/dang-nhap/?tiep=' + encodeURIComponent(path));
      if (!user.admin) return render('Không có quyền', forbiddenPage(), 403, '', { noindex: true });
      const page = await adminPage(env, url, path, v2, settings);
      if (!page) return notFound();
      if (page.redirect) return redirect(page.redirect);
      return render(page.title, page.body, 200, '', { noindex: true, admin: true });
    }
    if (path === '/dieu-khoan/' || path === '/chinh-sach/') return render(path === '/dieu-khoan/' ? 'Điều khoản sử dụng' : 'Chính sách quyền riêng tư', legalPage(path));
    if (listType) {
      const [type, route] = listType;
      if (path === route + '/') {
        const page = intParam(url.searchParams.get('page'));
        const q = String(url.searchParams.get('q') || '').trim().slice(0, 100);
        const tag = v2 ? String(url.searchParams.get('tag') || '').trim().slice(0, 32) : '';
        const filterKey = type === 'guide' ? 'muc' : type === 'event' ? 'trang-thai' : '';
        const rawFilter = filterKey ? String(url.searchParams.get(filterKey) || '') : '';
        const filter = v2 && (type === 'guide' ? CATEGORIES[rawFilter] : EVENT_STATES[rawFilter]) ? rawFilter : '';
        const where = ['type=?', PUBLIC_POST], args = [type];
        if (q) {
          // Tìm được cả khi gõ không dấu ("thuy yen" khớp slug "mon-phai-thuy-yen") và không cho
          // % / _ trong từ khoá hoạt động như ký tự đại diện của LIKE.
          const normalized = searchSlug(q);
          where.push("(title LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\')");
          args.push(`%${likeEscape(q)}%`, `%${likeEscape(q)}%`, normalized ? `%${likeEscape(normalized)}%` : '');
        }
        if (tag) { where.push("(',' || tags || ',') LIKE ? ESCAPE '\\'"); args.push(`%,${likeEscape(tag)},%`); }
        if (filter && type === 'guide') { where.push('category=?'); args.push(filter); }
        if (filter && type === 'event') where.push(EVENT_SQL[filter]);
        const order = filter === 'sap-toi' ? 'starts_at ASC, id DESC' : orderBy(v2);
        const sql = where.join(' AND ');
        const [posts, count] = await Promise.all([
          env.DB.prepare(`SELECT * FROM portal_posts WHERE ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...args, PER_PAGE, (page - 1) * PER_PAGE).all(),
          env.DB.prepare(`SELECT COUNT(*) AS total FROM portal_posts WHERE ${sql}`).bind(...args).first(),
        ]);
        return withCache(render(TYPES[type], listPage({ type, posts: posts.results, page, total: count.total, perPage: PER_PAGE, q, tag, filter, v2 }), 200, '', { jsonld: siteLd(settings, url.origin), noindex: !!(q || tag) }));
      }
      const slug = decodeURIComponent(path.slice(route.length + 1).replace(/\/$/, ''));
      if (!slug || slug.includes('/')) return notFound();
      const post = await env.DB.prepare(`SELECT * FROM portal_posts WHERE type=? AND slug=? AND ${PUBLIC_POST}`).bind(type, slug).first();
      if (!post) return notFound('Bài viết chưa được công bố hoặc đã được chuyển đi.');
      const related = (await env.DB.prepare(`SELECT * FROM portal_posts WHERE type=? AND id != ? AND ${PUBLIC_POST} ORDER BY published_at DESC, id DESC LIMIT 3`).bind(type, post.id).all()).results;
      return render(post.seo_title || post.title, articlePage({ post, content: renderContent(post.content), related }), 200, post.seo_description || post.excerpt || plainText(post.content),
        { type: 'article', published: String(post.published_at).replace(' ', 'T') + 'Z', image: postImage(post, url.origin), jsonld: articleLd(post, url.origin) });
    }
    if (looksLikePage) return notFound();
  } catch (e) {
    console.error('Portal request failed', e.message);
    return portalApi ? loi(e.status||500,e.status?e.message:'Không thể xử lý yêu cầu. Vui lòng thử lại.') : unavailable();
  }
  return null;
}

async function adminPage(env, url, path, v2, settings) {
  const sub = path.slice('/admin/'.length);
  const first = sql => env.DB.prepare(sql).first();
  if (sub === '') {
    const [counts, recent, audit] = await Promise.all([
      env.DB.prepare("SELECT CASE WHEN status='published' AND published_at > datetime('now') THEN 'scheduled' ELSE status END AS s, COUNT(*) AS n FROM portal_posts GROUP BY s").all(),
      env.DB.prepare('SELECT id,title,type,status,published_at FROM portal_posts ORDER BY updated_at DESC, id DESC LIMIT 6').all(),
      env.DB.prepare('SELECT a.*, u.ten FROM portal_audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 6').all(),
    ]);
    return { title: 'Quản trị', body: adminDashboard({ counts: Object.fromEntries(counts.results.map(r => [r.s, r.n])), recent: recent.results, audit: audit.results, v2 }) };
  }
  if (sub === 'bai-viet/') {
    const page = intParam(url.searchParams.get('page'));
    const q = String(url.searchParams.get('q') || '').trim().slice(0, 100);
    const type = TYPES[url.searchParams.get('loai')] ? url.searchParams.get('loai') : '';
    const status = ['published', 'scheduled', 'draft', 'hidden'].includes(url.searchParams.get('trang-thai')) ? url.searchParams.get('trang-thai') : '';
    const where = ['1=1'], args = [];
    if (q) { where.push("(title LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\')"); args.push(`%${likeEscape(q)}%`, `%${likeEscape(searchSlug(q) || q)}%`); }
    if (type) { where.push('type=?'); args.push(type); }
    if (status === 'published') where.push("status='published' AND published_at <= datetime('now')");
    else if (status === 'scheduled') where.push("status='published' AND published_at > datetime('now')");
    else if (status) { where.push('status=?'); args.push(status); }
    const sql = where.join(' AND ');
    const [posts, count] = await Promise.all([
      env.DB.prepare(`SELECT id,title,slug,type,status,published_at${v2 ? ',pinned' : ''} FROM portal_posts WHERE ${sql} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`).bind(...args, ADMIN_PER_PAGE, (page - 1) * ADMIN_PER_PAGE).all(),
      env.DB.prepare(`SELECT COUNT(*) AS total FROM portal_posts WHERE ${sql}`).bind(...args).first(),
    ]);
    return { title: 'Bài viết', body: adminPosts({ posts: posts.results, page, pages: Math.max(1, Math.ceil(count.total / ADMIN_PER_PAGE)), total: count.total, q, type, status, v2 }) };
  }
  if (sub === 'bai-viet/moi/') return { title: 'Bài viết mới', body: adminEditor({ post: null, v2 }) };
  let m = sub.match(/^bai-viet\/(\d{1,9})\/$/);
  if (m) {
    const post = await env.DB.prepare('SELECT * FROM portal_posts WHERE id=?').bind(Number(m[1])).first();
    return post ? { title: 'Sửa: ' + post.title, body: adminEditor({ post, v2, saved: url.searchParams.has('da-luu') }) } : null;
  }
  if (sub === 'thu-vien/') {
    if (!env.MEDIA) return { title: 'Thư viện ảnh', body: adminMedia({ objects: [], configured: false }) };
    const list = await env.MEDIA.list({ prefix: 'posts/', limit: 48, cursor: url.searchParams.get('sau') || undefined });
    const objects = [...list.objects].sort((a, b) => new Date(b.uploaded) - new Date(a.uploaded));
    return { title: 'Thư viện ảnh', body: adminMedia({ objects, next: list.truncated ? list.cursor : '', configured: true }) };
  }
  if (sub === 'giao-dien/') return { title: 'Giao diện', body: adminSettings({ settings }) };
  if (sub === 'tai-khoan/') {
    const q = String(url.searchParams.get('q') || '').trim().slice(0, 20);
    const base = 'SELECT u.id,u.ten,u.admin,u.tao_luc,(k.user_id IS NOT NULL AND (k.den IS NULL OR k.den > datetime(\'now\'))) AS locked FROM users u LEFT JOIN khoa_tk k ON k.user_id=u.id';
    const users = q ? await env.DB.prepare(`${base} WHERE u.ten LIKE ? ESCAPE '\\' ORDER BY u.id DESC LIMIT 50`).bind(`%${likeEscape(q)}%`).all() : await env.DB.prepare(`${base} ORDER BY u.id DESC LIMIT 50`).all();
    return { title: 'Tài khoản', body: adminUsers({ users: users.results, q }) };
  }
  if (sub === 'nhat-ky/') {
    const page = intParam(url.searchParams.get('page'));
    const [rows, count] = await Promise.all([
      env.DB.prepare('SELECT a.*, u.ten FROM portal_audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT ? OFFSET ?').bind(50, (page - 1) * 50).all(),
      first('SELECT COUNT(*) AS total FROM portal_audit'),
    ]);
    return { title: 'Nhật ký', body: adminAudit({ rows: rows.results, page, pages: Math.max(1, Math.ceil(count.total / 50)) }) };
  }
  m = sub.match(/^preview\/(\d{1,9})\/$/);
  if (m) {
    const post = await env.DB.prepare('SELECT * FROM portal_posts WHERE id=?').bind(Number(m[1])).first();
    if (!post) return null;
    const notes = { published: 'Bài đã đăng', scheduled: 'Bài hẹn giờ · chưa công khai', draft: 'Bản nháp · chưa công khai', hidden: 'Bài đã ẩn · không công khai' };
    return { title: 'Xem trước: ' + post.title, body: articlePage({ post, content: renderContent(post.content), note: 'Xem trước — ' + notes[postStatus(post)], backHref: `/admin/bai-viet/${post.id}/` }) };
  }
  return null;
}

async function api(request, env, url, user, v2) {
  const path = url.pathname;
  if (path === '/api/portal/posts' && request.method === 'GET') {
    const type = url.searchParams.get('type');
    const filter = type && TYPES[type] ? ' AND type=?' : '';
    const query = env.DB.prepare(`SELECT id,type,title,slug,excerpt,image,published_at${v2 ? ',pinned,starts_at,ends_at' : ''} FROM portal_posts WHERE ${PUBLIC_POST}${filter} ORDER BY ${orderBy(v2)} LIMIT 8`);
    return json({data:(await (filter?query.bind(type):query).all()).results},200,{'Cache-Control':'public, max-age=30, s-maxage=60'});
  }
  if (!user) return loi(401,'Chưa đăng nhập');
  if (path === '/api/portal/password' && request.method === 'POST') {
    const body = await readBody(request);
    if (typeof body.password !== 'string' || body.password.length<8 || body.password.length>64 || typeof body.current!=='string' || body.current.length>64) return loi(400,'Mật khẩu mới cần từ 8 đến 64 ký tự');
    const row = await env.DB.prepare('SELECT u.muoi,u.bam,COALESCE(v.version,0) AS version FROM users u LEFT JOIN portal_account_versions v ON v.user_id=u.id WHERE u.id=?').bind(user.id).first();
    if (!row || Number(row.version) !== Number(user.phien_version)) return loi(409,'Phiên đã thay đổi. Vui lòng đăng nhập lại.');
    if (await bamMatKhau(body.current,unb64u(row.muoi)) !== row.bam) return loi(400,'Mật khẩu hiện tại chưa đúng');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await bamMatKhau(body.password,salt);
    const nextVersion = Number(row.version) + 1;
    const result = await env.DB.batch([
      env.DB.prepare('UPDATE users SET muoi=?,bam=? WHERE id=? AND bam=? AND COALESCE((SELECT version FROM portal_account_versions WHERE user_id=?),0)=?').bind(b64u(salt),hash,user.id,row.bam,user.id,row.version),
      // Immediately follows the conditional UPDATE in the same transaction.
      env.DB.prepare('INSERT INTO portal_account_versions(user_id,version) SELECT ?,? WHERE changes()=1 ON CONFLICT(user_id) DO UPDATE SET version=excluded.version').bind(user.id,nextVersion),
    ]);
    if (!result[0].meta.changes) return loi(409,'Tài khoản vừa thay đổi. Vui lòng đăng nhập lại.');
    // Never read a later reset's version when issuing this response's cookie.
    const cookie = await ky(env,{u:user.id,t:Date.now()+604800000,v:nextVersion});
    await audit(env,user,'password.changed',user.id);
    return json({ok:true},200,{'Set-Cookie':docCookie(cookie)});
  }
  if (!user.admin) return loi(403,'Bạn chưa có quyền quản trị');
  if (path === '/api/portal/admin/upload' && request.method === 'POST') {
    if (!env.MEDIA) return loi(503, 'Kho ảnh chưa được cấu hình');
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string') return loi(400, 'Thiếu tệp ảnh');
    if (file.size > 8 * 1024 * 1024) return loi(413, 'Ảnh tối đa 8 MB');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = imageKind(bytes);
    if (!kind) return loi(415, 'Chỉ nhận ảnh WebP, PNG hoặc JPEG');
    const key = `posts/${new Date().toISOString().slice(0,7)}/${crypto.randomUUID().replace(/-/g,'').slice(0,16)}.${kind.ext}`;
    await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.type, cacheControl: 'public, max-age=31536000, immutable' } });
    await audit(env, user, 'media.uploaded', key);
    return json({ ok: true, url: '/media/' + key, key, bytes: bytes.length });
  }
  if (path === '/api/portal/admin/preview' && request.method === 'POST') {
    const body = await readBody(request);
    if (typeof body.content !== 'string' || body.content.length > 100000) return loi(400, 'Nội dung chưa hợp lệ');
    return json({ ok: true, html: renderContent(body.content).html }, 200, { 'Cache-Control': 'no-store' });
  }
  if (path === '/api/portal/admin/users' && request.method === 'POST') {
    const body = await readBody(request);
    if (!['lock','unlock'].includes(body.action) || typeof body.username !== 'string') return loi(400,'Thao tác chưa hợp lệ');
    const target = await env.DB.prepare('SELECT id,admin FROM users WHERE ten=?').bind(body.username).first();
    if (!target) return loi(404,'Không tìm thấy tài khoản');
    if (target.admin) return loi(409,'Tài khoản quản trị cần được xử lý trong quy trình quản trị riêng');
    const lockChange = body.action === 'lock'
      ? env.DB.prepare("INSERT INTO khoa_tk(user_id,ly_do,boi,luc) VALUES (?,'Khóa từ portal',?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET den=NULL,ly_do=excluded.ly_do,boi=excluded.boi,luc=excluded.luc").bind(target.id,user.ten)
      : env.DB.prepare('DELETE FROM khoa_tk WHERE user_id=?').bind(target.id);
    await env.DB.batch([lockChange, lenhThuHoiPhien(env, target.id)]);
    await audit(env,user,'user.'+body.action,target.id);
    return json({ok:true});
  }
  if (path === '/api/portal/admin/posts' && request.method === 'GET') {
    const id = Number(url.searchParams.get('id'));
    const post = await env.DB.prepare('SELECT * FROM portal_posts WHERE id=?').bind(id).first();
    return post?json({data:post}):loi(404,'Không tìm thấy bài viết');
  }
  if (path === '/api/portal/admin/posts' && request.method === 'POST') {
    const body = await readBody(request);
    const p = validatePost(body, v2);
    const cols = ['type','title','slug','excerpt','content','image','seo_title','seo_description','og_image','status','published_at', ...(v2 ? V2_COLUMNS : [])];
    const values = cols.map(c => p[c]);
    let result;
    try {
      result = body.id
        ? await env.DB.prepare(`UPDATE portal_posts SET ${cols.map(c => c + '=?').join(',')},updated_at=CURRENT_TIMESTAMP WHERE id=? RETURNING id`).bind(...values, Number(body.id)).first()
        : await env.DB.prepare(`INSERT INTO portal_posts(${cols.join(',')},author_id) VALUES (${cols.map(() => '?').join(',')},?) RETURNING id`).bind(...values, user.id).first();
    } catch(e) { if (String(e.message).includes('UNIQUE')) return loi(409,'Slug đã được dùng bởi bài khác'); throw e; }
    if (!result) return loi(404,'Không tìm thấy bài viết');
    await audit(env,user,'post.saved',result.id);
    return json({ok:true,id:result.id});
  }
  if (path === '/api/portal/admin/hide' && request.method === 'POST') {
    const body = await readBody(request);
    const result = await env.DB.prepare("UPDATE portal_posts SET status='hidden',updated_at=CURRENT_TIMESTAMP WHERE id=? RETURNING id").bind(Number(body.id)).first();
    if (!result) return loi(404,'Không tìm thấy bài viết');
    await audit(env,user,'post.hidden',result.id);
    return json({ok:true});
  }
  if (path === '/api/portal/admin/settings' && request.method === 'POST') {
    const body = await readBody(request);
    const settings = {};
    for (const key of Object.keys(DEFAULTS)) {
      settings[key] = key === 'popup_enabled' ? !!body[key] : String(body[key]??DEFAULTS[key]).trim();
      if (typeof settings[key]==='string' && settings[key].length>2048) return loi(400,'Cấu hình quá dài');
    }
    for (const key of ['hero','logo','community','support']) if (settings[key] && !safeUrl(settings[key])) return loi(400,'Đường dẫn '+key+' chưa hợp lệ');
    if (!settings.title || !/^#[a-f0-9]{6}$/i.test(settings.accent)) return loi(400,'Cần tên website và màu nhấn hợp lệ');
    await env.DB.prepare("INSERT INTO portal_settings(key,value) VALUES ('site',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(settings)).run();
    await audit(env,user,'settings.saved','site');
    return json({ok:true});
  }
  return loi(404,'Không tìm thấy API');
}

export function sameOriginWrite(request) {
  if (!methodWrites.has(request.method)) return null;
  const origin = request.headers.get('Origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return loi(403,'Nguồn yêu cầu không hợp lệ');
  const type = request.headers.get('Content-Type') || '';
  // Tải ảnh lên dùng multipart/form-data (Origin vẫn được kiểm tra ở trên).
  if (new URL(request.url).pathname === '/api/portal/admin/upload' && type.includes('multipart/form-data')) return null;
  if (!type.includes('application/json')) return loi(415,'Yêu cầu JSON');
  return null;
}
