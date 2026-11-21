// Test portal v2: node --import ./backend/test/register.mjs --test portal/test/portal.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { makeEnv, request, addUser, cookieFor, addPost, ROOT } from './harness.mjs';
import { renderContent, plainText } from '../src/content.js';
import { html, raw, safeUrl } from '../src/html.js';
import { normalizeSettings } from '../src/views/site.js';

const text = async res => ({ status: res.status, body: await res.text(), headers: res.headers });
async function setup(schemaLevel = 'v2') {
  const env = await makeEnv({ schemaLevel });
  const admin = await cookieFor(env, await addUser(env, 'quantri', { admin: true }));
  const player = await cookieFor(env, await addUser(env, 'tieudao'));
  return { env, admin, player };
}

test('html`` tự escape, raw() và html lồng nhau giữ nguyên', () => {
  assert.equal(String(html`<p>${'<b>"x"</b>'}</p>`), '<p>&lt;b&gt;&quot;x&quot;&lt;/b&gt;</p>');
  assert.equal(String(html`<p>${html`<b>${'&'}</b>`}${raw('<i>')}${null}${false}${['a', 'b']}</p>`), '<p><b>&amp;</b><i>ab</p>');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('//evil.com/x'), '');
  assert.equal(safeUrl('http://x.com'), '');
  assert.equal(safeUrl('/media/a.webp'), '/media/a.webp');
  assert.equal(safeUrl('https://x.com/a'), 'https://x.com/a');
});

test('renderContent: cú pháp mới, mục lục, tương thích bài cũ và chặn link nguy hiểm', () => {
  const { html: out, toc } = renderContent('## Một\n\nĐoạn **đậm** và *nghiêng*.\nDòng hai\n\n## Một\n\n- a\n- [b](/huong-dan/x/)\n\n1. x\n2. y\n\n> ghi chú\n\n---\n\n![Ảnh](/media/a.webp)\n\n### Nhỏ\nnối tiếp');
  assert.deepEqual(toc.map(t => t.id), ['mot', 'mot-2']);
  assert.match(out, /<h2 id="mot">Một<\/h2><p>Đoạn <strong>đậm<\/strong> và <em>nghiêng<\/em>.<br>Dòng hai<\/p>/);
  assert.match(out, /<ul><li>a<\/li><li><a href="\/huong-dan\/x\/">b<\/a><\/li><\/ul><ol><li>x<\/li><li>y<\/li><\/ol>/);
  assert.match(out, /<blockquote>ghi chú<\/blockquote><hr><figure><img src="\/media\/a.webp" alt="Ảnh"/);
  assert.match(out, /<h3 id="nho">Nhỏ<\/h3><p>nối tiếp<\/p>/);
  const evil = renderContent('[x](javascript:alert(1)) <script>alert(1)</script>\n\n![x](data:image/png;base64,AAA)\n\n[ext](https://a.vn/b)').html;
  assert.doesNotMatch(evil, /<script|href="javascript|src="data:/);
  assert.match(evil, /&lt;script&gt;/);
  assert.match(evil, /<a href="https:\/\/a.vn\/b" target="_blank" rel="noopener">ext<\/a>/);
  assert.equal(plainText('## A\n\n**b** [c](/d)'), 'A b c');
});

test('normalizeSettings bỏ ảnh tham chiếu cũ và màu nhấn mặc định cũ', () => {
  const s = normalizeSettings({ hero: '/portal/public/reference/hero-v3.png', accent: '#b88a42', logo: 'javascript:x' });
  assert.equal(s.hero, ''); assert.equal(s.logo, ''); assert.equal(s.accent, '#c9a45c');
  assert.equal(normalizeSettings({ hero: '/media/posts/a.webp', accent: '#123456' }).hero, '/media/posts/a.webp');
});

for (const level of ['v1', 'v2']) {
  test(`trang công khai hiển thị trên DB ${level}`, async () => {
    const { env } = await setup(level);
    await addPost(env, { title: 'Tin <script>x</script>', slug: 'tin-a', content: '## A\n\nB\n\n## C\n\nD\n\n## E\n\nF' });
    await addPost(env, { type: 'event', title: 'Sự kiện A', slug: 'su-kien-a' });
    await addPost(env, { type: 'guide', title: 'Cẩm nang A', slug: 'cam-nang-a' });
    await addPost(env, { title: 'Nháp', slug: 'nhap', status: 'draft' });
    await addPost(env, { title: 'Hẹn giờ', slug: 'hen-gio', published_at: '2099-01-01 00:00:00' });
    for (const path of ['/', '/tin-tuc/', '/su-kien/', '/huong-dan/', '/tin-tuc/tin-a/', '/su-kien/su-kien-a/', '/dang-nhap/', '/dang-ky/', '/dieu-khoan/', '/chinh-sach/']) {
      const r = await text(await request(env, path));
      assert.equal(r.status, 200, path);
      assert.doesNotMatch(r.body, /<script>x<\/script>/, path);
      assert.doesNotMatch(r.body, /portal\/public\/reference|characters\/skill-effects/, path);
      assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
    }
    const home = await text(await request(env, '/'));
    assert.match(home.body, /Tin &lt;script&gt;x&lt;\/script&gt;/);
    assert.doesNotMatch(home.body, /Nháp|Hẹn giờ/);
    const article = await text(await request(env, '/tin-tuc/tin-a/'));
    assert.match(article.body, /class="toc"/);
    assert.match(article.body, /application\/ld\+json/);
    assert.equal((await request(env, '/tin-tuc/nhap/')).status, 404);
    assert.equal((await request(env, '/tin-tuc/hen-gio/')).status, 404);
    const sitemap = await text(await request(env, '/sitemap.xml'));
    assert.match(sitemap.body, /\/tin-tuc\/tin-a\//); assert.doesNotMatch(sitemap.body, /nhap|hen-gio/);
  });
}

test('chuyển hướng: dấu gạch chéo cuối và trang cũ .html', async () => {
  const { env } = await setup();
  for (const [from, to] of [['/tin-tuc', '/tin-tuc/'], ['/admin', '/admin/'], ['/tin-tuc/abc', '/tin-tuc/abc/'], ['/weekly.html', '/tai-khoan/hanh-trinh-tuan/'], ['/luc-chien.html', '/tai-khoan/luc-chien/'], ['/supporter.html', '/tai-khoan/huy-hieu/'], ['/weekly', '/tai-khoan/hanh-trinh-tuan/']]) {
    const r = await request(env, from);
    assert.equal(r.status, 301, from); assert.equal(new URL(r.headers.get('location'), 'https://portal.test').pathname, to, from);
  }
  assert.equal((await request(env, '/khong-ton-tai/')).status, 404);
  assert.equal((await request(env, '/portal/public/reference/hero.webp')).status, 404);
  assert.equal((await request(env, '/portal/public/fonts/lora-latin-wght-normal.woff2')).status, 200);
  assert.equal((await request(env, '/portal/public/img/hero.svg')).status, 200);
});

test('trang tài khoản: cần đăng nhập, giữ id phần tử cho script cũ', async () => {
  const { env, player } = await setup();
  const r = await request(env, '/tai-khoan/luc-chien/');
  assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/dang-nhap/?tiep=%2Ftai-khoan%2Fluc-chien%2F');
  const login = await text(await request(env, '/dang-nhap/?tiep=/tai-khoan/luc-chien/'));
  assert.match(login.body, /name="tiep" value="\/tai-khoan\/luc-chien\/"/);
  const evil = await text(await request(env, '/dang-nhap/?tiep=https://evil.com'));
  assert.doesNotMatch(evil.body, /evil\.com/);
  const ids = {
    '/tai-khoan/hanh-trinh-tuan/': ['weekly-progress', 'weekly-detail', 'weekly-character', 'weekly-status', '/src/weekly-page.js', 'data-action="claim-pve"'],
    '/tai-khoan/luc-chien/': ['power-character', 'power-total', 'power-rank', 'power-status', 'power-items', 'power-leaderboard', 'power-refresh', 'power-realm', '/src/power-page.js'],
    '/tai-khoan/huy-hieu/': ['badge-form', 'badge-character', 'badge-buy', 'badge-status', 'badge-price', '/src/supporter-page.js'],
    '/tai-khoan/': ['data-logout'], '/tai-khoan/bao-mat/': ['data-password'],
  };
  for (const [path, needles] of Object.entries(ids)) {
    const page = await text(await request(env, path, { cookie: player }));
    assert.equal(page.status, 200, path);
    for (const n of needles) assert.ok(page.body.includes(n), `${path} thiếu ${n}`);
  }
  assert.equal((await request(env, '/dang-nhap/', { cookie: player })).status, 303);
  assert.equal((await request(env, '/tai-khoan/khong-co/', { cookie: player })).status, 404);
});

for (const level of ['v1', 'v2']) {
  test(`quản trị trên DB ${level}: quyền, mọi trang con, lưu bài`, async () => {
    const { env, admin, player } = await setup(level);
    assert.equal((await request(env, '/admin/', { cookie: player })).status, 403);
    assert.equal((await request(env, '/admin/')).status, 303);
    const id = await addPost(env, { title: 'Bài <b>', slug: 'bai-b' });
    for (const path of ['/admin/', '/admin/bai-viet/', '/admin/bai-viet/?trang-thai=draft&loai=news&q=b', '/admin/bai-viet/moi/', `/admin/bai-viet/${id}/`, '/admin/thu-vien/', '/admin/giao-dien/', '/admin/tai-khoan/', '/admin/tai-khoan/?q=tieu', '/admin/nhat-ky/', `/admin/preview/${id}/`]) {
      const r = await text(await request(env, path, { cookie: admin }));
      assert.equal(r.status, 200, path); assert.doesNotMatch(r.body, /Bài <b>/, path);
      assert.match(r.body, /admin\.js\?v=/);
      if (/^\/admin\/(bai-viet\/|$)/.test(path)) assert.equal(r.body.includes('0021_portal_v2.sql'), level === 'v1', path);
    }
    assert.equal((await request(env, '/admin/khong-co/', { cookie: admin })).status, 404);
    assert.equal((await request(env, '/admin/bai-viet/99999/', { cookie: admin })).status, 404);
    const body = { title: 'Sự kiện mới', slug: 'su-kien-moi', type: 'event', status: 'published', content: 'Nội dung', published_at: '2026-01-01T00:00:00Z', tags: 'Tống Kim, PvP', pinned: true, starts_at: '2026-01-01T00:00:00Z', ends_at: '2099-01-01T00:00:00Z' };
    const saved = await request(env, '/api/portal/admin/posts', { method: 'POST', cookie: admin, body });
    assert.equal(saved.status, 200, await saved.clone().text());
    const row = await env.DB.prepare('SELECT * FROM portal_posts WHERE slug=?').bind('su-kien-moi').first();
    if (level === 'v2') {
      assert.equal(row.tags, 'Tống Kim,PvP'); assert.equal(row.pinned, 1); assert.equal(row.starts_at, '2026-01-01 00:00:00');
      const live = await text(await request(env, '/su-kien/?trang-thai=dang-dien-ra'));
      assert.match(live.body, /Sự kiện mới/); assert.match(live.body, /Đang diễn ra/);
      assert.doesNotMatch((await text(await request(env, '/su-kien/?trang-thai=sap-toi'))).body, /Sự kiện mới/);
      assert.match((await text(await request(env, '/su-kien/?tag=PvP'))).body, /Sự kiện mới/);
      assert.match((await text(await request(env, '/'))).body, /events-title/);
      const bad1 = await request(env, '/api/portal/admin/posts', { method: 'POST', cookie: admin, body: { ...body, slug: 'x1', ends_at: '2025-01-01T00:00:00Z' } });
      assert.equal(bad1.status, 400);
      const bad2 = await request(env, '/api/portal/admin/posts', { method: 'POST', cookie: admin, body: { ...body, slug: 'x2', tags: 'a,b,c,d,e,f,g' } });
      assert.equal(bad2.status, 400);
    } else {
      assert.equal(row.title, 'Sự kiện mới'); assert.equal('tags' in row, false);
    }
    const dup = await request(env, '/api/portal/admin/posts', { method: 'POST', cookie: admin, body: { ...body, ends_at: '' } });
    assert.equal(dup.status, 409);
    const preview = await (await request(env, '/api/portal/admin/preview', { method: 'POST', cookie: admin, body: { content: '## Hi\n\n<x>' } })).json();
    assert.equal(preview.html, '<h2 id="hi">Hi</h2><p>&lt;x&gt;</p>');
    assert.equal((await request(env, '/api/portal/admin/preview', { method: 'POST', cookie: player, body: { content: 'x' } })).status, 403);
  });
}

test('cấu hình: hero được để trống, URL lạ bị từ chối, màu sai bị từ chối', async () => {
  const { env, admin } = await setup();
  const base = { title: 'Huyền Thiết Khai Phong', hero: '', accent: '#c9a45c', popup: 'Xin chào', popup_enabled: true, announcement: 'A' };
  assert.equal((await request(env, '/api/portal/admin/settings', { method: 'POST', cookie: admin, body: base })).status, 200);
  assert.match((await text(await request(env, '/'))).body, /id="event-popup"/);
  assert.equal((await request(env, '/api/portal/admin/settings', { method: 'POST', cookie: admin, body: { ...base, hero: 'javascript:x' } })).status, 400);
  assert.equal((await request(env, '/api/portal/admin/settings', { method: 'POST', cookie: admin, body: { ...base, accent: 'red' } })).status, 400);
  await request(env, '/api/portal/admin/settings', { method: 'POST', cookie: admin, body: { ...base, hero: '/media/posts/h.webp' } });
  assert.match((await text(await request(env, '/'))).body, /hero-custom[\s\S]*--hero-image:url\('\/media\/posts\/h.webp'\)/);
  await env.DB.prepare("UPDATE portal_settings SET value=? WHERE key='site'").bind(JSON.stringify({ ...base, hero: '/portal/public/reference/hero-v3.png' })).run();
  assert.doesNotMatch((await text(await request(env, '/'))).body, /reference/);
});

test('thư viện ảnh liệt kê ảnh đã tải lên', async () => {
  const { env, admin } = await setup();
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])], { type: 'image/png' }), 'a.png');
  const up = await request(env, '/api/portal/admin/upload', { method: 'POST', cookie: admin, body: form });
  assert.equal(up.status, 200);
  const { url } = await up.json();
  assert.ok((await text(await request(env, '/admin/thu-vien/', { cookie: admin }))).body.includes(url));
});

test('asset-version.js khớp nội dung CSS/JS hiện tại', () => {
  execFileSync(process.execPath, ['portal/tools/build-assets.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' });
});
