// Portal v2 — JS trang quản trị (chỉ tải ở /admin/...).
// Tự chứa (không import app.js): import không kèm ?v= sẽ tạo bản module thứ hai và bị cache cũ.
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
let toastTimer;
function toast(message) {
  const node = $('#toast'); if (!node) return;
  node.textContent = message; node.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('on'), 4000);
}
async function api(path, body) {
  const response = await fetch(path, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  let result = {};
  try { result = await response.json(); } catch { /* không phải JSON */ }
  if (!response.ok) throw new Error(result.loi || 'Không thể thực hiện. Vui lòng thử lại.');
  return result;
}
function bindForm(selector, submit) {
  for (const form of $$(selector)) form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const error = form.querySelector('.form-error');
    if (error) error.textContent = '';
    const invalid = [...form.elements].find(el => el.willValidate && !el.checkValidity());
    if (invalid) { invalid.focus(); if (error) error.textContent = invalid.validationMessage; return; }
    if (button) button.disabled = true;
    try { await submit(Object.fromEntries(new FormData(form)), form); }
    catch (e) { if (error) error.textContent = e.message; else toast(e.message); }
    finally { if (button) button.disabled = false; }
  });
}

// datetime-local hiển thị theo giờ máy người dùng; server lưu UTC.
const toLocalInput = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const toIso = value => value ? new Date(value).toISOString() : '';

async function shrinkImage(file, max = 1600, quality = 0.84) {
  if (!file.type.startsWith('image/')) throw new Error('Tệp đã chọn không phải ảnh.');
  if (file.type === 'image/webp' && file.size < 400 * 1024) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob) throw new Error('Trình duyệt không nén được ảnh này.');
  return blob;
}
async function upload(file, max) {
  const blob = await shrinkImage(file, max);
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const body = new FormData(); body.append('file', blob, 'anh.' + ext);
  const response = await fetch('/api/portal/admin/upload', { method: 'POST', body, credentials: 'same-origin' });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.loi || 'Tải ảnh thất bại.');
  return result.url;
}
function uploadInput(input, done) {
  input.addEventListener('change', async () => {
    const file = input.files?.[0]; if (!file) return;
    const status = input.closest('.panel, form')?.querySelector('[data-upload-status]');
    if (status) status.textContent = 'Đang xử lý ảnh…';
    try { const url = await upload(file, Number(input.dataset.uploadMax) || 1600); await done(url); if (status) status.textContent = 'Đã tải lên: ' + url; toast('Đã tải ảnh lên kho.'); }
    catch (e) { if (status) status.textContent = e.message; }
    finally { input.value = ''; }
  });
}

// ---------------------------------------------------------------- soạn bài
const postForm = $('[data-post]');
if (postForm) {
  const el = name => postForm.elements.namedItem(name);
  for (const input of $$('input[type="datetime-local"]', postForm)) if (input.dataset.utc) input.value = toLocalInput(new Date(input.dataset.utc));
  if (!el('published_at').value) el('published_at').value = toLocalInput(new Date());

  const slug = el('slug');
  slug.addEventListener('input', () => { slug.dataset.touched = '1'; });
  el('title').addEventListener('input', () => {
    if (slug.dataset.touched) return;
    slug.value = el('title').value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 160);
  });

  const typeSelect = $('[data-type-select]', postForm);
  const syncType = () => { for (const box of $$('[data-for-type]', postForm)) box.hidden = box.dataset.forType !== typeSelect.value; };
  typeSelect.addEventListener('change', syncType); syncType();

  // Ảnh đại diện: xem trước khi đổi đường dẫn
  const image = el('image'), preview = $('[data-image-preview]');
  const showImage = () => {
    const url = image.value.trim();
    if (/^(\/(?!\/)|https:\/\/)/.test(url)) { const img = document.createElement('img'); img.alt = ''; img.src = url; preview.replaceChildren(img); }
    else preview.textContent = 'Chưa có ảnh';
  };
  image.addEventListener('change', showImage);
  for (const input of $$('[data-upload-for]', postForm)) uploadInput(input, url => { el(input.dataset.uploadFor).value = url; showImage(); });

  // Thanh định dạng
  const content = el('content');
  const wrap = (before, after = before, placeholder = 'chữ') => {
    const { selectionStart: s, selectionEnd: e, value } = content;
    const picked = value.slice(s, e) || placeholder;
    content.setRangeText(before + picked + after, s, e, 'end');
    content.focus(); content.selectionStart = s + before.length; content.selectionEnd = s + before.length + picked.length;
  };
  const block = prefix => {
    const { selectionStart: s, selectionEnd: e, value } = content;
    const start = value.lastIndexOf('\n', s - 1) + 1;
    const lines = value.slice(start, e).split('\n').map((l, i) => (typeof prefix === 'function' ? prefix(i) : prefix) + l);
    const text = (start > 0 && value[start - 2] !== '\n' && value[start - 1] === '\n' ? '\n' : '') + lines.join('\n');
    content.setRangeText(text, start, e, 'end'); content.focus();
  };
  const actions = {
    h2: () => block('## '), bold: () => wrap('**'), italic: () => wrap('*'), ul: () => block('- '), ol: () => block(i => `${i + 1}. `), quote: () => block('> '),
    link: () => { const url = prompt('Đường dẫn (bắt đầu bằng / hoặc https://):', 'https://'); if (url) wrap('[', `](${url})`, 'chữ liên kết'); },
    image: () => { const url = prompt('Đường dẫn ảnh (/media/... hoặc https://):', '/media/'); if (url) { content.setRangeText(`\n\n![Mô tả ảnh](${url})\n\n`, content.selectionStart, content.selectionEnd, 'end'); content.focus(); } },
  };
  for (const button of $$('[data-md]', postForm)) button.addEventListener('click', () => actions[button.dataset.md]());

  // Xem trước nội dung (server render đúng như trang công khai)
  const tabs = $$('[data-editor-tab]', postForm), target = $('[data-preview]', postForm);
  for (const tab of tabs) tab.addEventListener('click', async () => {
    for (const t of tabs) t.setAttribute('aria-selected', String(t === tab));
    for (const pane of $$('[data-editor-pane]', postForm)) pane.hidden = pane.dataset.editorPane !== tab.dataset.editorTab;
    if (tab.dataset.editorTab !== 'preview') return;
    target.textContent = 'Đang dựng bản xem trước…';
    try { const { html } = await api('/api/portal/admin/preview', { content: content.value }); target.innerHTML = html || '<p class="muted">Chưa có nội dung.</p>'; }
    catch (e) { target.textContent = e.message; }
  });

  bindForm('[data-post]', async body => {
    body.published_at = toIso(body.published_at);
    if (postForm.dataset.v2 === '1') {
      body.pinned = !!el('pinned')?.checked;
      body.starts_at = toIso(body.starts_at); body.ends_at = toIso(body.ends_at);
    }
    const { id } = await api('/api/portal/admin/posts', body);
    location.assign(`/admin/bai-viet/${id}/?da-luu=1`);
  });
}

// Ẩn bài (danh sách + trình soạn)
for (const button of $$('[data-hide]')) button.addEventListener('click', async () => {
  if (!confirm('Ẩn bài này khỏi trang công khai?')) return;
  button.disabled = true;
  try { await api('/api/portal/admin/hide', { id: Number(button.dataset.hide) }); location.reload(); }
  catch (e) { toast(e.message); button.disabled = false; }
});

// ---------------------------------------------------------------- thư viện ảnh
for (const input of $$('[data-upload-library]')) uploadInput(input, () => setTimeout(() => location.reload(), 600));
for (const button of $$('[data-copy]')) button.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(button.dataset.copy); toast('Đã sao chép ' + button.dataset.copy); }
  catch { prompt('Sao chép đường dẫn:', button.dataset.copy); }
});

// ---------------------------------------------------------------- cấu hình
const settings = $('[data-settings]');
if (settings) {
  for (const input of $$('[data-upload-for]', settings)) uploadInput(input, url => { settings.elements.namedItem(input.dataset.uploadFor).value = url; });
  bindForm('[data-settings]', async (body, form) => {
    body.popup_enabled = form.elements.popup_enabled.checked;
    await api('/api/portal/admin/settings', body); toast('Đã lưu cấu hình website.');
  });
}

// ---------------------------------------------------------------- tài khoản
for (const button of $$('[data-user-action]')) button.addEventListener('click', async () => {
  const lock = button.dataset.userAction === 'lock';
  if (lock && !confirm(`Khoá tài khoản ${button.dataset.username}? Mọi phiên đăng nhập sẽ bị thu hồi.`)) return;
  button.disabled = true;
  try {
    await api('/api/portal/admin/users', { username: button.dataset.username, action: button.dataset.userAction });
    const cell = button.closest('tr').querySelector('[data-user-state]');
    cell.innerHTML = lock ? '<span class="status status-hidden">Đang khoá</span>' : '<span class="status status-published">Hoạt động</span>';
    button.dataset.userAction = lock ? 'unlock' : 'lock'; button.textContent = lock ? 'Mở khoá' : 'Khoá';
    toast(lock ? 'Đã khoá tài khoản.' : 'Đã mở khoá tài khoản.');
  } catch (e) { toast(e.message); }
  finally { button.disabled = false; }
});
