import { html, raw, safeUrl, date, dateTime, isoStamp } from '../html.js';
import { TYPES, ROUTES, CATEGORIES, EVENT_STATES, articleLink, tagList, eventState } from './site.js';
import { icon } from './art.js';

const TYPE_ICON = { news: 'scroll', event: 'calendar', guide: 'compass' };
export const chip = (type, label = TYPES[type]) => html`<span class="chip chip-${type}">${label}</span>`;
export function stateChip(post) {
  const state = eventState(post);
  return state ? html`<span class="chip chip-state chip-${state}">${EVENT_STATES[state]}</span>` : '';
}
export function eventRange(post) {
  if (post.type !== 'event' || (!post.starts_at && !post.ends_at)) return '';
  const from = post.starts_at ? dateTime(post.starts_at) : '', to = post.ends_at ? dateTime(post.ends_at) : '';
  return html`<span class="event-range">${icon('clock', 15)}<span>${from}${from && to ? ' – ' : ''}${!from && to ? 'Đến ' : ''}${to}</span></span>`;
}
export const breadcrumb = items => html`<nav class="breadcrumb" aria-label="Đường dẫn"><a href="/">Trang chủ</a>${items.map(([href, label]) => html`<span aria-hidden="true">/</span>${href ? html`<a href="${href}">${label}</a>` : html`<span aria-current="page">${label}</span>`}`)}</nav>`;

export function postRow(p) {
  return html`<a class="post-row" href="${articleLink(p)}">${chip(p.type)}<span class="post-row-title">${p.pinned ? html`<span class="pin" title="Bài ghim">${icon('pin', 14)}</span>` : ''}${p.title}</span><time datetime="${isoStamp(p.published_at)}">${date(p.published_at)}</time>${icon('arrow', 16)}</a>`;
}
export function media(p, { eager = false } = {}) {
  const src = safeUrl(p.image);
  return src
    ? html`<img src="${src}" alt="" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async">`
    : html`<span class="media-fallback media-${p.type}" aria-hidden="true">${icon(TYPE_ICON[p.type], 40)}</span>`;
}
export function postCard(p, { eager = false } = {}) {
  const category = p.type === 'guide' && CATEGORIES[p.category] ? CATEGORIES[p.category] : '';
  return html`<article class="post-card"><a href="${articleLink(p)}">
    <div class="post-card-media">${media(p, { eager })}</div>
    <div class="post-card-body">
      <div class="post-meta">${chip(p.type)}${stateChip(p)}${category ? html`<span class="chip chip-muted">${category}</span>` : ''}${p.pinned ? html`<span class="pin" title="Bài ghim">${icon('pin', 14)}</span>` : ''}</div>
      <h3>${p.title}</h3>
      ${p.excerpt ? html`<p>${p.excerpt}</p>` : ''}
      <div class="post-card-foot">${p.type === 'event' && (p.starts_at || p.ends_at) ? eventRange(p) : html`<time datetime="${isoStamp(p.published_at)}">${date(p.published_at)}</time>`}</div>
    </div></a></article>`;
}
export const emptyState = (title, text, action = '') => html`<div class="empty-state">${icon('scroll', 40)}<h2>${title}</h2><p>${text}</p>${action}</div>`;

const DESCRIPTIONS = {
  news: 'Thông báo vận hành, cập nhật phiên bản và tin mới nhất từ máy chủ.',
  event: 'Lịch sự kiện trong game: đang diễn ra, sắp tới và đã khép lại.',
  guide: 'Cẩm nang cho tân thủ lẫn cao thủ: môn phái, hoạt động, kinh tế.',
};
export function pageHero({ crumbs, eyebrow, title, lead = '' }) {
  return html`<section class="page-hero"><div class="wrap">${breadcrumb(crumbs)}${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ''}</div></section>`;
}

export function listPage({ type, posts, page, total, perPage, q, tag, filter, v2 }) {
  const route = ROUTES[type] + '/';
  const filterKey = type === 'guide' ? 'muc' : type === 'event' ? 'trang-thai' : '';
  const filters = type === 'guide' ? CATEGORIES : type === 'event' ? EVENT_STATES : null;
  const params = extra => {
    const s = new URLSearchParams();
    const all = { q, tag, [filterKey]: filter, ...extra };
    for (const [k, v] of Object.entries(all)) if (k && v && !(k === 'page' && v === 1)) s.set(k, v);
    const str = s.toString(); return route + (str ? '?' + str : '');
  };
  const pages = Math.max(1, Math.ceil(total / perPage));
  const heading = filter && filters?.[filter] ? `${TYPES[type]} · ${filters[filter]}` : TYPES[type];
  return html`${pageHero({ crumbs: [[filter || tag || q ? route : '', TYPES[type]]], eyebrow: 'Chuyển động giang hồ', title: heading, lead: DESCRIPTIONS[type] })}
  <div class="wrap page-body">
    <div class="toolbar">
      ${filters && v2 ? html`<nav class="filter-chips" aria-label="Lọc ${TYPES[type].toLowerCase()}"><a href="${params({ [filterKey]: '', page: 1 })}"${!filter ? raw(' aria-current="page"') : ''}>Tất cả</a>${Object.entries(filters).map(([key, label]) => html`<a href="${params({ [filterKey]: key, page: 1 })}"${filter === key ? raw(' aria-current="page"') : ''}>${label}</a>`)}</nav>` : html`<span></span>`}
      <form class="search" role="search" action="${route}">
        ${filter ? html`<input type="hidden" name="${filterKey}" value="${filter}">` : ''}${tag ? html`<input type="hidden" name="tag" value="${tag}">` : ''}
        <label class="sr-only" for="search-q">Tìm trong ${TYPES[type].toLowerCase()}</label>
        <input id="search-q" name="q" value="${q}" placeholder="Tìm bài viết…" maxlength="100" type="search">
        <button class="btn btn-ghost btn-icon" aria-label="Tìm kiếm">${icon('search', 18)}</button>
      </form>
    </div>
    ${tag || q ? html`<p class="result-note">${total} kết quả${q ? html` cho “<strong>${q}</strong>”` : ''}${tag ? html` với thẻ <span class="chip chip-muted">#${tag}</span>` : ''} · <a href="${filter ? route + '?' + filterKey + '=' + filter : route}">Xoá bộ lọc</a></p>` : ''}
    ${posts.length ? html`<div class="card-grid">${posts.map((p, i) => postCard(p, { eager: i === 0 && page === 1 }))}</div>`
      : emptyState(q || tag ? 'Không tìm thấy bài phù hợp' : 'Chưa có bài viết', q || tag ? 'Thử từ khoá khác hoặc xoá bộ lọc.' : 'Các bài mới sẽ được cập nhật tại đây.', html`<a class="btn btn-ghost" href="${route}">Xem tất cả ${TYPES[type].toLowerCase()}</a>`)}
    ${pages > 1 ? html`<nav class="pagination" aria-label="Phân trang">${page > 1 ? html`<a class="btn btn-ghost" href="${params({ page: page - 1 })}" rel="prev">← Trang trước</a>` : html`<span></span>`}<span>Trang ${page} / ${pages}</span>${page < pages ? html`<a class="btn btn-ghost" href="${params({ page: page + 1 })}" rel="next">Trang sau →</a>` : html`<span></span>`}</nav>` : ''}
  </div>`;
}

export function articlePage({ post, content, related = [], note = '', backHref = '' }) {
  const route = ROUTES[post.type] + '/';
  const category = post.type === 'guide' && CATEGORIES[post.category] ? CATEGORIES[post.category] : '';
  const tags = tagList(post.tags);
  const image = safeUrl(post.image);
  const toc = content.toc.length >= 3;
  return html`<article class="article">
    <header class="article-head"><div class="wrap narrow">
      ${note ? html`<p class="preview-note">${icon('eye', 16)} ${note} · <a href="${backHref}">Quay lại quản trị</a></p>` : breadcrumb([[route, TYPES[post.type]], ['', post.title]])}
      <div class="post-meta">${chip(post.type)}${stateChip(post)}${category ? html`<a class="chip chip-muted" href="${route}?muc=${post.category}">${category}</a>` : ''}</div>
      <h1>${post.title}</h1>
      ${post.excerpt ? html`<p class="lead">${post.excerpt}</p>` : ''}
      <div class="article-meta"><span>${icon('calendar', 15)}<time datetime="${isoStamp(post.published_at)}">${date(post.published_at)}</time></span>${eventRange(post)}</div>
    </div></header>
    ${image ? html`<figure class="article-cover wrap"><img src="${image}" alt="" fetchpriority="high" decoding="async"></figure>` : ''}
    <div class="wrap article-layout${toc ? ' has-toc' : ''}">
      ${toc ? html`<nav class="toc" aria-label="Mục lục"><h2>Mục lục</h2><ol>${content.toc.map(t => html`<li><a href="#${t.id}">${t.title}</a></li>`)}</ol></nav>` : ''}
      <div class="article-main">
        <div class="prose">${raw(content.html)}</div>
        ${tags.length ? html`<div class="article-tags">${icon('tag', 16)}${tags.map(t => html`<a class="chip chip-muted" href="${route}?tag=${encodeURIComponent(t)}">#${t}</a>`)}</div>` : ''}
        <aside class="cta-box"><div><h2>Sẵn sàng nhập giang hồ?</h2><p>Vào game ngay trên trình duyệt, không cần cài đặt.</p></div><a class="btn btn-primary" href="/play/">${icon('play', 14)} Chơi ngay</a></aside>
      </div>
    </div>
    ${related.length ? html`<section class="section section-alt related" aria-labelledby="related-title"><div class="wrap"><div class="section-head"><h2 id="related-title">Bài cùng chuyên mục</h2><a class="link-more" href="${route}">Xem tất cả ${icon('arrow', 16)}</a></div><div class="card-grid">${related.map(p => postCard(p))}</div></div></section>` : ''}
  </article>`;
}
