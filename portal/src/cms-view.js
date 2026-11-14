import {esc,TYPES,paragraphs,safeUrl} from './view.js';
import {CMS_JS_V} from './asset-version.js';
import {wikiCatalog} from '../../backend/src/wiki/catalog.js';
export function cmsPage(posts,role) {
  const admin=role==='admin';
  return `<section class="page cms-editor" data-cms-script="/portal/public/cms.js?v=${CMS_JS_V}" data-can-publish="${admin}">
    <p class="eyebrow">BIÊN TẬP NỘI DUNG</p><h1>Cẩm nang và tin giang hồ</h1><p>${admin?'Duyệt bản nháp, xuất bản và xem lịch sử bài viết.':'Lưu bản nháp để quản trị viên duyệt. Bài đang công khai giữ nguyên cho đến khi được xuất bản.'}</p>
    <p><a href="/">Xem website</a>${admin?' · <a href="/admin/operations/">Cấu hình và tài khoản</a>':''}</p>
    <div class="editor-grid"><form class="panel" data-cms-form><input name="id" type="hidden"><input name="expectedRevision" type="hidden" value="0">
      <label>Tiêu đề<input name="title" required maxlength="180"></label><label>Đường dẫn<input name="slug" required maxlength="160" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>
      <label>Loại<select name="type">${Object.entries(TYPES).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label>
      <label>Thao tác<select name="status"><option value="draft">Lưu nháp</option>${admin?'<option value="published">Xuất bản / hẹn giờ</option>':''}</select></label>
      <p>Thời gian theo giờ Việt Nam (UTC+7).</p><label>Lịch đăng<input name="published_at" type="datetime-local" required></label><label>Sự kiện bắt đầu (không bắt buộc)<input name="starts_at" type="datetime-local"></label><label>Sự kiện kết thúc<input name="ends_at" type="datetime-local"></label>
      <label>Ảnh đại diện (URL HTTPS hoặc đường dẫn trong website)<input name="image" maxlength="2048"></label><label>Tóm tắt<textarea name="excerpt" rows="3" maxlength="500"></textarea></label>
      <label>Nội dung<textarea name="content" rows="16" required maxlength="100000"></textarea></label><p>Tách đoạn bằng dòng trống; dùng ## để tạo tiêu đề. Nội dung không nhận HTML.</p>
      <details><summary>SEO và chia sẻ</summary><label>Tiêu đề SEO<input name="seo_title" maxlength="70"></label><label>Mô tả SEO<textarea name="seo_description" maxlength="200"></textarea></label><label>Ảnh chia sẻ<input name="og_image" maxlength="2048"></label></details>
      <label>Mục wiki liên quan<select name="entityKeys" multiple size="5">${wikiCatalog.entries.map(e=>`<option value="${esc(e.key)}">${esc(e.name)}</option>`).join('')}</select></label>
      <p class="form-error" data-cms-error role="alert"></p><p data-cms-status role="status"></p><div class="button-row"><button type="submit">Lưu bài</button><button type="reset">Bài mới</button></div>
      <a data-cms-preview hidden target="_blank" rel="noopener">Xem trước bản đang lưu</a>
    </form><div><section class="panel"><h2>Bài viết</h2><ul class="cms-posts">${posts.map(p=>`<li><button type="button" data-cms-edit="${p.id}">${esc(p.title)}</button><span>${esc(p.status)}</span>${admin?` <button type="button" data-cms-hide="${p.id}" data-cms-revision="${p.revision}">Ẩn bài</button>`:''}</li>`).join('')||'<li>Chưa có bài.</li>'}</ul></section><section class="panel"><h2>Lịch sử bài đang chọn</h2><p>Khôi phục tạo bản nháp mới; lịch sử cũ được giữ nguyên.</p><div data-cms-history></div></section></div></div>
    ${admin?'<form class="panel" data-cms-role><h2>Quyền biên tập</h2><label>Tên tài khoản<input name="username" required maxlength="20"></label><label>Quyền<select name="role"><option value="editor">Biên tập viên</option><option value="none">Thu hồi quyền biên tập</option></select></label><button>Cập nhật quyền</button><p role="status"></p></form>':''}
    <noscript><p>Cần bật JavaScript để lưu và duyệt nội dung trong CMS.</p></noscript></section>`;
}
export function revisionPreview(post,revision) {
  return `<article class="page reading"><a href="/admin/">← Biên tập</a><p class="eyebrow">XEM TRƯỚC · PHIÊN BẢN ${esc(revision)}</p><h1>${esc(post.title)}</h1><p class="lead">${esc(post.excerpt)}</p>${post.image?`<img class="article-image" src="${esc(safeUrl(post.image))}" alt="">`:''}<div class="article-content">${paragraphs(post.content)}</div></article>`;
}
export function cmsOperationsPage(settings,users) {
  return `<section class="page admin"><h1>Cấu hình và tài khoản</h1><p><a href="/admin/">← Biên tập nội dung</a></p><form class="panel" data-settings><h2>Giao diện</h2>${[['title','Tên website'],['tagline','Dòng giới thiệu'],['subtitle','Mô tả ngắn'],['hero','Ảnh banner'],['logo','Logo'],['announcement','Thông báo'],['community','Cộng đồng'],['support','Hỗ trợ'],['footer','Chân trang'],['popup','Thông báo popup']].map(([key,label])=>`<label>${label}<input name="${key}" value="${esc(settings[key])}" maxlength="2048"></label>`).join('')}<label>Màu nhấn<input name="accent" type="color" value="${esc(settings.accent)}"></label><label><input type="checkbox" name="popup_enabled" ${settings.popup_enabled?'checked':''}>Bật popup</label><p class="form-error" role="alert"></p><button>Lưu cấu hình</button></form><section class="panel"><h2>Tài khoản gần đây</h2><div class="user-list">${users.map(user=>`<div><strong>${esc(user.ten)}</strong><span>${user.admin?'Quản trị':'Người chơi'}</span></div>`).join('')}</div></section></section>`;
}
