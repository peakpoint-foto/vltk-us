import {esc,postRows} from './view.js';
import {heroSources} from './reference-view.js';
import {characterGallery} from './character-view.js';

function upcoming(schedule,wikiEnabled) {
  const items=schedule?.source==='configured'?schedule.items.filter(item=>item.enabled&&item.nextStart).sort((a,b)=>Date.parse(a.nextStart)-Date.parse(b.nextStart)).slice(0,3):[];
  if(!items.length)return `<p>Lịch tham gia và điều kiện từng hoạt động có trong cẩm nang.</p><a href="${wikiEnabled?'/wiki/hoat-dong/':'/huong-dan/'}">Xem hướng dẫn hoạt động →</a>`;
  const format=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  return `<p class="portal-caption">Giờ bắt đầu theo lịch máy chủ · UTC+7</p><ul class="portal-schedule">${items.map(item=>`<li><time datetime="${esc(item.nextStart)}">${esc(format.format(new Date(item.nextStart)))}</time><span>${esc(item.name)}</span></li>`).join('')}</ul><a href="${wikiEnabled?'/wiki/hoat-dong/':'/huong-dan/'}">Xem lịch và hướng dẫn →</a>`;
}

export function portalHome(settings,posts=[],{wikiEnabled=false,schedule=null}={}) {
  const hero=heroSources(settings);
  posts=posts.filter(post=>post.type==='news'||post.type==='event');
  return `<div class="reference-home portal-v2">
    <section class="portal-hero" aria-label="Huyền Thiết Khai Phong">
      <picture class="portal-hero-art"><source media="(max-width:680px)" srcset="${esc(hero.mobile)}"><img src="${esc(hero.desktop)}" alt="" width="1920" height="1080" fetchpriority="high"></picture>
      <div class="portal-hero-copy"><p class="portal-kicker">VÕ LÂM TRÊN TRÌNH DUYỆT</p>
        <h1><img src="/portal/public/reference/hero-logo-900.webp" srcset="/portal/public/reference/hero-logo-mobile-v3.webp 480w, /portal/public/reference/hero-logo-900.webp 900w" sizes="(max-width:680px) 270px, 360px" alt="Huyền Thiết Khai Phong" width="900" height="600" fetchpriority="high"></h1>
        <p class="portal-hero-tagline">Một thanh kiếm. Vạn dặm giang hồ.</p>
        <div class="portal-hero-actions"><a class="portal-cta" href="/play/">Chơi ngay <span>Trực tiếp trên web</span></a><a class="portal-secondary" href="/huong-dan/">Bắt đầu chơi →</a></div>
      </div>
    </section>
    <div class="portal-hub">
      ${settings.announcement?`<aside class="portal-notice" aria-label="Thông báo"><span>TIN GIANG HỒ</span><p>${esc(settings.announcement)}</p></aside>`:''}
      ${wikiEnabled?`<section class="portal-lookup" aria-labelledby="portal-lookup-title"><div><p class="portal-kicker">CẨM NANG VÕ LÂM</p><h2 id="portal-lookup-title">Chư vị đang tìm điều gì?</h2></div><form action="/wiki/tim-kiem/" method="get" data-home-search><label for="home-query">Tra cứu trong bản web</label><div><input id="home-query" name="q" type="search" maxlength="120" placeholder="Tên thuốc, vật phẩm… có thể nhập không dấu"><button>Tìm kiếm</button></div></form><nav aria-label="Tra cứu nhanh"><a href="/wiki/thuoc/">Thuốc hồi phục</a><a href="/wiki/hoat-dong/">Lịch hoạt động</a><a href="/wiki/">Mở wiki →</a></nav></section>`:''}
      <div class="portal-paths">
        <section aria-labelledby="portal-beginner-title"><p class="portal-kicker">BƯỚC CHÂN ĐẦU TIÊN</p><h2 id="portal-beginner-title">Mới nhập giang hồ</h2><ol class="portal-steps"><li><a href="/dang-ky/">Tạo tài khoản <span>Một tài khoản dùng cho portal và game.</span></a></li><li><a href="/huong-dan/">Làm quen cách chơi <span>Xem hướng dẫn trước khi khởi hành.</span></a></li><li><a href="/play/">Bước vào võ lâm <span>Chọn nhân vật và bắt đầu hành trình.</span></a></li></ol></section>
        <section aria-labelledby="portal-schedule-title"><p class="portal-kicker">HẸN GIỜ HỘI NGỘ</p><h2 id="portal-schedule-title">Hoạt động sắp tới</h2>${upcoming(schedule,wikiEnabled)}</section>
      </div>
      <section class="portal-schools" aria-label="Khám phá môn phái">${characterGallery()}<p class="portal-school-note">Mỗi môn phái, một con đường. <a href="/huong-dan/">Tìm hiểu trong cẩm nang →</a></p><noscript><p>Chọn môn phái trong game hoặc mở cẩm nang để tìm hiểu thêm.</p></noscript></section>
      <section class="portal-news" aria-labelledby="news-heading"><div class="portal-section-heading"><div><p class="portal-kicker">CHUYỂN ĐỘNG GIANG HỒ</p><h2 id="news-heading">Tin mới và sự kiện</h2></div><a href="/tin-tuc/">Xem tin tức →</a></div><div class="tabs" role="group" aria-label="Lọc tin"><button type="button" data-filter="all" class="active" aria-pressed="true">Tất cả</button><button type="button" data-filter="news" aria-pressed="false">Tin tức</button><button type="button" data-filter="event" aria-pressed="false">Sự kiện</button></div><p id="news-status" role="status"></p><div id="news-list" data-news-only>${postRows(posts)}</div></section>
    </div>
    <section class="portal-invitation"><p class="portal-kicker">HUYỀN THIẾT KHAI PHONG</p><h2>Giang hồ chờ bước chân chư vị</h2><a class="portal-cta" href="/play/">Vào game</a><a href="/tai-khoan/">Quản lý tài khoản →</a></section>
  </div>`;
}
