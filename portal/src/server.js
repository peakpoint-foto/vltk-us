import { nguoiDung, json, loi, bamMatKhau, unb64u, b64u, ky, docCookie, lenhThuHoiPhien } from '../../backend/src/util.js';
import { BRAND, TYPES, ROUTES, DEFAULTS, esc, safeUrl, paragraphs, postRows, shell, home, authPage, accountPage, adminPage, articleLink, siteLd, articleLd } from './view.js';
import {wikiRoute,wikiEnabled,wikiUrls} from './wiki-server.js';
import {readSchedule} from '../../backend/src/wiki/public-schedule.js';
import {cmsEnabled,contentRole,requireContent} from './cms-policy.js';
import {cmsApi} from './cms-api.js';
import {readEditable} from './cms-revisions.js';
import {cmsPage,revisionPreview,cmsOperationsPage} from './cms-view.js';

const PUBLIC_POST = "status = 'published' AND published_at <= datetime('now')";
const methodWrites = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const pageRoutes = new Set(['/', '/tin-tuc/', '/su-kien/', '/huong-dan/', '/dang-nhap/', '/dang-ky/', '/tai-khoan/', '/admin/', '/dieu-khoan/', '/chinh-sach/']);

async function settingsFor(env) {
  const row = await env.DB.prepare("SELECT value FROM portal_settings WHERE key='site'").first();
  return { ...DEFAULTS, ...(row ? JSON.parse(row.value) : {}) };
}
function redirect(path) { return new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store' } }); }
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
function validatePost(body) {
  const post = {};
  for (const key of ['title','slug','type','status','excerpt','content','image','published_at','seo_title','seo_description','og_image']) post[key] = String(body[key] || '').trim();
  if (!post.title || post.title.length > 180 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(post.slug) || post.slug.length > 160 || !TYPES[post.type] || !['draft','published','hidden'].includes(post.status) || !post.content || post.content.length > 100000 || post.excerpt.length > 500) throw Object.assign(new Error('Kiểm tra tiêu đề, slug, nội dung và trạng thái bài'), { status: 400 });
  if (post.image && (!safeUrl(post.image) || post.image.length > 2048)) throw Object.assign(new Error('URL ảnh chưa hợp lệ'), { status: 400 });
  if (post.seo_title.length > 70 || post.seo_description.length > 200) throw Object.assign(new Error('Tiêu đề SEO tối đa 70 ký tự, mô tả SEO tối đa 200'), { status: 400 });
  if (post.og_image && (!safeUrl(post.og_image) || post.og_image.length > 2048)) throw Object.assign(new Error('URL ảnh chia sẻ chưa hợp lệ'), { status: 400 });
  const published = new Date(post.published_at);
  if (Number.isNaN(published.getTime())) throw Object.assign(new Error('Lịch đăng chưa hợp lệ'), { status: 400 });
  post.published_at = published.toISOString().slice(0,19).replace('T',' ');
  for(const key of ['starts_at','ends_at']){
    post[key]='';
    if(body[key]){const date=new Date(body[key]);if(Number.isNaN(date.getTime()))throw Object.assign(new Error('Thời gian sự kiện chưa hợp lệ'),{status:400});post[key]=date.toISOString();}
  }
  if(!!post.starts_at!==!!post.ends_at||post.starts_at&&post.ends_at<=post.starts_at)throw Object.assign(new Error('Cần đủ thời gian bắt đầu và kết thúc hợp lệ'),{status:400});
  return post;
}

function imageKind(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { type: 'image/png', ext: 'png' };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  return null;
}

function postImage(post, origin) {
  const custom = safeUrl(post.og_image || '') || safeUrl(post.image || '');
  return custom ? new URL(custom, origin).href : '';
}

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
  const wikiApi=path.startsWith('/api/portal/wiki/')||path==='/api/portal/activities';
  const wikiPage=path==='/wiki'||path.startsWith('/wiki/');
  if(wikiApi)return wikiRoute(request,env,ctx);
  if (pageRoutes.has(path + '/') && path !== '/') return redirect(path + '/' + url.search);
  if (path.startsWith('/portal/') && !/^\/portal\/public\/(?:[a-z0-9.-]+|reference\/(?:[A-Za-z0-9-]+\.(?:webp|png|svg)|ns\/[A-Za-z0-9-]+\.(?:webp|json))|characters\/skill-effects\/[a-z0-9-]+\.(?:png|webp))$/.test(path)) return new Response('Not found', { status: 404 });
  const portalApi = path.startsWith('/api/portal/');
  const listType = Object.entries(ROUTES).find(([, route]) => path === route+'/' || path.startsWith(route+'/'));
  // Đường dẫn trông như một trang (không có phần mở rộng, không thuộc tài nguyên/API/game)
  // để trang 404 hiển thị đúng khung site thay vì 404 rỗng của Workers Assets.
  const looksLikePage = !path.includes('.') && !/^\/(api|portal|assets|src|play)(\/|$)/.test(path);
  if (!portalApi && !pageRoutes.has(path) && !listType && !looksLikePage && path !== '/sitemap.xml' && path !== '/robots.txt' && path !== '/api/health') return null;
  // HTML ẩn danh: cho edge giữ 60 giây. Chỉ áp cho khách chưa đăng nhập và URL không tham số,
  // nên không có chuyện trả nhầm header của người đã đăng nhập.
  const cacheable = !portalApi && request.method === 'GET' && !url.search && !request.headers.get('Cookie')
    && ['/', '/tin-tuc/', '/su-kien/', '/huong-dan/'].includes(path);
  let cacheKey = null;
  if (cacheable && typeof caches !== 'undefined' && caches.default) {
    try {
      const variant=[...(wikiEnabled(env)?['portal-wiki=1']:[]),...(env.PORTAL_V2_ENABLED==='1'?['portal-v2=1']:[])].join('&');
      cacheKey = new Request(url.origin + path + (variant?'?'+variant:''), { method: 'GET' });
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    } catch { cacheKey = null; }
  }
  const withCache = response => {
    if (!cacheable || response.status !== 200 || !cacheKey) return response;
    // Chỉ Cache API của Worker giữ bản này (khoá theo URL, chỉ dành cho khách chưa đăng nhập).
    // Phản hồi trả ra vẫn no-store nên trình duyệt và edge không dùng chung bản của người khác.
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
      const posts = await env.DB.prepare(`SELECT type,slug,updated_at FROM portal_posts WHERE ${PUBLIC_POST}`).all();
      const urls = ['/', '/tin-tuc/', '/su-kien/', '/huong-dan/'].map(p => ({ loc: p, lastmod: '' }))
        .concat(posts.results.map(p => ({ loc: articleLink(p), lastmod: p.updated_at.replace(' ', 'T') + 'Z' })))
        .concat(wikiEnabled(env)?[{loc:'/wiki/',lastmod:''},...wikiUrls()]:[]);
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(u=>`<url><loc>${esc(url.origin+u.loc)}</loc>${u.lastmod?`<lastmod>${esc(u.lastmod)}</lastmod>`:''}</url>`).join('')+'</urlset>', {headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=1800'}});
    }
    const settingsPromise = portalApi ? null : settingsFor(env);
    const homePromise = path === '/' && !portalApi
      ? env.DB.prepare(`SELECT * FROM portal_posts WHERE ${PUBLIC_POST}${env.PORTAL_V2_ENABLED==='1'?" AND type IN ('news','event')":''} ORDER BY published_at DESC,id DESC LIMIT 5`).all()
      : null;
    let user = await nguoiDung(request, env);
    if (user) {
      const lock = await env.DB.prepare('SELECT den FROM khoa_tk WHERE user_id=?').bind(user.id).first();
      if (lock && (!lock.den || String(lock.den)>new Date().toISOString().slice(0,19).replace('T',' '))) user=null;
      if(user&&cmsEnabled(env))user.cmsRole=await contentRole(env,user);
    }
    if (portalApi) return await api(request, env, url, user);
    const [settings, homeFeed] = await Promise.all([settingsPromise, homePromise]);
    const render = (title, body, status=200, description='', meta={}) => shell({title,body,status,description,settings,user,path,origin:url.origin,wikiEnabled:wikiEnabled(env),...meta});
    if(wikiPage)return wikiRoute(request,env,ctx,render);
    if (path === '/') {
      const v2=env.PORTAL_V2_ENABLED==='1';
      const schedule=v2?await readSchedule(env):null;
      return withCache(render(BRAND, home(settings, homeFeed.results,{v2,wikiEnabled:wikiEnabled(env),schedule}), 200, '', { jsonld: siteLd(settings, url.origin) }));
    }
    if (path === '/dang-nhap/' || path === '/dang-ky/') return user ? redirect('/tai-khoan/') : render(path.includes('dang-ky')?'Đăng ký':'Đăng nhập',authPage(path.includes('dang-ky')),200,'',{noindex:true});
    if (path === '/tai-khoan/') return user ? render('Tài khoản',accountPage(user),200,'',{noindex:true}) : redirect('/dang-nhap/');
    if (path === '/admin/' || path === '/admin/operations/') {
      if (!user) return redirect('/dang-nhap/');
      if(cmsEnabled(env)&&path==='/admin/'){
        const role=await requireContent(env,user);
        const posts=await env.DB.prepare(`SELECT p.id,COALESCE(json_extract(r.snapshot,'$.title'),p.title) AS title,p.status,COALESCE(s.revision,0) AS revision FROM portal_posts p LEFT JOIN portal_post_state s ON s.post_id=p.id LEFT JOIN portal_post_revisions r ON r.post_id=p.id AND r.revision=s.revision ORDER BY p.updated_at DESC,p.id DESC LIMIT 200`).all();
        return render('Biên tập nội dung',cmsPage(posts.results,role),200,'',{noindex:true});
      }
      if (!user.admin) return render('Không có quyền', '<section class="page"><h1>Bạn chưa có quyền quản trị.</h1><a href="/">Về trang chủ</a></section>',403);
      if(cmsEnabled(env)&&path==='/admin/operations/'){
        const users=await env.DB.prepare('SELECT id,ten,admin FROM users ORDER BY id DESC LIMIT 50').all();
        return render('Cấu hình',cmsOperationsPage(settings,users.results),200,'',{noindex:true});
      }
      const [posts,users] = await Promise.all([
        env.DB.prepare('SELECT * FROM portal_posts ORDER BY updated_at DESC LIMIT 200').all(),
        env.DB.prepare('SELECT id,ten,admin,tao_luc FROM users ORDER BY id DESC LIMIT 50').all(),
      ]);
      return render('Quản trị',adminPage(posts.results,settings,users.results),200,'',{noindex:true});
    }
    if (path.startsWith('/admin/preview/')) {
      if (!user) return redirect('/dang-nhap/');
      if(cmsEnabled(env)){
        await requireContent(env,user);
        const current=await readEditable(env,Number(path.slice('/admin/preview/'.length).replace(/\/$/,'')));
        return render(current.post.title,revisionPreview(current.post,current.revision),200,'',{noindex:true});
      }
      if (!user.admin) return render('Không có quyền', '<section class="page"><h1>Bạn chưa có quyền quản trị.</h1></section>',403);
      const id = Number(path.slice('/admin/preview/'.length).replace(/\/$/,''));
      const post = Number.isInteger(id) && id > 0 ? await env.DB.prepare('SELECT * FROM portal_posts WHERE id=?').bind(id).first() : null;
      if (!post) return render('Không tìm thấy bài', '<section class="page"><h1>Không tìm thấy bài viết.</h1><a href="/admin/">Về quản trị</a></section>',404);
      const when = new Date(post.published_at.replace(' ','T')+'Z');
      const note = post.status === 'published' && when <= new Date() ? 'bài đã đăng'
        : when > new Date() ? 'bài hẹn giờ · chưa công khai'
        : post.status === 'hidden' ? 'bài đã ẩn · không công khai' : 'bản nháp · chưa công khai';
      return render(post.seo_title || post.title, `<article class="page reading"><a href="/admin/#articles">← Quản trị</a><p class="eyebrow">XEM TRƯỚC — ${esc(note)}</p><h1>${esc(post.title)}</h1>${post.excerpt?`<p class="lead">${esc(post.excerpt)}</p>`:''}${post.image?`<img class="article-image" src="${esc(safeUrl(post.image))}" alt="">`:''}<div class="article-content">${paragraphs(post.content)}</div></article>`, 200, post.seo_description || post.excerpt, { noindex: true });
    }
    if (path === '/dieu-khoan/' || path === '/chinh-sach/') return render('Thông tin sử dụng', '<section class="page reading"><h1>Thông tin sử dụng</h1><p>Tài khoản được dùng để đăng nhập cổng thông tin và chơi game. Người chơi cần giữ kín mật khẩu và tôn trọng cộng đồng.</p><p>Hệ thống lưu tên tài khoản, mật khẩu đã băm và dữ liệu nhân vật. Cookie phiên dùng để duy trì đăng nhập.</p><p>Chính sách chi tiết sẽ được đơn vị vận hành công bố trước khi mở dịch vụ chính thức.</p></section>');
    if (listType) {
      const [type,route] = listType;
      if (path === route+'/') {
        const page = Math.min(10000,Math.max(1,Number.parseInt(url.searchParams.get('page'),10)||1));
        const q = String(url.searchParams.get('q')||'').trim().slice(0,100);
        // Tìm được cả khi gõ không dấu ("thuy yen" khớp slug "mon-phai-thuy-yen") và không cho
        // % / _ trong từ khoá hoạt động như ký tự đại diện của LIKE.
        const normalized = q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D')
          .toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
        const escaped = value => value.replace(/[\\%_]/g, c => '\\' + c);
        const nameLike = `%${escaped(q)}%`, slugLike = normalized ? `%${escaped(normalized)}%` : '';
        const filter = `type=? AND ${PUBLIC_POST} AND (title LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\')`;
        const [posts,count] = await Promise.all([
          env.DB.prepare(`SELECT * FROM portal_posts WHERE ${filter} ORDER BY published_at DESC,id DESC LIMIT 12 OFFSET ?`).bind(type,nameLike,nameLike,slugLike,(page-1)*12).all(),
          env.DB.prepare(`SELECT COUNT(*) AS total FROM portal_posts WHERE ${filter}`).bind(type,nameLike,nameLike,slugLike).first(),
        ]);
        return withCache(render(TYPES[type], `<section class="page"><p class="eyebrow">CHUYỂN ĐỘNG GIANG HỒ</p><h1>${TYPES[type]}</h1><form class="search"><input name="q" value="${esc(q)}" placeholder="Tìm bài viết" aria-label="Tìm bài viết"><button>Tìm kiếm ↗</button></form><div class="listing">${postRows(posts.results)}</div><div class="pagination">${page>1?`<a href="?page=${page-1}&q=${encodeURIComponent(q)}">← Trang trước</a>`:''}<span>Trang ${page}</span>${page*12<count.total?`<a href="?page=${page+1}&q=${encodeURIComponent(q)}">Trang sau →</a>`:''}</div></section>`, 200, '', { jsonld: siteLd(settings, url.origin) }));
      }
      const slug = decodeURIComponent(path.slice(route.length+1).replace(/\/$/,''));
      const post = await env.DB.prepare(`SELECT * FROM portal_posts WHERE type=? AND slug=? AND ${PUBLIC_POST}`).bind(type,slug).first();
      if (!post) return render('Không tìm thấy bài', '<section class="page"><h1>Bài viết chưa được công bố.</h1><a href="/">Về trang chủ</a></section>',404);
      return render(post.seo_title || post.title,`<article class="page reading"><a href="${route}/">← ${TYPES[type]}</a><p class="eyebrow">HUYỀN THIẾT KHAI PHONG</p><h1>${esc(post.title)}</h1><p class="lead">${esc(post.excerpt)}</p>${post.image?`<img class="article-image" src="${esc(safeUrl(post.image))}" alt="">`:''}<div class="article-content">${paragraphs(post.content)}</div><a class="outline-button" href="/play/">Chơi ngay ↗</a></article>`,200,post.seo_description || post.excerpt,{type:'article',published:post.published_at.replace(' ','T')+'Z',image:postImage(post,url.origin),jsonld:articleLd(post,url.origin)});
    }
    if (!path.includes('.') && !/^\/(api|portal|assets|src|play)(\/|$)/.test(path)) {
      return render('Không tìm thấy trang', '<section class="page"><h1>Không tìm thấy trang</h1><p>Đường dẫn bạn mở không tồn tại hoặc đã được chuyển đi.</p><p><a class="outline-button" href="/">Về trang chủ</a></p></section>', 404, 'Đường dẫn không tồn tại.');
    }
  } catch (e) {
    if(!e.status)console.error('Portal request failed', e.message);
    const status=Number.isInteger(e.status)&&e.status>=400&&e.status<500?e.status:503;
    return portalApi ? loi(e.status||500,e.status?e.message:'Không thể xử lý yêu cầu. Vui lòng thử lại.') : new Response(status<500?e.message:'Cổng thông tin tạm thời chưa sẵn sàng. Vui lòng thử lại.',{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
  }
  return null;
}

async function api(request, env, url, user) {
  const path = url.pathname;
  if (path === '/api/portal/posts' && request.method === 'GET') {
    const type = url.searchParams.get('type');
    const filter = type && TYPES[type] ? ' AND type=?' : '';
    const newsOnly=url.searchParams.get('feed')==='news'?" AND type IN ('news','event')":'';
    const query = env.DB.prepare(`SELECT * FROM portal_posts WHERE ${PUBLIC_POST}${filter}${newsOnly} ORDER BY published_at DESC,id DESC LIMIT 8`);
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
  if(cmsEnabled(env)&&path.startsWith('/api/portal/admin/')){
    const result=await cmsApi(request,env,url,user,{readBody,validatePost});
    if(result)return result;
  }
  const editorUpload=cmsEnabled(env)&&path==='/api/portal/admin/upload'&&(await contentRole(env,user))==='editor';
  if (!user.admin&&!editorUpload) return loi(403,'Bạn chưa có quyền quản trị');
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
    const p = validatePost(body);
    const values = [p.type,p.title,p.slug,p.excerpt,p.content,p.image,p.seo_title,p.seo_description,p.og_image,p.status,p.published_at];
    let result;
    try {
      result = body.id ? await env.DB.prepare('UPDATE portal_posts SET type=?,title=?,slug=?,excerpt=?,content=?,image=?,seo_title=?,seo_description=?,og_image=?,status=?,published_at=?,updated_at=CURRENT_TIMESTAMP WHERE id=? RETURNING id').bind(...values,Number(body.id)).first() : await env.DB.prepare('INSERT INTO portal_posts(type,title,slug,excerpt,content,image,seo_title,seo_description,og_image,status,published_at,author_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id').bind(...values,user.id).first();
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
    if (!settings.title || !settings.hero || !/^#[a-f0-9]{6}$/i.test(settings.accent)) return loi(400,'Cần tên web, ảnh banner và màu hợp lệ');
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
