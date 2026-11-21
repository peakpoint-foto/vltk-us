// Bộ hiển thị nội dung bài viết (cú pháp gọn, an toàn): tương thích bài cũ (đoạn cách dòng trống, "## " là tiêu đề).
//   ## Tiêu đề lớn        ### Tiêu đề nhỏ        - mục / 1. mục        > ghi chú        ---
//   **đậm**  *nghiêng*  [chữ](/duong-dan hoặc https://...)  ![mô tả](/media/...)  (ảnh đứng riêng một đoạn)
// Mọi chữ đều được escape; link/ảnh chỉ nhận đường dẫn nội bộ hoặc https.
import { esc, safeUrl, slugify } from './html.js';

const INLINE = /\[([^\]\n]{1,300})\]\(([^)\s]{1,2048})\)|\*\*([^*\n]{1,500})\*\*|\*([^*\n]{1,500})\*/g;
export function inline(text) {
  let out = '', last = 0;
  for (const m of text.matchAll(INLINE)) {
    out += esc(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const url = safeUrl(m[2]);
      out += url ? `<a href="${esc(url)}"${url.startsWith('https:') ? ' target="_blank" rel="noopener"' : ''}>${esc(m[1])}</a>` : esc(m[0]);
    } else if (m[3] !== undefined) out += `<strong>${esc(m[3])}</strong>`;
    else out += `<em>${esc(m[4])}</em>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}
const lines = block => block.split('\n').map(l => l.trimEnd());

export function renderContent(text = '') {
  const toc = [], ids = new Set();
  const anchor = title => {
    let id = slugify(title).slice(0, 60) || 'muc', n = 2;
    while (ids.has(id)) id = `${slugify(title).slice(0, 56) || 'muc'}-${n++}`;
    ids.add(id); return id;
  };
  const blocks = String(text).replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(b => b.replace(/^\n+|\s+$/g, '')).filter(Boolean);
  const out = [];
  for (let block of blocks) {
    // Một khối có tiêu đề ở dòng đầu và nội dung ngay sau: tách tiêu đề ra.
    const heading = block.match(/^(#{2,3}) +(.+)$/m);
    if (heading && heading.index === 0) {
      const [first, ...rest] = block.split('\n');
      const level = heading[1].length, title = first.slice(level + 1).trim();
      const id = anchor(title);
      if (level === 2) toc.push({ id, title });
      out.push(`<h${level} id="${id}">${inline(title)}</h${level}>`);
      block = rest.join('\n').trim();
      if (!block) continue;
    }
    const ls = lines(block);
    if (/^-{3,}$/.test(block)) out.push('<hr>');
    else if (ls.every(l => /^[-*] +/.test(l))) out.push(`<ul>${ls.map(l => `<li>${inline(l.replace(/^[-*] +/, ''))}</li>`).join('')}</ul>`);
    else if (ls.every(l => /^\d{1,3}[.)] +/.test(l))) out.push(`<ol>${ls.map(l => `<li>${inline(l.replace(/^\d{1,3}[.)] +/, ''))}</li>`).join('')}</ol>`);
    else if (ls.every(l => /^>/.test(l))) out.push(`<blockquote>${ls.map(l => inline(l.replace(/^> ?/, ''))).join('<br>')}</blockquote>`);
    else {
      const img = block.match(/^!\[([^\]\n]{0,300})\]\(([^)\s]{1,2048})\)$/);
      const src = img && safeUrl(img[2]);
      if (src) out.push(`<figure><img src="${esc(src)}" alt="${esc(img[1])}" loading="lazy" decoding="async">${img[1] ? `<figcaption>${esc(img[1])}</figcaption>` : ''}</figure>`);
      else out.push(`<p>${ls.map(inline).join('<br>')}</p>`);
    }
  }
  return { html: out.join(''), toc };
}
// Đoạn tóm tắt văn bản thuần (bỏ cú pháp) cho mô tả SEO dự phòng.
export function plainText(text = '', max = 180) {
  const flat = String(text).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#>*_`-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return flat.length > max ? flat.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : flat;
}
