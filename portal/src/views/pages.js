import { html } from '../html.js';
import { icon, mark } from './art.js';
import { pageHero } from './posts.js';

export function legalPage(path) {
  const title = path === '/dieu-khoan/' ? 'Điều khoản sử dụng' : 'Chính sách quyền riêng tư';
  return html`${pageHero({ crumbs: [['', title]], eyebrow: 'Thông tin sử dụng', title })}
  <div class="wrap narrow page-body"><div class="prose">
    <p>Tài khoản được dùng để đăng nhập cổng thông tin và chơi game. Người chơi cần giữ kín mật khẩu và tôn trọng cộng đồng.</p>
    <p>Hệ thống lưu tên tài khoản, mật khẩu đã băm và dữ liệu nhân vật. Cookie phiên dùng để duy trì đăng nhập.</p>
    <p>Chính sách chi tiết sẽ được đơn vị vận hành công bố trước khi mở dịch vụ chính thức.</p>
  </div></div>`;
}
export function statusPage({ code, title, text, actions }) {
  return html`<section class="status-page"><div class="status-card">${mark(64)}<p class="eyebrow">Mã ${code}</p><h1>${title}</h1><p>${text}</p><div class="btn-row center">${actions}</div></div></section>`;
}
export const notFoundPage = (text = 'Đường dẫn bạn mở không tồn tại hoặc đã được chuyển đi.') => statusPage({
  code: 404, title: 'Lạc bước giang hồ', text,
  actions: html`<a class="btn btn-primary" href="/">${icon('home', 16)} Về trang chủ</a><a class="btn btn-ghost" href="/tin-tuc/">Xem tin tức</a>`,
});
export const forbiddenPage = () => statusPage({
  code: 403, title: 'Chưa có quyền truy cập', text: 'Trang này chỉ dành cho quản trị viên.',
  actions: html`<a class="btn btn-primary" href="/">Về trang chủ</a>`,
});
