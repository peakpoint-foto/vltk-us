import { html, raw, safeUrl, date, dateTime, isoStamp, toDate } from '../html.js';
import { TYPES, CATEGORIES, articleLink, tagList } from './site.js';
import { icon } from './art.js';
import { chip } from './posts.js';

const NAV = [['', 'Tổng quan', 'home'], ['bai-viet/', 'Bài viết', 'list'], ['thu-vien/', 'Thư viện ảnh', 'image'], ['giao-dien/', 'Giao diện', 'palette'], ['tai-khoan/', 'Tài khoản', 'users'], ['nhat-ky/', 'Nhật ký', 'scroll']];
export const STATUS = { published: 'Đã đăng', scheduled: 'Hẹn giờ', draft: 'Bản nháp', hidden: 'Đã ẩn' };
export function postStatus(p, now = new Date()) {
  if (p.status === 'published') return (toDate(p.published_at) || now) > now ? 'scheduled' : 'published';
  return p.status;
}
const statusBadge = p => { const s = postStatus(p); return html`<span class="status status-${s}">${STATUS[s]}</span>`; };
const AUDIT = { 'post.saved': 'Lưu bài viết', 'post.hidden': 'Ẩn bài viết', 'settings.saved': 'Lưu cấu hình', 'media.uploaded': 'Tải ảnh lên', 'user.lock': 'Khoá tài khoản', 'user.unlock': 'Mở khoá tài khoản', 'password.changed': 'Đổi mật khẩu' };

export function adminShell(active, title, body, { actions = '', v2 = true } = {}) {
  return html`<div class="admin-layout">
    <nav class="side-nav admin-nav" aria-label="Quản trị">
      <p class="side-title">Quản trị</p>
      ${NAV.map(([slug, label, ic]) => html`<a href="/admin/${slug}"${active === slug ? raw(' aria-current="page"') : ''}>${icon(ic, 18)}<span>${label}</span></a>`)}
      <a href="/" target="_blank" rel="noopener">${icon('external', 18)}<span>Xem website</span></a>
    </nav>
    <div class="admin-main">
      <div class="admin-head"><h1>${title}</h1><div class="btn-row">${actions}</div></div>
      ${v2 ? '' : html`<div class="notice">${icon('scroll', 18)}<p>Cơ sở dữ liệu chưa có cột của <strong>portal/migrations/0021_portal_v2.sql</strong>. Danh mục, thẻ, ghim bài và lịch sự kiện đang tắt cho đến khi chạy migration này.</p></div>`}
      ${body}
    </div>
  </div>`;
}

const pager = (page, pages, href) => pages > 1 ? html`<nav class="pagination" aria-label="Phân trang">${page > 1 ? html`<a class="btn btn-ghost btn-sm" href="${href(page - 1)}">← Trước</a>` : html`<span></span>`}<span>Trang ${page} / ${pages}</span>${page < pages ? html`<a class="btn btn-ghost btn-sm" href="${href(page + 1)}">Sau →</a>` : html`<span></span>`}</nav>` : '';
const newPost = html`<a class="btn btn-primary btn-sm" href="/admin/bai-viet/moi/">${icon('edit', 16)} Viết bài mới</a>`;

export function adminDashboard({ counts, recent, audit, v2 }) {
  const c = k => counts[k] || 0;
  return adminShell('', 'Tổng quan', html`
    <div class="stat-grid">${Object.entries(STATUS).map(([k, label]) => html`<a class="stat" href="/admin/bai-viet/?trang-thai=${k}"><strong>${c(k)}</strong><span>${label}</span></a>`)}</div>
    <div class="admin-columns">
      <section class="panel"><div class="panel-head"><h2>Bài cập nhật gần đây</h2><a class="link-more" href="/admin/bai-viet/">Tất cả ${icon('arrow', 16)}</a></div>
        ${recent.length ? html`<ul class="admin-list">${recent.map(p => html`<li><a href="/admin/bai-viet/${p.id}/">${p.title}</a><span>${chip(p.type)} ${statusBadge(p)}</span></li>`)}</ul>` : html`<p class="muted">Chưa có bài viết. <a href="/admin/bai-viet/moi/">Viết bài đầu tiên</a>.</p>`}
      </section>
      <section class="panel"><div class="panel-head"><h2>Hoạt động quản trị</h2><a class="link-more" href="/admin/nhat-ky/">Nhật ký ${icon('arrow', 16)}</a></div>
        ${audit.length ? html`<ul class="admin-list">${audit.map(a => html`<li><span>${AUDIT[a.action] || a.action} · <strong>${a.ten || '#' + a.user_id}</strong></span><time datetime="${isoStamp(a.created_at)}">${dateTime(a.created_at)}</time></li>`)}</ul>` : html`<p class="muted">Chưa có hoạt động.</p>`}
      </section>
    </div>
    <section class="panel"><h2>Thao tác nhanh</h2><div class="btn-row">${newPost}<a class="btn btn-ghost btn-sm" href="/admin/thu-vien/">${icon('upload', 16)} Tải ảnh lên</a><a class="btn btn-ghost btn-sm" href="/admin/giao-dien/">${icon('palette', 16)} Cấu hình trang chủ</a></div></section>`, { actions: newPost, v2 });
}

export function adminPosts({ posts, page, pages, total, q, type, status, v2 }) {
  const href = p => { const s = new URLSearchParams(); if (q) s.set('q', q); if (type) s.set('loai', type); if (status) s.set('trang-thai', status); if (p > 1) s.set('page', p); const x = s.toString(); return '/admin/bai-viet/' + (x ? '?' + x : ''); };
  return adminShell('bai-viet/', 'Bài viết', html`
    <form class="filter-bar" action="/admin/bai-viet/">
      <div class="field"><label for="a-q">Tìm theo tiêu đề</label><input id="a-q" name="q" value="${q}" type="search" maxlength="100"></div>
      <div class="field"><label for="a-type">Loại</label><select id="a-type" name="loai"><option value="">Tất cả</option>${Object.entries(TYPES).map(([k, v]) => html`<option value="${k}"${type === k ? raw(' selected') : ''}>${v}</option>`)}</select></div>
      <div class="field"><label for="a-status">Trạng thái</label><select id="a-status" name="trang-thai"><option value="">Tất cả</option>${Object.entries(STATUS).map(([k, v]) => html`<option value="${k}"${status === k ? raw(' selected') : ''}>${v}</option>`)}</select></div>
      <button class="btn btn-ghost">${icon('search', 16)} Lọc</button>
    </form>
    <p class="muted">${total} bài viết</p>
    ${posts.length ? html`<div class="table-wrap"><table class="table admin-table"><thead><tr><th scope="col">Tiêu đề</th><th scope="col">Loại</th><th scope="col">Trạng thái</th><th scope="col">Lịch đăng</th><th scope="col"><span class="sr-only">Thao tác</span></th></tr></thead><tbody>
      ${posts.map(p => html`<tr><td><a class="strong-link" href="/admin/bai-viet/${p.id}/">${p.pinned ? html`<span class="pin">${icon('pin', 14)}</span>` : ''}${p.title}</a><small class="muted">/${p.slug}</small></td><td>${chip(p.type)}</td><td>${statusBadge(p)}</td><td><time datetime="${isoStamp(p.published_at)}">${dateTime(p.published_at)}</time></td>
        <td class="row-actions"><a class="btn btn-ghost btn-sm" href="/admin/bai-viet/${p.id}/">Sửa</a><a class="btn btn-ghost btn-sm" href="/admin/preview/${p.id}/" target="_blank" rel="noopener">Xem</a>${p.status !== 'hidden' ? html`<button type="button" class="btn btn-ghost btn-sm" data-hide="${p.id}">Ẩn</button>` : ''}</td></tr>`)}
    </tbody></table></div>` : html`<div class="empty-state">${icon('list', 36)}<h2>Không có bài phù hợp</h2><p>Đổi bộ lọc hoặc viết bài mới.</p></div>`}
    ${pager(page, pages, href)}`, { actions: newPost, v2 });
}

const field = (id, label, input, hint = '') => html`<div class="field"><label for="${id}">${label}</label>${input}${hint ? html`<small>${hint}</small>` : ''}</div>`;
export function adminEditor({ post, v2, saved }) {
  const p = { id: '', title: '', slug: '', type: 'news', status: 'draft', excerpt: '', content: '', image: '', seo_title: '', seo_description: '', og_image: '', published_at: '', category: '', tags: '', pinned: 0, starts_at: '', ends_at: '', ...(post || {}) };
  const opt = (map, value) => Object.entries(map).map(([k, v]) => html`<option value="${k}"${value === k ? raw(' selected') : ''}>${v}</option>`);
  const actions = p.id ? html`<a class="btn btn-ghost btn-sm" href="/admin/preview/${p.id}/" target="_blank" rel="noopener">${icon('eye', 16)} Xem trước</a>${postStatus(p) === 'published' ? html`<a class="btn btn-ghost btn-sm" href="${articleLink(p)}" target="_blank" rel="noopener">${icon('external', 16)} Trang công khai</a>` : ''}` : '';
  return adminShell('bai-viet/', p.id ? 'Sửa bài viết' : 'Bài viết mới', html`
    ${saved ? html`<div class="notice notice-ok" role="status">${icon('shield', 18)}<p>Đã lưu bài viết.</p></div>` : ''}
    <form class="editor form" data-post data-v2="${v2 ? '1' : '0'}">
      <input type="hidden" name="id" value="${p.id}">
      <div class="editor-main panel">
        ${field('e-title', 'Tiêu đề', html`<input id="e-title" name="title" required maxlength="180" value="${p.title}">`)}
        ${field('e-slug', 'Đường dẫn (slug)', html`<input id="e-slug" name="slug" required maxlength="160" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${p.slug}" data-touched="${p.id ? '1' : ''}">`, 'Chữ thường không dấu, số và dấu gạch ngang. Tự tạo từ tiêu đề khi viết bài mới.')}
        ${field('e-excerpt', 'Tóm tắt', html`<textarea id="e-excerpt" name="excerpt" maxlength="500" rows="2">${p.excerpt}</textarea>`, 'Hiển thị ở danh sách bài và làm mô tả chia sẻ.')}
        <div class="field"><div class="editor-tabs" role="tablist" aria-label="Chế độ soạn thảo"><button type="button" role="tab" aria-selected="true" data-editor-tab="write">Soạn thảo</button><button type="button" role="tab" aria-selected="false" data-editor-tab="preview">Xem trước</button></div>
          <div data-editor-pane="write">
            <div class="md-toolbar" role="toolbar" aria-label="Định dạng">${[['h2', 'Tiêu đề'], ['bold', 'Đậm'], ['italic', 'Nghiêng'], ['ul', 'Danh sách'], ['ol', 'Danh sách số'], ['quote', 'Ghi chú'], ['link', 'Liên kết'], ['image', 'Ảnh']].map(([k, l]) => html`<button type="button" class="btn btn-ghost btn-sm" data-md="${k}">${l}</button>`)}</div>
            <label class="sr-only" for="e-content">Nội dung</label>
            <textarea id="e-content" name="content" required maxlength="100000" rows="18" class="mono">${p.content}</textarea>
            <small>Tách đoạn bằng một dòng trống. ## tiêu đề · **đậm** · *nghiêng* · - danh sách · 1. danh sách số · &gt; ghi chú · [chữ](đường-dẫn) · ![mô tả](ảnh) · --- đường kẻ</small>
          </div>
          <div data-editor-pane="preview" hidden><div class="prose editor-preview" data-preview aria-live="polite"></div></div>
        </div>
      </div>
      <aside class="editor-side">
        <div class="panel">
          <h2>Xuất bản</h2>
          <div class="two-col">${field('e-type', 'Loại', html`<select id="e-type" name="type" data-type-select>${opt(TYPES, p.type)}</select>`)}${field('e-status', 'Trạng thái', html`<select id="e-status" name="status">${opt({ draft: 'Bản nháp', published: 'Đăng', hidden: 'Ẩn' }, p.status)}</select>`)}</div>
          ${field('e-published', 'Lịch đăng', html`<input id="e-published" type="datetime-local" name="published_at" required data-utc="${isoStamp(p.published_at)}">`, 'Đặt giờ tương lai để hẹn giờ đăng.')}
          ${v2 ? html`<label class="check"><input type="checkbox" name="pinned"${p.pinned ? raw(' checked') : ''}> Ghim lên đầu danh sách</label>` : ''}
          <p class="form-error" role="alert"></p>
          <button class="btn btn-primary btn-block" type="submit">Lưu bài viết</button>
          ${p.id && p.status !== 'hidden' ? html`<button type="button" class="btn btn-ghost btn-block" data-hide="${p.id}">Ẩn bài này</button>` : ''}
        </div>
        ${v2 ? html`<div class="panel">
          <h2>Phân loại</h2>
          <div data-for-type="guide">${field('e-category', 'Danh mục cẩm nang', html`<select id="e-category" name="category"><option value="">— Chưa chọn —</option>${opt(CATEGORIES, p.category)}</select>`)}</div>
          <div data-for-type="event">${field('e-start', 'Bắt đầu sự kiện', html`<input id="e-start" type="datetime-local" name="starts_at" data-utc="${isoStamp(p.starts_at)}">`)}${field('e-end', 'Kết thúc sự kiện', html`<input id="e-end" type="datetime-local" name="ends_at" data-utc="${isoStamp(p.ends_at)}">`, 'Để trống nếu không có hạn.')}</div>
          ${field('e-tags', 'Thẻ', html`<input id="e-tags" name="tags" maxlength="200" value="${tagList(p.tags).join(', ')}">`, 'Cách nhau bằng dấu phẩy, tối đa 6 thẻ.')}
        </div>` : ''}
        <div class="panel">
          <h2>Ảnh đại diện</h2>
          <div class="image-preview" data-image-preview>${safeUrl(p.image) ? html`<img src="${safeUrl(p.image)}" alt="">` : html`<span>${icon('image', 28)}</span>`}</div>
          ${field('e-image', 'Đường dẫn ảnh', html`<input id="e-image" name="image" maxlength="2048" value="${p.image}" placeholder="/media/... hoặc https://...">`)}
          <label class="btn btn-ghost btn-block upload-btn">${icon('upload', 16)} Tải ảnh lên<input type="file" accept="image/webp,image/png,image/jpeg" data-upload-for="image" class="sr-only"></label>
          <small class="muted" data-upload-status></small>
        </div>
        <details class="panel details">
          <summary>SEO &amp; chia sẻ</summary>
          ${field('e-seo-title', 'Tiêu đề SEO', html`<input id="e-seo-title" name="seo_title" maxlength="70" value="${p.seo_title}" placeholder="Để trống sẽ dùng tiêu đề bài">`, 'Tối đa 70 ký tự.')}
          ${field('e-seo-desc', 'Mô tả SEO', html`<textarea id="e-seo-desc" name="seo_description" maxlength="200" rows="3" placeholder="Để trống sẽ dùng tóm tắt">${p.seo_description}</textarea>`, 'Tối đa 200 ký tự.')}
          ${field('e-og', 'Ảnh chia sẻ (1200×630)', html`<input id="e-og" name="og_image" maxlength="2048" value="${p.og_image}" placeholder="Để trống sẽ dùng ảnh đại diện">`)}
        </details>
      </aside>
    </form>`, { actions, v2 });
}

export function adminMedia({ objects, next, configured }) {
  return adminShell('thu-vien/', 'Thư viện ảnh', html`
    ${configured ? html`<div class="panel upload-panel"><label class="btn btn-primary">${icon('upload', 16)} Tải ảnh lên<input type="file" accept="image/webp,image/png,image/jpeg" data-upload-library class="sr-only"></label><p class="muted" data-upload-status>Ảnh được thu nhỏ tối đa 1600 px và chuyển sang WebP trước khi lưu. Dán đường dẫn vào bài bằng cú pháp ![mô tả](đường-dẫn).</p></div>
    ${objects.length ? html`<div class="media-grid">${objects.map(o => html`<figure class="media-item"><img src="/media/${o.key}" alt="" loading="lazy"><figcaption><code>/media/${o.key}</code><span class="muted">${Math.ceil(o.size / 1024)} KB · ${o.uploaded ? date(new Date(o.uploaded).toISOString()) : ''}</span><button type="button" class="btn btn-ghost btn-sm" data-copy="/media/${o.key}">${icon('copy', 14)} Sao chép</button></figcaption></figure>`)}</div>` : html`<div class="empty-state">${icon('image', 36)}<h2>Chưa có ảnh</h2><p>Ảnh tải lên từ bài viết hoặc trang này sẽ hiện ở đây.</p></div>`}
    ${next ? html`<p class="center"><a class="btn btn-ghost" href="/admin/thu-vien/?sau=${encodeURIComponent(next)}">Xem thêm ảnh cũ hơn</a></p>` : ''}`
    : html`<div class="notice">${icon('image', 18)}<p>Kho ảnh (R2 binding MEDIA) chưa được cấu hình cho môi trường này.</p></div>`}`);
}

export function adminSettings({ settings }) {
  const input = (k, label, hint = '', attrs = '') => field('s-' + k, label, html`<input id="s-${k}" name="${k}" value="${settings[k]}" maxlength="2048"${raw(attrs)}>`, hint);
  return adminShell('giao-dien/', 'Giao diện & cấu hình', html`
    <form class="form settings-form" data-settings>
      <section class="panel"><h2>Nhận diện</h2>
        ${input('title', 'Tên website', '', ' required')}${input('tagline', 'Dòng giới thiệu', 'Dòng chữ nhỏ phía trên tên ở trang chủ.')}${input('subtitle', 'Mô tả ngắn', 'Câu khẩu hiệu dưới tên; cũng là mô tả mặc định cho SEO.')}
        ${input('logo', 'Logo (URL)', 'Để trống để dùng ấn triện mặc định.')}
        <div class="field"><label for="s-accent">Màu nhấn</label><input id="s-accent" name="accent" type="color" value="${settings.accent}"><small>Mặc định #c9a45c (vàng kim).</small></div>
      </section>
      <section class="panel"><h2>Trang chủ</h2>
        ${input('hero', 'Ảnh nền hero (URL)', 'Để trống để dùng tranh sơn thủy mặc định. Ảnh ngang ≥ 1920 px, tối giản phía giữa để chữ dễ đọc.')}
        <label class="btn btn-ghost upload-btn">${icon('upload', 16)} Tải ảnh hero lên<input type="file" accept="image/webp,image/png,image/jpeg" data-upload-for="hero" data-upload-max="2400" class="sr-only"></label><small class="muted" data-upload-status></small>
        ${input('announcement', 'Thông báo', 'Dải thông báo ngay dưới hero. Để trống để ẩn.')}
      </section>
      <section class="panel"><h2>Liên kết &amp; chân trang</h2>
        ${input('community', 'URL cộng đồng', 'Hiện ở menu và chân trang.')}${input('support', 'URL hỗ trợ')}${input('footer', 'Nội dung chân trang')}
      </section>
      <section class="panel"><h2>Popup trang chủ</h2>
        ${input('popup', 'Nội dung popup', 'Hiện một lần mỗi phiên trình duyệt.')}
        <label class="check"><input type="checkbox" name="popup_enabled"${settings.popup_enabled ? raw(' checked') : ''}> Bật popup</label>
      </section>
      <div class="sticky-actions"><p class="form-error" role="alert"></p><button class="btn btn-primary" type="submit">Lưu cấu hình</button></div>
    </form>`);
}

export function adminUsers({ users, q }) {
  return adminShell('tai-khoan/', 'Tài khoản', html`
    <form class="filter-bar" action="/admin/tai-khoan/"><div class="field"><label for="u-q">Tìm tài khoản</label><input id="u-q" name="q" value="${q}" type="search" maxlength="20"></div><button class="btn btn-ghost">${icon('search', 16)} Tìm</button></form>
    <p class="muted">${q ? `${users.length} kết quả` : 'Hiển thị tối đa 50 tài khoản mới nhất.'}</p>
    ${users.length ? html`<div class="table-wrap"><table class="table admin-table"><thead><tr><th scope="col">Tài khoản</th><th scope="col">Vai trò</th><th scope="col">Ngày tạo</th><th scope="col">Trạng thái</th><th scope="col"><span class="sr-only">Thao tác</span></th></tr></thead><tbody>
      ${users.map(u => html`<tr><td><strong>${u.ten}</strong></td><td>${u.admin ? 'Quản trị' : 'Người chơi'}</td><td>${date(u.tao_luc)}</td><td data-user-state>${u.locked ? html`<span class="status status-hidden">Đang khoá</span>` : html`<span class="status status-published">Hoạt động</span>`}</td>
        <td class="row-actions">${u.admin ? html`<span class="muted">—</span>` : html`<button type="button" class="btn btn-ghost btn-sm" data-user-action="${u.locked ? 'unlock' : 'lock'}" data-username="${u.ten}">${u.locked ? 'Mở khoá' : 'Khoá'}</button>`}</td></tr>`)}
    </tbody></table></div>` : html`<div class="empty-state">${icon('users', 36)}<h2>Không tìm thấy tài khoản</h2></div>`}`);
}

export function adminAudit({ rows, page, pages }) {
  return adminShell('nhat-ky/', 'Nhật ký quản trị', html`
    ${rows.length ? html`<div class="table-wrap"><table class="table admin-table"><thead><tr><th scope="col">Thời gian</th><th scope="col">Người thực hiện</th><th scope="col">Hành động</th><th scope="col">Đối tượng</th></tr></thead><tbody>
      ${rows.map(a => html`<tr><td><time datetime="${isoStamp(a.created_at)}">${dateTime(a.created_at)}</time></td><td>${a.ten || '#' + a.user_id}</td><td>${AUDIT[a.action] || a.action}</td><td>${a.action.startsWith('post.') ? html`<a href="/admin/bai-viet/${a.target}/">Bài #${a.target}</a>` : html`<code>${a.target}</code>`}</td></tr>`)}
    </tbody></table></div>` : html`<div class="empty-state">${icon('scroll', 36)}<h2>Chưa có hoạt động</h2></div>`}
    ${pager(page, pages, p => '/admin/nhat-ky/' + (p > 1 ? '?page=' + p : ''))}`);
}
