// Portal v2 — JS dùng chung (tăng cường dần: trang vẫn đọc được khi tắt JS).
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
  try { result = await response.json(); } catch { /* phản hồi không phải JSON */ }
  if (!response.ok) throw new Error(result.loi || 'Không thể thực hiện. Vui lòng thử lại.');
  return result;
}
function bindForm(selector, submit) {
  for (const form of $$(selector)) form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]') || form.querySelector('button:not([type])');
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

// Menu di động
const toggle = $('.menu-toggle'), siteNav = $('#site-nav');
function setMenu(open) {
  if (!toggle || !siteNav) return;
  siteNav.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
}
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && siteNav?.classList.contains('open')) { setMenu(false); toggle.focus(); } });
document.addEventListener('click', event => { if (siteNav?.classList.contains('open') && !event.target.closest('.site-header')) setMenu(false); });

// Hiện/ẩn mật khẩu
for (const button of $$('[data-reveal]')) button.addEventListener('click', () => {
  const input = button.parentElement.querySelector('input');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(show));
  button.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
});

// Đăng nhập / đăng ký
bindForm('[data-auth]', async (body, form) => {
  if (form.dataset.auth === 'dang-ky' && body.mk !== body.repeat) { form.elements.repeat.focus(); throw new Error('Hai mật khẩu chưa trùng khớp.'); }
  await api('/api/' + form.dataset.auth, { ten: body.ten, mk: body.mk });
  const next = /^\/(tai-khoan|admin)\/[a-z0-9/-]*$/.test(body.tiep || '') ? body.tiep : '/tai-khoan/';
  location.assign(next);
});
for (const button of $$('[data-logout]')) button.addEventListener('click', async () => {
  button.disabled = true;
  try { await api('/api/dang-xuat', {}); location.assign('/'); } catch (e) { toast(e.message); button.disabled = false; }
});
bindForm('[data-password]', async (body, form) => {
  if (body.password !== body.repeat) { form.elements.repeat.focus(); throw new Error('Hai mật khẩu mới chưa trùng khớp.'); }
  await api('/api/portal/password', { current: body.current, password: body.password });
  form.reset(); toast('Đã đổi mật khẩu. Các phiên cũ đã hết hiệu lực.');
});

// Popup trang chủ: hiện một lần mỗi phiên trình duyệt
const popup = $('#event-popup');
if (popup) {
  let opener = null;
  popup.addEventListener('click', event => { if (event.target === popup) popup.close(); });
  popup.addEventListener('close', () => opener?.focus?.());
  for (const b of $$('[data-close-popup]', popup)) b.addEventListener('click', () => popup.close());
  let seen = false;
  try { seen = !!sessionStorage.getItem('htkp-popup'); } catch { /* bộ nhớ bị chặn */ }
  if (!seen) { opener = document.activeElement; popup.showModal(); try { sessionStorage.setItem('htkp-popup', '1'); } catch { /* bỏ qua */ } }
}

// Lọc tin ở trang chủ
const newsList = $('#news-list');
if (newsList) {
  const routes = { news: '/tin-tuc/', event: '/su-kien/', guide: '/huong-dan/' };
  const labels = { news: 'Tin tức', event: 'Sự kiện', guide: 'Cẩm nang' };
  const fmt = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
  const arrow = $('.post-row .icon')?.outerHTML || '';
  const filters = $$('[data-filter]');
  const status = $('#news-status');
  let request = 0;
  for (const button of filters) button.addEventListener('click', async () => {
    const mine = ++request;
    status.textContent = 'Đang tải bài viết…';
    newsList.setAttribute('aria-busy', 'true');
    try {
      const { data } = await api('/api/portal/posts' + (button.dataset.filter === 'all' ? '' : '?type=' + button.dataset.filter));
      if (mine !== request) return;
      for (const f of filters) f.setAttribute('aria-pressed', String(f === button));
      newsList.replaceChildren(...data.map(post => {
        const row = document.createElement('a'); row.className = 'post-row'; row.href = routes[post.type] + encodeURIComponent(post.slug) + '/';
        const tag = document.createElement('span'); tag.className = 'chip chip-' + post.type; tag.textContent = labels[post.type];
        const title = document.createElement('span'); title.className = 'post-row-title'; title.textContent = post.title;
        const time = document.createElement('time'); const d = new Date(post.published_at.replace(' ', 'T') + 'Z'); time.dateTime = d.toISOString(); time.textContent = fmt.format(d);
        row.append(tag, title, time); row.insertAdjacentHTML('beforeend', arrow); return row;
      }));
      status.textContent = data.length ? '' : 'Chưa có bài viết trong mục này.';
    } catch {
      if (mine === request) status.textContent = 'Không tải được bài viết. Chọn lại mục để thử lại.';
    } finally { if (mine === request) newsList.removeAttribute('aria-busy'); }
  });
}
