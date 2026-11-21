import { html, safeUrl } from '../html.js';
import { BRAND } from './site.js';
import { icon, mark, element, ELEMENTS } from './art.js';
import { postRow, postCard, chip, stateChip, eventRange, media } from './posts.js';
import { articleLink } from './site.js';

const FEATURES = [
  ['globe', 'Chơi ngay trên trình duyệt', 'Không cần cài đặt. Máy tính hay điện thoại, mở trình duyệt là vào được giang hồ.'],
  ['swords', 'Tống Kim · Vượt Ải · Viêm Đế', 'Chiến trường hai phe và phó bản tổ đội, rèn luyện tay nghề cùng bằng hữu.'],
  ['compass', 'Hành trình tuần', 'Thu thập 12 dấu mỗi tuần theo nhịp của bạn. Không cần nạp xu, không cần canh giờ.'],
  ['shield', 'Một tài khoản, đi khắp nơi', 'Cùng một tài khoản cho cổng thông tin và game. Đổi mật khẩu, xem lực chiến ngay trên web.'],
];

export function homePage({ settings, user, posts, events, guides }) {
  const hero = safeUrl(settings.hero);
  const [lead, ...rest] = posts;
  const title = settings.title === BRAND ? html`Huyền Thiết <span>Khai Phong</span>` : settings.title;
  return html`
  <section class="hero${hero ? ' hero-custom' : ''}"${hero ? html` style="--hero-image:url('${hero}')"` : ''}>
    <div class="hero-inner wrap">
      ${mark(84)}
      <p class="eyebrow">${settings.tagline}</p>
      <h1 class="hero-title">${title}</h1>
      <p class="hero-sub">${settings.subtitle}</p>
      <div class="hero-cta">
        <a class="btn btn-primary btn-lg" href="/play/">${icon('play', 18)}<span>Chơi ngay<small>Trực tiếp trên trình duyệt</small></span></a>
        ${user ? html`<a class="btn btn-ghost btn-lg" href="/tai-khoan/">Tài khoản của ${user.ten}</a>` : html`<a class="btn btn-ghost btn-lg" href="/dang-ky/">Đăng ký tài khoản</a>`}
      </div>
      <ul class="hero-facts"><li>Không cần cài đặt</li><li>Máy tính &amp; điện thoại</li><li>Một tài khoản cho web và game</li></ul>
    </div>
  </section>
  ${settings.announcement ? html`<div class="announce"><div class="wrap"><span class="announce-label">Thông báo</span><p>${settings.announcement}</p></div></div>` : ''}

  <section class="section" aria-labelledby="news-title"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Chuyển động giang hồ</p><h2 id="news-title">Tin tức &amp; sự kiện</h2></div><a class="link-more" href="/tin-tuc/">Tất cả tin ${icon('arrow', 16)}</a></div>
    ${lead ? html`<div class="news-grid">
      <a class="feature-card" href="${articleLink(lead)}">
        <div class="feature-media">${media(lead)}</div>
        <div class="feature-body"><div class="post-meta">${chip(lead.type)}${stateChip(lead)}</div><h3>${lead.title}</h3>${lead.excerpt ? html`<p>${lead.excerpt}</p>` : ''}<span class="link-more">Đọc tiếp ${icon('arrow', 16)}</span></div>
      </a>
      <div class="news-panel">
        <div class="tabs" role="group" aria-label="Lọc tin">
          <button type="button" data-filter="all" aria-pressed="true">Tất cả</button><button type="button" data-filter="news" aria-pressed="false">Tin tức</button><button type="button" data-filter="event" aria-pressed="false">Sự kiện</button><button type="button" data-filter="guide" aria-pressed="false">Cẩm nang</button>
        </div>
        <p class="news-status" id="news-status" role="status"></p>
        <div id="news-list" class="post-rows">${rest.length ? rest.map(postRow) : html`<p class="muted">Các thông báo mới sẽ được cập nhật tại đây.</p>`}</div>
      </div>
    </div>` : html`<p class="muted">Các thông báo mới sẽ được cập nhật tại đây.</p>`}
  </div></section>

  ${events.length ? html`<section class="section section-alt" aria-labelledby="events-title"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Lịch giang hồ</p><h2 id="events-title">Sự kiện đang &amp; sắp diễn ra</h2></div><a class="link-more" href="/su-kien/">Lịch sự kiện ${icon('arrow', 16)}</a></div>
    <div class="event-list">${events.map(e => html`<a class="event-item" href="${articleLink(e)}"><div class="post-meta">${stateChip(e)}</div><h3>${e.title}</h3>${e.excerpt ? html`<p>${e.excerpt}</p>` : ''}${eventRange(e)}</a>`)}</div>
  </div></section>` : ''}

  <section class="section" aria-labelledby="features-title"><div class="wrap">
    <div class="section-head center"><div><p class="eyebrow">Vì sao chọn Huyền Thiết</p><h2 id="features-title">Giang hồ trong tầm tay</h2></div></div>
    <div class="feature-grid">${FEATURES.map(([ic, t, d]) => html`<div class="feature-item"><span class="feature-icon">${icon(ic, 28)}</span><h3>${t}</h3><p>${d}</p></div>`)}</div>
    <div class="elements" aria-label="Ngũ hành">
      <p class="eyebrow">Ngũ hành tương sinh · tương khắc</p>
      <ul>${Object.entries(ELEMENTS).map(([k, label]) => html`<li class="el-${k}">${element(k, 60)}<span>${label}</span></li>`)}</ul>
    </div>
  </div></section>

  ${guides.length ? html`<section class="section section-alt" aria-labelledby="guides-title"><div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Hành trang tân thủ</p><h2 id="guides-title">Cẩm nang mới</h2></div><a class="link-more" href="/huong-dan/">Tất cả cẩm nang ${icon('arrow', 16)}</a></div>
    <div class="card-grid">${guides.map(g => postCard(g))}</div>
  </div></section>` : ''}

  <section class="closing"><div class="wrap">
    <p class="eyebrow">Huyền thiết đã xuất thế</p>
    <h2>Hẹn gặp chư vị tại võ lâm</h2>
    <div class="btn-row center"><a class="btn btn-primary btn-lg" href="/play/">${icon('play', 18)}<span>Vào game ngay</span></a>${user ? '' : html`<a class="btn btn-ghost btn-lg" href="/dang-ky/">Tạo tài khoản</a>`}</div>
  </div></section>`;
}
