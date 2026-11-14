import {esc,articleLink} from './view.js';
import {formatFactValue} from '../../backend/src/wiki/facts.js';
export const groups={medicine:{slug:'thuoc',name:'Thuốc'},map:{slug:'ban-do',name:'Bản đồ'},monster:{slug:'quai',name:'Quái'},item:{slug:'vat-pham',name:'Vật phẩm'},guide:{slug:'huong-dan',name:'Hướng dẫn'},activity:{slug:'hoat-dong',name:'Hoạt động'},faction:{slug:'mon-phai',name:'Môn phái'},skill:{slug:'ky-nang',name:'Kỹ năng'}};
export const entryUrl=e=>`/wiki/${groups[e.kind].slug}/${encodeURIComponent(e.sourceId)}/${e.slug}/`;
export const searchForm=(q='')=>`<form class="wiki-search" action="/wiki/tim-kiem/" method="get"><label for="wiki-query">Tìm vật phẩm, thuốc, bản đồ</label><div><input id="wiki-query" name="q" type="search" value="${esc(q)}" maxlength="120" placeholder="Có thể nhập không dấu"><button>Tìm kiếm</button></div></form>`;
const cards=entries=>`<ul class="wiki-cards">${entries.map(e=>`<li><a href="${esc(entryUrl(e))}"><span class="tag">${groups[e.kind].name}</span><h2>${esc(e.name)}</h2><p>${esc(e.summary)}</p></a></li>`).join('')}</ul>`;
export function wikiHome(catalog) {
  const counts=Object.entries(groups).map(([kind,g])=>({kind,...g,count:catalog.entries.filter(e=>e.kind===kind).length})).filter(g=>g.count);
  const pools=counts.map(g=>catalog.entries.filter(e=>e.kind===g.kind)),quick=[];
  for(let row=0;quick.length<6;row++){const entries=pools.map(pool=>pool[row]).filter(Boolean);if(!entries.length)break;quick.push(...entries.slice(0,6-quick.length));}
  return `<section class="wiki-page"><p class="eyebrow">CẨM NANG HUYỀN THIẾT KHAI PHONG</p><h1>Tra cứu võ lâm</h1><p>Dữ liệu đã đối chiếu với bản web, giúp chư vị chuẩn bị trước khi vào giang hồ.</p>${searchForm()}<nav class="wiki-groups" aria-label="Nhóm tra cứu">${counts.map(g=>`<a href="/wiki/${g.slug}/">${g.name} <span>${g.count}</span></a>`).join('')}<a href="/wiki/hoat-dong/">Lịch hoạt động</a></nav><div class="wiki-start"><h2>Mới bắt đầu chơi?</h2><p>Từ tạo tài khoản đến những bước đầu trong game.</p><a href="/huong-dan/">Đọc hướng dẫn bắt đầu →</a></div><h2>Tra cứu nhanh</h2>${cards(quick)}</section>`;
}
export function wikiResults(result,{q='',kind='',browse=false}={}) {
  const query=new URLSearchParams({q,...(kind?{nhom:groups[kind].slug}:{})});
  const pageLink=page=>{if(browse&&kind)return '/wiki/'+groups[kind].slug+'/'+(page>1?'?page='+page:'');const p=new URLSearchParams(query);p.set('page',page);return '/wiki/tim-kiem/?'+p;};
  return `<section class="wiki-page"><a href="/wiki/">← Wiki</a><h1>${kind?groups[kind].name:'Kết quả tra cứu'}</h1>${searchForm(q)}<p role="status">${result.total} kết quả${q?' cho “'+esc(q)+'”':''}</p>${result.items.length?cards(result.items):'<p>Chưa tìm thấy mục phù hợp. Hãy thử tên ngắn hơn hoặc xem các nhóm tra cứu.</p>'}<nav class="pagination" aria-label="Trang kết quả">${result.page>1?`<a href="${esc(pageLink(result.page-1))}">← Trang trước</a>`:''}<span>Trang ${result.page}</span>${result.page*20<result.total?`<a href="${esc(pageLink(result.page+1))}">Trang sau →</a>`:''}</nav></section>`;
}
export function renderWikiEntry(entry,related=[],dataVersion='',guides=[]) {
  const verifiedDate=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(entry.verifiedAt));
  const note=entry.kind==='medicine'?'<p class="wiki-note">Lượng hồi phục thực nhận phụ thuộc chỉ số còn thiếu của nhân vật. Các số liệu trên áp dụng cho bản web đã đối chiếu.</p>':entry.kind==='monster'?'<p class="wiki-note">Các con số là sinh lực gốc của quái thường ở cấp 50 theo ngũ hành. Chỉ số thực tế còn có thể thay đổi theo bãi; không áp dụng trực tiếp cho tinh anh hoặc trùm.</p>':entry.kind==='map'?'<p class="wiki-note">Cấp quái thường được ghi theo dữ liệu đã khớp với máy chủ, không phải dải cấp gợi ý trên giao diện. Các mục liên quan chỉ gồm quái đã được đối chiếu.</p>':'';
  return `<article class="wiki-page">
    <nav aria-label="Đường dẫn"><a href="/wiki/">Wiki</a> / <a href="/wiki/${groups[entry.kind].slug}/">${groups[entry.kind].name}</a></nav>
    <h1>${esc(entry.name)}</h1><p class="wiki-lead">${esc(entry.summary)}</p>
    <div class="wiki-article-layout"><details class="wiki-contents" open><summary>Mục lục</summary><nav aria-label="Mục lục bài tra cứu"><a href="#wiki-facts">Thông tin trong bản web</a>${related.length?'<a href="#wiki-related">Liên quan</a>':''}${guides.length?'<a href="#wiki-guides">Đọc thêm trong cẩm nang</a>':''}<a href="#wiki-source">Thông tin đối chiếu</a></nav></details>
    <div class="wiki-article-body"><section id="wiki-facts" aria-labelledby="wiki-facts-title"><h2 id="wiki-facts-title">Thông tin trong bản web</h2>
    <dl class="wiki-facts">${entry.facts.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(formatFactValue(f.value))}${f.unit?' '+esc(f.unit):''}</dd></div>`).join('')}</dl>
    ${note}</section>${related.length?'<section id="wiki-related" aria-labelledby="wiki-related-title"><h2 id="wiki-related-title">Liên quan</h2>'+cards(related)+'</section>':''}
    ${guides.length?'<section id="wiki-guides" aria-labelledby="wiki-guides-title"><h2 id="wiki-guides-title">Đọc thêm trong cẩm nang</h2><ul>'+guides.map(g=>`<li><a href="${esc(articleLink(g))}">${esc(g.title)}</a></li>`).join('')+'</ul></section>':''}
    <section id="wiki-source" aria-labelledby="wiki-source-title"><h2 id="wiki-source-title">Thông tin đối chiếu</h2><p class="wiki-verified">Đối chiếu <time datetime="${esc(entry.verifiedAt)}">${esc(verifiedDate)}</time>${dataVersion?' · Phiên bản '+esc(dataVersion.slice(0,12)):''}</p></section>
    <a href="/play/" class="play-button">Vào game</a></div></div></article>`;
}
export function wikiSchedule(schedule) {
  const notice=schedule.source==='unavailable'?'Chưa đọc được lịch hoạt động. Vui lòng thử lại sau.':schedule.source==='default'?'Lịch mặc định dự kiến; giờ mở thực tế có thể thay đổi.':'Giờ bắt đầu theo lịch máy chủ (UTC+7).';
  return `<section class="wiki-page"><a href="/wiki/">← Wiki</a><h1>Lịch hoạt động</h1><p role="status">${notice}</p><ul class="wiki-cards">${schedule.items.map(item=>`<li><h2>${esc(item.name)}</h2><p>${item.enabled?esc(item.hours||'Chưa có giờ hợp lệ'):'Đang tắt'}</p><p>${item.nextStart?'Lần bắt đầu tiếp theo: '+esc(new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}).format(new Date(item.nextStart))):''}</p></li>`).join('')}</ul><p>Trạng thái tham gia được xác nhận trong game.</p></section>`;
}
