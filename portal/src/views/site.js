import { safeUrl, isoStamp, toDate } from '../html.js';

export const BRAND = 'Huyền Thiết Khai Phong';
export const TYPES = { news: 'Tin tức', event: 'Sự kiện', guide: 'Cẩm nang' };
export const ROUTES = { news: '/tin-tuc', event: '/su-kien', guide: '/huong-dan' };
export const CATEGORIES = { 'tan-thu': 'Tân thủ', 'mon-phai': 'Môn phái', 'hoat-dong': 'Hoạt động', 'kinh-te': 'Kinh tế', khac: 'Khác' };
export const EVENT_STATES = { 'dang-dien-ra': 'Đang diễn ra', 'sap-toi': 'Sắp tới', 'da-ket-thuc': 'Đã kết thúc' };
export const ACCENT = '#c9a45c';
export const DEFAULTS = {
  title: BRAND,
  tagline: 'Huyền thiết xuất thế · Giang hồ khai phong',
  subtitle: 'Một thanh kiếm. Vạn dặm giang hồ.',
  hero: '',
  announcement: 'Chào mừng chư vị anh hùng đến với Huyền Thiết Khai Phong.',
  community: '', support: '', logo: '', footer: 'Huyền Thiết Khai Phong · Võ Lâm Truyền Kỳ',
  accent: ACCENT, popup: '', popup_enabled: false,
};
// Cấu hình cũ còn trỏ ảnh tham chiếu đã gỡ bỏ hoặc màu nhấn mặc định cũ: quy về mặc định mới.
export function normalizeSettings(saved = {}) {
  const s = { ...DEFAULTS, ...saved };
  if (/\/portal\/public\/reference\//.test(s.hero || '') || !safeUrl(s.hero)) s.hero = '';
  if (s.logo && (/\/portal\/public\/reference\//.test(s.logo) || !safeUrl(s.logo))) s.logo = '';
  if (!/^#[a-f0-9]{6}$/i.test(s.accent || '') || s.accent.toLowerCase() === '#b88a42') s.accent = ACCENT;
  s.popup_enabled = !!s.popup_enabled;
  return s;
}
export const articleLink = p => `${ROUTES[p.type]}/${encodeURIComponent(p.slug)}/`;
export const tagList = tags => String(tags || '').split(',').map(t => t.trim()).filter(Boolean);

export function eventState(post, now = new Date()) {
  if (post.type !== 'event') return null;
  const start = toDate(post.starts_at), end = toDate(post.ends_at);
  if (!start && !end) return null;
  if (end && end < now) return 'da-ket-thuc';
  if (start && start > now) return 'sap-toi';
  return 'dang-dien-ra';
}

export const OG_DEFAULT = '/portal/public/img/og-cover.jpg';
export function siteLd(settings, origin) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': origin + '/#org', name: settings.title, url: origin + '/', logo: origin + '/portal/public/img/icon-512.png' },
      { '@type': 'WebSite', '@id': origin + '/#site', url: origin + '/', name: settings.title, publisher: { '@id': origin + '/#org' }, inLanguage: 'vi-VN',
        potentialAction: { '@type': 'SearchAction', target: origin + '/tin-tuc/?q={search_term_string}', 'query-input': 'required name=search_term_string' } },
    ],
  };
}
export function postImage(post, origin) {
  const custom = safeUrl(post.og_image || '') || safeUrl(post.image || '');
  return custom ? new URL(custom, origin).href : '';
}
export function articleLd(post, origin) {
  const url = origin + articleLink(post);
  const image = postImage(post, origin) || origin + OG_DEFAULT;
  const article = {
    '@type': post.type === 'event' && post.starts_at ? 'Event' : 'NewsArticle',
    ...(post.type === 'event' && post.starts_at
      ? { name: post.title, startDate: isoStamp(post.starts_at), ...(post.ends_at ? { endDate: isoStamp(post.ends_at) } : {}),
          eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', location: { '@type': 'VirtualLocation', url: origin + '/play/' },
          organizer: { '@type': 'Organization', name: BRAND, url: origin + '/' } }
      : { headline: post.title, datePublished: isoStamp(post.published_at), dateModified: isoStamp(post.updated_at || post.published_at),
          author: { '@type': 'Organization', name: BRAND }, publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: origin + '/portal/public/img/icon-512.png' } } }),
    description: post.seo_description || post.excerpt || '', image: [image], inLanguage: 'vi-VN', mainEntityOfPage: url,
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [article, { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: TYPES[post.type], item: origin + ROUTES[post.type] + '/' },
      { '@type': 'ListItem', position: 3, name: post.title, item: url },
    ] }],
  };
}
