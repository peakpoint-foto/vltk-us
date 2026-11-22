const schools = [
  ['duong-mon', 'Đường Môn', 'moc', [
    ['phi-dao-nam', 'Phi Đao / Phi Tiêu · Nam'],
    ['tu-tien-nu', 'Tụ Tiễn · Nữ', true],
  ]],
  ['thien-vuong', 'Thiên Vương', 'kim', [
    ['chuy-nam', 'Chùy'], ['dao-nam', 'Đao'], ['kich-nam', 'Kích'],
  ]],
  ['thieu-lam', 'Thiếu Lâm', 'kim', [
    ['quyen-nam', 'Quyền'], ['dao-nam', 'Đao'], ['bong-nam', 'Bổng'],
  ]],
  ['ngu-doc', 'Ngũ Độc', 'moc', [
    ['dao-nam', 'Đao · Nam'], ['chuong-nu', 'Chưởng · Nữ', true],
  ]],
  ['cai-bang', 'Cái Bang', 'hoa', [
    ['bong-nam', 'Bổng · Nam'], ['chuong-rong-nu', 'Chưởng Rồng · Nữ', true],
  ]],
  ['thien-nhan', 'Thiên Nhẫn', 'hoa', [
    ['kich-nam', 'Kích · Nam'], ['chuong-nu-facing', 'Chưởng · Nữ'],
  ]],
  ['con-lon', 'Côn Lôn', 'tho', [
    ['kiem-nam', 'Kiếm · Nam'], ['kiem-nu-facing', 'Kiếm · Nữ'],
  ]],
  ['vo-dang', 'Võ Đang', 'tho', [
    ['kiem-nam-facing', 'Kiếm · Nam'], ['kiem-nu', 'Kiếm · Nữ', true],
  ]],
  ['nga-mi', 'Nga Mi', 'thuy', [
    ['chuong-nu', 'Chưởng · Nữ'], ['kiem-nu', 'Kiếm · Nữ'],
  ]],
  ['thuy-yen', 'Thúy Yên', 'thuy', [
    ['chuong-nu', 'Chưởng · Nữ'], ['song-dao-nu', 'Song Đao · Nữ', true],
  ]],
];

const elements = { kim: 'Kim', moc: 'Mộc', thuy: 'Thủy', hoa: 'Hỏa', tho: 'Thổ' };
const portraits = '/portal/public/characters/skill-effects/';

function portrait(school, schoolName, branch, initial) {
  const [id, name, mirror] = branch;
  return `<figure class="character-portrait">
    <div class="character-float">
      <img ${mirror ? 'class="character-mirror" ' : ''}${initial ? 'src' : 'data-src'}="${portraits}${school}-${id}-norm.webp"
        alt="${schoolName} – ${name}" decoding="async"${initial ? ' loading="lazy"' : ''}>
    </div>
  </figure>`;
}

function schoolPanel([id, name, element, branches], index) {
  const solo = branches.length === 3;
  return `<section id="school-${id}" class="character-school" data-school-panel aria-label="${name}"${index ? ' hidden' : ''}>
    <div class="character-title">
      <h3>${name}</h3>
    </div>
    ${solo ? `<div class="character-choices character-branches" role="group" aria-label="Chọn nhánh ${name}">
      ${branches.map(([key, label], i) => `<button type="button" data-branch-choice aria-controls="branch-${id}-${key}" aria-pressed="${i === 0}">${label}</button>`).join('')}
    </div>` : ''}
    <div class="character-arena${solo ? ' character-solo' : ''}" data-element="${element}">
      ${branches.map((branch, i) => solo
        ? `<div id="branch-${id}-${branch[0]}" data-branch-panel${i ? ' hidden' : ''}>${portrait(id, name, branch, false)}</div>`
        : portrait(id, name, branch, index === 0)).join('')}
      <img class="character-element-icon" src="/portal/public/reference/element-${element}-v3.webp" alt="Hệ ${elements[element]}" width="56" height="56" loading="lazy">
    </div>
  </section>`;
}

export function characterGallery() {
  return `<section class="reference-characters" aria-label="Giới thiệu nhân vật" data-character-gallery>
    <h2 class="character-gallery-heading">Giới thiệu nhân vật</h2>
    <div class="character-choices character-schools" role="group" aria-label="Chọn môn phái">
      ${schools.map(([id, name], i) => `<button type="button" data-school-choice aria-controls="school-${id}" aria-pressed="${i === 0}">${name}</button>`).join('')}
    </div>
    <p class="character-status" role="status" data-character-status></p>
    ${schools.map(schoolPanel).join('')}
  </section>`;
}
