import { html, raw } from '../html.js';
import { icon, mark } from './art.js';
import { breadcrumb } from './posts.js';

export function authPage(register, next = '') {
  return html`<section class="auth"><div class="auth-card">
    ${mark(56)}
    <p class="eyebrow">Huyền Thiết Khai Phong</p>
    <h1>${register ? 'Gia nhập giang hồ' : 'Bằng hữu trở lại'}</h1>
    <p class="muted">Một tài khoản cho cổng thông tin và thế giới võ lâm.</p>
    <form class="form" data-auth="${register ? 'dang-ky' : 'dang-nhap'}" novalidate>
      ${next ? html`<input type="hidden" name="tiep" value="${next}">` : ''}
      <div class="field"><label for="f-ten">Tên tài khoản</label><input id="f-ten" name="ten" required minlength="3" maxlength="20" autocomplete="username" pattern="[A-Za-z0-9_]+" autocapitalize="off" spellcheck="false" aria-describedby="f-ten-hint"><small id="f-ten-hint">3–20 ký tự: chữ không dấu, số hoặc dấu gạch dưới.</small></div>
      <div class="field"><label for="f-mk">Mật khẩu</label><div class="password"><input id="f-mk" name="mk" type="password" required minlength="${register ? 8 : 1}" maxlength="64" autocomplete="${register ? 'new-password' : 'current-password'}"${register ? raw(' aria-describedby="f-mk-hint"') : ''}><button type="button" class="reveal" data-reveal aria-label="Hiện mật khẩu" aria-pressed="false">${icon('eye', 18)}</button></div>${register ? html`<small id="f-mk-hint">Tối thiểu 8 ký tự.</small>` : ''}</div>
      ${register ? html`<div class="field"><label for="f-repeat">Nhập lại mật khẩu</label><input id="f-repeat" name="repeat" type="password" required autocomplete="new-password" maxlength="64"></div>` : ''}
      <p class="form-error" role="alert"></p>
      <button class="btn btn-primary btn-block" type="submit">${register ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
    </form>
    <p class="auth-switch">${register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <a href="${register ? '/dang-nhap/' : '/dang-ky/'}${next ? '?tiep=' + encodeURIComponent(next) : ''}">${register ? 'Đăng nhập' : 'Đăng ký ngay'}</a></p>
    ${register ? html`<p class="auth-legal">Khi tạo tài khoản, bạn đồng ý với <a href="/dieu-khoan/">Điều khoản</a> và <a href="/chinh-sach/">Chính sách</a>.</p>` : ''}
  </div></section>`;
}

export const ACCOUNT_NAV = [
  ['', 'Tổng quan', 'home'], ['hanh-trinh-tuan/', 'Hành trình tuần', 'compass'], ['luc-chien/', 'Lực chiến', 'chart'],
  ['huy-hieu/', 'Huy hiệu ủng hộ', 'badge'], ['bao-mat/', 'Bảo mật', 'key'],
];
export function accountShell(active, user, title, body) {
  return html`<section class="page-hero compact"><div class="wrap">${breadcrumb(active ? [['/tai-khoan/', 'Tài khoản'], ['', title]] : [['', 'Tài khoản']])}<h1>${title}</h1></div></section>
  <div class="wrap account-layout">
    <nav class="side-nav" aria-label="Tài khoản">
      <div class="side-user">${icon('user', 22)}<div><strong>${user.ten}</strong><small>${user.admin ? 'Quản trị viên' : 'Người chơi'}</small></div></div>
      ${ACCOUNT_NAV.map(([slug, label, ic]) => html`<a href="/tai-khoan/${slug}"${active === slug ? raw(' aria-current="page"') : ''}>${icon(ic, 18)}<span>${label}</span></a>`)}
      ${user.admin ? html`<a href="/admin/">${icon('edit', 18)}<span>Trang quản trị</span></a>` : ''}
      <button type="button" class="side-logout" data-logout>${icon('logout', 18)}<span>Đăng xuất</span></button>
    </nav>
    <div class="account-main">${body}</div>
  </div>`;
}

export function accountOverview(user) {
  const tiles = ACCOUNT_NAV.slice(1).map(([slug, label, ic]) => [slug, label, ic, {
    'hanh-trinh-tuan/': 'Thu thập 12 dấu mỗi tuần từ diệt quái, giao vật tư và Vượt Ải.',
    'luc-chien/': 'Điểm sức mạnh từ trang bị đang mặc và bảng xếp hạng.',
    'huy-hieu/': 'Huy hiệu ủng hộ lưu trên tài khoản, không cộng chỉ số.',
    'bao-mat/': 'Đổi mật khẩu và đăng xuất khỏi mọi phiên cũ.',
  }[slug]]);
  return accountShell('', user, 'Tài khoản', html`
    <div class="panel panel-hero"><div><p class="eyebrow">Chào mừng trở lại</p><h2>${user.ten}</h2><p>Tài khoản dùng chung với game trên trình duyệt.</p></div><a class="btn btn-primary btn-lg" href="/play/">${icon('play', 18)}<span>Chơi ngay</span></a></div>
    <div class="tile-grid">${tiles.map(([slug, label, ic, text]) => html`<a class="tile" href="/tai-khoan/${slug}">${icon(ic, 26)}<h3>${label}</h3><p>${text}</p><span class="link-more">Mở ${icon('arrow', 16)}</span></a>`)}</div>`);
}

export function accountSecurity(user) {
  return accountShell('bao-mat/', user, 'Bảo mật', html`
    <form class="panel form" data-password>
      <h2>Đổi mật khẩu</h2><p class="muted">Sau khi đổi, mọi phiên đăng nhập cũ trên thiết bị khác sẽ hết hiệu lực.</p>
      <div class="field"><label for="p-cur">Mật khẩu hiện tại</label><input id="p-cur" name="current" type="password" required autocomplete="current-password" maxlength="64"></div>
      <div class="field"><label for="p-new">Mật khẩu mới</label><input id="p-new" name="password" type="password" required minlength="8" maxlength="64" autocomplete="new-password"><small>Tối thiểu 8 ký tự.</small></div>
      <div class="field"><label for="p-rep">Nhập lại mật khẩu mới</label><input id="p-rep" name="repeat" type="password" required autocomplete="new-password" maxlength="64"></div>
      <p class="form-error" role="alert"></p>
      <button class="btn btn-primary" type="submit">Lưu mật khẩu</button>
    </form>
    <div class="panel"><h2>Đăng xuất</h2><p class="muted">Kết thúc phiên trên thiết bị này.</p><button type="button" class="btn btn-ghost" data-logout>${icon('logout', 16)} Đăng xuất</button></div>`);
}

// Ba trang dưới đây giữ nguyên id phần tử mà /src/weekly-page.js, /src/power-page.js, /src/supporter-page.js đọc.
export function accountWeekly(user) {
  return accountShell('hanh-trinh-tuan/', user, 'Hành trình tuần', html`
    <div class="panel">
      <p class="eyebrow">Chơi theo nhịp của bạn</p>
      <h2 id="weekly-progress" class="big-number">Đang tải…</h2>
      <p id="weekly-detail" class="muted"></p>
      <div class="field inline-field"><label for="weekly-character">Nhân vật nhận dấu</label><select id="weekly-character"></select></div>
      <div class="action-grid">
        <button class="btn btn-ghost" data-action="claim-kills" disabled>Nhận dấu diệt quái</button>
        <button class="btn btn-ghost" data-action="deliver" disabled>Giao 5 thịt tươi</button>
        <button class="btn btn-ghost" data-action="claim-pve" disabled>Nhận dấu Vượt Ải</button>
      </div>
      <p id="weekly-status" class="status-line" role="status" aria-live="polite">Đang tải tiến độ…</p>
    </div>
    <div class="panel prose-sm"><h2>Cách nhận dấu</h2>
      <p>Thu thập 12 dấu để ghi thành tích tuần. Ba nhân vật dùng chung tiến độ; mỗi nguồn tối đa 8 dấu. Không cần nạp xu hoặc có mặt đúng giờ sự kiện.</p>
      <ul>
        <li><strong>Diệt quái:</strong> mỗi 100 quái chung hoặc quái cảnh được máy chủ xác nhận được 2 dấu. Bãi quái chung: Dược Vương Cốc (quái cấp 5) và Lâm Du Quan (quái cấp 75). Quái thường đánh riêng không được tính.</li>
        <li><strong>Giao vật tư:</strong> giao 5 thịt tươi tại Ba Lăng Huyện được 2 dấu. Thịt dùng chung sổ nhiệm vụ Sơ nhập; giao xong sẽ bị trừ.</li>
        <li><strong>Vượt Ải:</strong> hoàn thành và rời Vượt Ải bằng nhân vật đã chọn được 2 dấu mỗi lượt. Chỉ tính lượt trong tuần hiện tại; nhận lại không cộng thêm. Viêm Đế chưa được tính.</li>
      </ul>
      <p class="muted">Dấu chỉ ghi thành tích, không phát xu hoặc cộng chỉ số. Mục tiêu làm mới thứ Hai theo giờ Việt Nam.</p>
    </div>`);
}
export function accountPower(user) {
  return accountShell('luc-chien/', user, 'Lực chiến', html`
    <div class="panel">
      <p class="eyebrow" id="power-realm">Trang bị &amp; sức mạnh</p>
      <div class="power-head"><div class="field inline-field"><label for="power-character">Nhân vật</label><select id="power-character"></select></div><button id="power-refresh" class="btn btn-ghost" type="button">Cập nhật</button></div>
      <h2 id="power-total" class="big-number">Đang tải…</h2><p id="power-rank" class="muted"></p>
      <p id="power-status" class="status-line" role="status" aria-live="polite"></p>
    </div>
    <div class="panel"><h2>Điểm từng trang bị</h2><div id="power-items" class="power-items"></div>
      <details class="details"><summary>Cách tính và giới hạn</summary>
        <p>Điểm từ cấp món và các thuộc tính chiến đấu đã được chuẩn hóa. Tổng nhân vật chỉ cộng đồ đang mặc đúng vị trí, còn độ bền; không cộng đồ trong túi.</p>
        <p>Mỗi bậc món có 100 điểm nền. Thuộc tính được so với mốc của chính loại đó: cùng đạt mốc có cùng 100 điểm, dù đơn vị là sinh lực, sát thương hay kháng. Điểm tăng chậm dần khi vượt mốc. Tối đa 6 dòng khác loại; may mắn, độ bền vô hạn và thuộc tính chưa giải mã không cộng điểm.</p>
        <p>Dòng ẩn được tính theo tiềm năng của món. Điểm không phản ánh đầy đủ môn phái, cách kích ngũ hành hoặc kỹ năng người chơi, không thay đổi sát thương và không dự đoán chắc chắn thắng thua. Không có phần thưởng khi lên hạng.</p>
      </details>
    </div>
    <div class="panel"><h2>Bảng xếp hạng lực chiến</h2><p class="muted">50 nhân vật dẫn đầu phiên bản hiện tại. Điểm ngang nhau giữ thứ tự ổn định.</p>
      <div class="table-wrap"><table class="table power-table"><thead><tr><th scope="col">Hạng</th><th scope="col">Nhân vật</th><th scope="col">Cấp</th><th scope="col">Lực chiến</th></tr></thead><tbody id="power-leaderboard"></tbody></table></div>
    </div>`);
}
export function accountBadge(user) {
  return accountShell('huy-hieu/', user, 'Huy hiệu ủng hộ', html`
    <div class="panel badge-panel">
      <span class="badge-art">${icon('badge', 54)}</span>
      <div>
        <p class="eyebrow">Đồng hành cùng giang hồ</p>
        <h2>Huy hiệu ủng hộ</h2>
        <p>Huy hiệu lưu trên tài khoản, không giao dịch và không cộng chỉ số chiến đấu.</p>
        <p id="badge-status" class="status-line" role="status" aria-live="polite">Đang tải thông tin…</p>
        <form id="badge-form" class="form">
          <div class="field"><label for="badge-character">Nhân vật thanh toán</label><select id="badge-character" required></select></div>
          <p id="badge-price" class="muted"></p>
          <button id="badge-buy" class="btn btn-primary" disabled>Mua huy hiệu</button>
        </form>
      </div>
    </div>`);
}
