const toast = message => {
  const node = document.querySelector('#toast');
  node.textContent = message; node.classList.add('on');
  setTimeout(() => node.classList.remove('on'), 4000);
};
const cmsRoot=document.querySelector('[data-cms-script]');
if(cmsRoot)import(cmsRoot.dataset.cmsScript).catch(()=>{document.querySelector('[data-cms-loading]').textContent='Không tải được công cụ biên tập. Vui lòng tải lại trang.';});
async function api(path, body) {
  let response,result;
  try {response = await fetch(path, {method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}
  catch {throw new Error('Không kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.');}
  try {result=await response.json();}
  catch {throw new Error('Máy chủ chưa phản hồi đầy đủ. Vui lòng thử lại sau.');}
  if (!response.ok) throw new Error(result.loi || 'Không thể thực hiện. Vui lòng thử lại.');
  return result;
}
function bindForm(selector, submit) {
  const form = document.querySelector(selector);
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"],button:not([type])');
    const error = form.querySelector('.form-error');
    error.textContent=''; button.disabled=true;form.setAttribute('aria-busy','true');
    try { await submit(Object.fromEntries(new FormData(form)),form); }
    catch(e) {error.textContent=e.message;}
    finally {button.disabled=false;form.removeAttribute('aria-busy');}
  });
}
const toggle = document.querySelector('.menu-toggle');
const siteNav = document.getElementById('site-nav');
const contents=document.querySelector('.wiki-contents');
if(contents){
  const compact=matchMedia('(max-width:1000px)'),update=()=>{contents.open=!compact.matches;};
  update();compact.addEventListener('change',update);
}
function setMenu(open) {
  if (!toggle || !siteNav) return;
  siteNav.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
}
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
if (siteNav) {
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && siteNav.classList.contains('open')) { setMenu(false); toggle.focus(); }
  });
  document.addEventListener('click', event => {
    if (!siteNav.classList.contains('open') || event.target.closest('.header')) return;
    setMenu(false);
  });
  siteNav.addEventListener('click',event=>{if(event.target.closest('a'))setMenu(false);});
  document.querySelector('.header').addEventListener('focusout',event=>{
    if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))setMenu(false);
  });
  matchMedia('(max-width:1000px)').addEventListener('change',()=>setMenu(false));
}
bindForm('[data-auth]', async (body,form) => {
  if (form.dataset.auth==='dang-ky' && body.mk!==body.repeat) {
    form.elements.repeat.focus();
    throw new Error('Hai mật khẩu chưa trùng khớp.');
  }
  await api('/api/'+form.dataset.auth,{ten:body.ten,mk:body.mk});
  location.assign('/tai-khoan/');
});
document.querySelector('[data-logout]')?.addEventListener('click',async event => {
  const button = event.currentTarget;
  button.disabled=true;
  try {await api('/api/dang-xuat',{});location.assign('/');} catch(e){toast(e.message);button.disabled=false;}
});
bindForm('[data-password]', async(body,form) => {
  if(body.password!==body.repeat) {
    form.elements.repeat.focus();
    throw new Error('Hai mật khẩu mới chưa trùng khớp.');
  }
  await api('/api/portal/password',body); form.reset(); toast('Đã đổi mật khẩu. Các phiên cũ đã hết hiệu lực.');
});
const postForm = document.querySelector('[data-post]');
async function shrinkImage(file, max = 1600, quality = 0.84) {
  if (!file.type.startsWith('image/')) throw new Error('Tệp đã chọn không phải ảnh.');
  if (file.type === 'image/webp' && file.size < 400 * 1024) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob) throw new Error('Trình duyệt không nén được ảnh này.');
  return blob;
}
for (const input of document.querySelectorAll('[data-upload-for]')) {
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    const target = postForm?.elements.namedItem(input.dataset.uploadFor);
    const status = input.parentElement.querySelector('[data-upload-status]');
    if (!file || !target) return;
    if (status) status.textContent = 'Đang xử lý ảnh…';
    try {
      const blob = await shrinkImage(file);
      const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
      const body = new FormData();
      body.append('file', blob, 'anh.' + ext);
      const response = await fetch('/api/portal/admin/upload', { method: 'POST', body, credentials: 'same-origin' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.loi || 'Tải ảnh thất bại.');
      target.value = result.url;
      if (status) status.textContent = 'Đã tải lên: ' + result.url;
      toast('Đã tải ảnh lên kho.');
    } catch (error) {
      if (status) status.textContent = error.message;
    } finally {
      input.value = '';
    }
  });
}
function resetDate() {
  if (!postForm) return;
  const now = new Date();
  postForm.elements.published_at.value = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
resetDate();
postForm?.addEventListener('reset',()=>setTimeout(resetDate));
postForm?.elements.title.addEventListener('input', () => {
  if(postForm.elements.id.value) return;
  postForm.elements.slug.value = postForm.elements.title.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
});
bindForm('[data-post]',async body => {
  body.published_at = new Date(body.published_at).toISOString();
  await api('/api/portal/admin/posts',body); location.reload();
});
for(const button of document.querySelectorAll('[data-edit]')) button.addEventListener('click',async()=>{
  try {
    const {data} = await api('/api/portal/admin/posts?id='+button.dataset.edit);
    for(const [key,value] of Object.entries(data)) if(postForm.elements.namedItem(key)) postForm.elements.namedItem(key).value=value??'';
    const d = new Date(data.published_at.replace(' ','T')+'Z');
    postForm.elements.published_at.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
    postForm.scrollIntoView({behavior:'smooth'});postForm.elements.title.focus();
  }catch(e){toast(e.message);}
});
for(const button of document.querySelectorAll('[data-hide]')) button.addEventListener('click',async()=>{
  button.disabled=true;
  try{await api('/api/portal/admin/hide',{id:Number(button.dataset.hide)});location.reload();}catch(e){toast(e.message);button.disabled=false;}
});
bindForm('[data-settings]',async(body,form)=>{
  body.popup_enabled=form.elements.popup_enabled.checked;
  await api('/api/portal/admin/settings',body);toast('Đã lưu cấu hình website.');
});
const featureSlides = [...document.querySelectorAll('.reference-slide')];
const featureDots = [...document.querySelectorAll('[data-feature-index]')];
let featureIndex = 0;
function showFeature(index) {
  featureIndex = (index + featureSlides.length) % featureSlides.length;
  featureSlides.forEach((slide,i) => {slide.hidden = i !== featureIndex;});
  featureDots.forEach((dot,i) => dot.setAttribute('aria-pressed',String(i === featureIndex)));
}
for (const button of document.querySelectorAll('[data-feature-step]')) button.addEventListener('click',()=>showFeature(featureIndex + Number(button.dataset.featureStep)));
for (const button of featureDots) button.addEventListener('click',()=>showFeature(Number(button.dataset.featureIndex)));

const characterGallery = document.querySelector('[data-character-gallery]');
if (characterGallery) {
  const status = characterGallery.querySelector('[data-character-status]');
  let latestSelection = 0;

  characterGallery.addEventListener('click', async event => {
    const button = event.target.closest('[data-school-choice], [data-branch-choice]');
    if (!button) return;

    const selection = ++latestSelection;
    status.textContent = '';
    if (button.getAttribute('aria-pressed') === 'true') return;

    const isSchool = button.hasAttribute('data-school-choice');
    const target = document.getElementById(button.getAttribute('aria-controls'));
    const group = button.parentElement;
    const previousButton = group.querySelector('[aria-pressed="true"]');
    const previous = document.getElementById(previousButton.getAttribute('aria-controls'));
    const visibleArt = target.querySelector('[data-branch-panel]:not([hidden])') || target;
    const portraits = [...visibleArt.querySelectorAll('img[data-src]')];

    try {
      if (portraits.length) {
        status.textContent = 'Đang tải nhân vật…';
        await Promise.all(portraits.map(async portrait => {
          if (!portrait.getAttribute('src')) portrait.src = portrait.dataset.src;
          try {
            await portrait.decode();
            delete portrait.dataset.src;
          } catch (error) {
            portrait.removeAttribute('src');
            throw error;
          }
        }));
      }
    } catch {
      if (selection === latestSelection) status.textContent = 'Không tải được nhân vật. Vui lòng chọn lại.';
      return;
    }

    if (selection !== latestSelection) return;
    status.textContent = '';
    previousButton.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    previous.hidden = true;
    target.hidden = false;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      target.animate([
        { opacity: 0.25, transform: `translateY(${isSchool ? 14 : 8}px)`, filter: 'blur(3px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
      ], { duration: isSchool ? 460 : 300, easing: 'cubic-bezier(.2,.65,.3,1)' });
    }
  });
}

const popup=document.querySelector('#event-popup');
let popupOpener = null;
if (popup) {
  popup.addEventListener('click', event => { if (event.target === popup) popup.close(); });
  popup.addEventListener('close', () => popupOpener?.focus?.());
}
for (const row of document.querySelectorAll('.user-list > div')) {
  if (row.querySelector('span').textContent === 'Quản trị') continue;
  const actions = document.createElement('span');
  for (const [action,label] of [['lock','Khóa'],['unlock','Mở khóa']]) {
    const button = document.createElement('button');button.textContent=label;
    button.addEventListener('click',async()=>{
      button.disabled=true;
      try {await api('/api/portal/admin/users',{username:row.querySelector('strong').textContent,action});toast('Đã '+label.toLowerCase()+' tài khoản.');}
      catch(e){toast(e.message);}finally{button.disabled=false;}
    });
    actions.append(button);
  }
  row.append(actions);
}
if(popup && !sessionStorage.getItem('htkp-popup')){popupOpener=document.activeElement;popup.showModal();sessionStorage.setItem('htkp-popup','1');}
document.querySelector('[data-close-popup]')?.addEventListener('click',()=>popup.close());
const newsFilters = document.querySelectorAll('[data-filter]');
let newsRequest = 0;
for(const button of newsFilters) button.addEventListener('click',async()=>{
  const request = ++newsRequest;
  const status = document.querySelector('#news-status');
  const container = document.querySelector('#news-list');
  status.textContent = 'Đang tải bài viết…';
  container.setAttribute('aria-busy', 'true');
  try {
    const params=new URLSearchParams();
    if(button.dataset.filter!=='all')params.set('type',button.dataset.filter);
    if(container.hasAttribute('data-news-only'))params.set('feed','news');
    const {data}=await api('/api/portal/posts'+(params.size?'?'+params:''));
    if (request !== newsRequest) return;
    newsFilters.forEach(filter => {
      filter.classList.toggle('active', filter === button);
      filter.setAttribute('aria-pressed', String(filter === button));
    });
    container.replaceChildren();
    status.textContent = data.length ? '' : 'Chưa có bài viết trong mục này.';
    const routes={news:'/tin-tuc/',event:'/su-kien/',guide:'/huong-dan/'};
    const labels={news:'Tin tức',event:'Sự kiện',guide:'Cẩm nang'};
    for(const post of data){
      const row=document.createElement('a');row.className='news-row';row.href=routes[post.type]+encodeURIComponent(post.slug)+'/';
      const tag=document.createElement('span');tag.className='tag';tag.textContent=labels[post.type];
      const title=document.createElement('strong');title.textContent=post.title;
      const time=document.createElement('time');time.textContent=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(post.published_at.replace(' ','T')+'Z'));
      const arrow=document.createElement('span');arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
      row.append(tag,title,time,arrow);container.append(row);
    }
  } catch {
    if (request === newsRequest) status.textContent = 'Không tải được bài viết. Chọn lại mục để thử lại.';
  } finally {
    if (request === newsRequest) container.removeAttribute('aria-busy');
  }
});
