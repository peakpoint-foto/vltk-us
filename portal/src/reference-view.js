import { esc, safeUrl, postRows } from './view.js';
import { characterGallery } from './character-view.js';

const base = '/portal/public/reference/';

export function heroSources(settings) {
  const configured = safeUrl(settings.hero);
  const builtIn = !configured || [base + 'hero.webp', base + 'hero-v3.png'].includes(configured);
  return {
    builtIn,
    desktop: builtIn ? base + 'hero-v3.webp' : configured,
    mobile: builtIn ? base + 'hero-mobile-v3.webp' : configured,
  };
}

export function referenceHome(settings, posts = []) {
  const hero = heroSources(settings);
  const cover = safeUrl(posts.find(p => p.image)?.image || '') || base + 'news-thumbnail.webp';
  return `<div class="reference-home${hero.builtIn ? ' reference-campaign' : ''}">
    <section class="reference-hero" aria-label="Huyền Thiết Khai Phong" style="--reference-hero:url('${esc(hero.desktop)}');--reference-hero-mobile:url('${esc(hero.mobile)}')">
      <h1 class="reference-name">${esc(settings.title)}</h1>
      <img class="reference-logo" src="${base}hero-logo-v3.webp" srcset="${base}hero-logo-mobile-v3.webp 480w, ${base}hero-logo-900.webp 900w, ${base}hero-logo-v3.webp 1200w" sizes="(max-width:680px) 235px, 600px" alt="Huyền Thiết Khai Phong – Công Thành Chiến" fetchpriority="high" width="1200" height="800">
    </section>
    <div class="reference-landscape">
    ${hero.builtIn ? '<div class="reference-mobile-lettering" role="img" aria-label="Công Thành Chiến"></div>' : ''}
    <div class="reference-actions">
        <a class="play-button" href="/play/"><span>CHƠI NGAY</span><small>Trực tiếp trên trình duyệt</small></a>
        <a class="outline-button" href="/dang-ky/">Đăng ký tài khoản</a>
      </div>
    <div class="reference-content">
      ${characterGallery()}
      <section class="reference-join"><p class="eyebrow">HUYỀN THIẾT KHAI PHONG</p><h2>Hẹn gặp chư vị tại võ lâm</h2><a class="play-button" href="/play/">Chơi trên web ↗</a></section>
    </div>
    <section class="reference-news" aria-labelledby="news-heading">
      <div class="reference-news-image"><img src="${esc(cover)}" alt="" loading="lazy" decoding="async" width="1177" height="665"></div>
      <div class="reference-news-panel">
        <h2 class="reference-news-title" id="news-heading">Tin mới</h2>
        <div class="tabs" role="group" aria-label="Lọc tin">
          <button type="button" data-filter="all" class="active" aria-pressed="true">Tất cả</button>
          <button type="button" data-filter="news" aria-pressed="false">Tin tức</button>
          <button type="button" data-filter="event" aria-pressed="false">Sự kiện</button>
          <a class="reference-all" href="/tin-tuc/">Tất cả bài ↗</a>
        </div>
        <p class="empty" id="news-status" role="status"></p>
        <div id="news-list">${postRows(posts)}</div>
      </div>
    </section>
    </div>
  </div>`;
}
