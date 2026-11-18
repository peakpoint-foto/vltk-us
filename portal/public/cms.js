const root=document.querySelector('[data-cms-script]'),form=root.querySelector('[data-cms-form]');
const error=root.querySelector('[data-cms-error]'),status=root.querySelector('[data-cms-status]'),history=root.querySelector('[data-cms-history]');
let selection=0,inputVersion=0,listSelection=0,historySelection=0,editorContext=0;
const statusName=value=>({draft:'Bản nháp',published:'Đã đăng',hidden:'Đã ẩn'}[value]||value);
form.addEventListener('input',()=>inputVersion++);
async function call(name,body){
  let response,data;
  try{response=await fetch('/api/portal/admin/'+name,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},credentials:'same-origin',body:body?JSON.stringify(body):undefined});}
  catch{throw new Error('Không kết nối được máy chủ. Nội dung đang nhập vẫn được giữ lại. Hãy kiểm tra mạng và thử lại.');}
  try{data=await response.json();}catch{throw new Error('Máy chủ chưa phản hồi đầy đủ. Nội dung đang nhập vẫn được giữ lại. Vui lòng thử lại sau.');}
  if(!response.ok)throw new Error(data.loi||'Không lưu được nội dung. Vui lòng thử lại.');return data;
}
function dateInput(value){if(!value)return '';const d=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return new Date(d.getTime()+7*3600000).toISOString().slice(0,16);}
function clearUploadNotes(){for(const note of root.querySelectorAll('[data-cms-upload-status]'))note.textContent='';}
function reset(){selection++;editorContext++;clearUploadNotes();form.elements.id.value='';form.elements.expectedRevision.value='0';form.elements.published_at.value=dateInput(new Date().toISOString());history.replaceChildren();root.querySelector('[data-cms-preview]').hidden=true;error.textContent='';status.textContent='';}
form.addEventListener('reset',()=>setTimeout(reset));reset();
async function edit(id,{guard=inputVersion,saved=null}={}){
  const currentSelection=++selection;
  clearUploadNotes();
  error.textContent='';
  const [{data},revisions]=await Promise.all([call('posts?id='+id),call('revisions?id='+id)]);
  if(currentSelection!==selection)return false;
  if(inputVersion!==guard){
    if(saved){form.elements.id.value=saved.id;form.elements.expectedRevision.value=saved.revision;}
    status.textContent='Nội dung vừa nhập được giữ lại. Có thay đổi mới chưa lưu.';
    return 'dirty';
  }
  for(const [key,value] of Object.entries(data.post))if(key!=='entityKeys'&&form.elements.namedItem(key))form.elements.namedItem(key).value=['published_at','starts_at','ends_at'].includes(key)?dateInput(value):value;
  form.elements.id.value=data.id;form.elements.expectedRevision.value=data.revision;form.elements.status.value='draft';
  for(const option of form.elements.entityKeys.options)option.selected=(data.post.entityKeys||[]).includes(option.value);
  const preview=root.querySelector('[data-cms-preview]');preview.href='/admin/preview/'+data.id+'/';preview.hidden=false;
  let itemButton=root.querySelector(`[data-cms-edit="${data.id}"]`);
  if(!itemButton){
    const row=document.createElement('li');itemButton=document.createElement('button');itemButton.type='button';itemButton.dataset.cmsEdit=data.id;row.append(itemButton,document.createElement('span'));
    if(root.dataset.canPublish==='true'){const hide=document.createElement('button');hide.type='button';hide.dataset.cmsHide=data.id;hide.textContent='Ẩn bài';row.append(hide);}
    root.querySelector('.cms-posts').prepend(row);
  }
  itemButton.textContent=data.post.title;itemButton.parentElement.querySelector('span').textContent=statusName(data.publicStatus);
  const hideButton=itemButton.parentElement.querySelector('[data-cms-hide]');if(hideButton)hideButton.dataset.cmsRevision=data.revision;
  renderHistory(revisions,data,currentSelection);
  form.elements.title.focus();
  return true;
}
function renderHistory({data:rows,pagination},data,currentSelection){
  historySelection++;history.replaceChildren();
  for(const row of rows){
    const item=document.createElement('p');item.textContent=`Phiên bản ${row.revision} · ${row.title} · ${row.created_at} `;
    const restore=document.createElement('button');restore.type='button';restore.textContent='Khôi phục nháp';
    restore.addEventListener('click',()=>run(restore,async()=>{if(currentSelection!==selection)return;const input=inputVersion;const result=await call('restore',{id:data.id,revision:row.revision,expectedRevision:data.revision});await refresh(result,currentSelection,input,'Đã khôi phục thành bản nháp mới.');}));item.append(restore);
    if(root.dataset.canPublish==='true'){
      const publish=document.createElement('button');publish.type='button';publish.textContent='Xuất bản bản này';
      publish.addEventListener('click',()=>run(publish,async()=>{if(currentSelection!==selection)return;const input=inputVersion;const result=await call('restore',{id:data.id,revision:row.revision,expectedRevision:data.revision,publish:true});await refresh(result,currentSelection,input,'Đã xuất bản phiên bản được chọn.');}));item.append(publish);
    }
    history.append(item);
  }
  if(pagination&&pagination.pages>1){
    const nav=document.createElement('nav');nav.setAttribute('aria-label','Trang lịch sử');
    const label=document.createElement('span');label.textContent=`Trang ${pagination.page} · ${pagination.total} phiên bản`;nav.append(label);
    for(const [page,label] of [[pagination.page>1?Math.min(pagination.page-1,pagination.pages):0,'Lịch sử trước'],[pagination.page<pagination.pages?pagination.page+1:0,'Lịch sử sau']])if(page){
      const button=document.createElement('button');button.type='button';button.textContent=label;
      button.addEventListener('click',()=>run(button,async()=>{const request=++historySelection;const response=await call('revisions?id='+data.id+'&page='+page);if(currentSelection!==selection||request!==historySelection)return;renderHistory(response,data,currentSelection);},'history'));nav.append(button);
    }
    history.append(nav);
  }
}
async function loadPostPage(page=1){
  const request=++listSelection,q=root.querySelector('[data-cms-list-search] [name=q]').value;
  const response=await call('posts?'+new URLSearchParams({page,q}));if(request!==listSelection)return;
  const list=root.querySelector('.cms-posts');list.replaceChildren();
  for(const post of response.data){
    const row=document.createElement('li'),button=document.createElement('button'),label=document.createElement('span');
    button.type='button';button.dataset.cmsEdit=post.id;button.textContent=post.title;label.textContent=statusName(post.status);row.append(button,label);
    if(root.dataset.canPublish==='true'){const hide=document.createElement('button');hide.type='button';hide.dataset.cmsHide=post.id;hide.dataset.cmsRevision=post.revision;hide.textContent='Ẩn bài';row.append(hide);}
    list.append(row);
  }
  if(!response.data.length){const empty=document.createElement('li');empty.textContent='Không tìm thấy bài phù hợp. Hãy thử từ khóa khác.';list.append(empty);}
  const nav=root.querySelector('.cms-list-pages'),meta=response.pagination;nav.replaceChildren();
  const label=document.createElement('span');label.textContent=`Trang ${meta.page} · ${meta.total} bài`;nav.append(label);
  for(const [page,text] of [[meta.page>1?Math.min(meta.page-1,meta.pages):0,'← Trang trước'],[meta.page<meta.pages?meta.page+1:0,'Trang sau →']])if(page){const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.cmsPostPage=page;nav.append(b);}
  window.history.replaceState(null,'','/admin/?'+new URLSearchParams({page:meta.page,q:response.q}));
}
async function refresh(result,epoch,input,message){
  if(epoch!==selection)return;
  if(input!==inputVersion){
    // Keep typing done while the request was in flight, but advance its CAS token.
    form.elements.id.value=result.id;form.elements.expectedRevision.value=result.revision;
    status.textContent=message+' Có thay đổi mới chưa lưu.';return;
  }
  const outcome=await edit(result.id,{guard:input,saved:result});
  if(outcome)status.textContent=message+(outcome==='dirty'?' Có thay đổi mới chưa lưu.':'');
}
async function run(button,action,scope='editor'){
  const context=editorContext;let request;
  button.disabled=true;button.setAttribute('aria-busy','true');error.textContent='';if(scope==='editor')status.textContent='';
  try{const pending=action();request=scope==='list'?listSelection:scope==='history'?historySelection:null;await pending;}
  catch(e){if(context===editorContext&&(scope==='editor'||request===(scope==='list'?listSelection:historySelection))){error.textContent=e.message;error.focus();}}
  finally{button.disabled=false;button.removeAttribute('aria-busy');}
}
root.addEventListener('click',event=>{
  const pageButton=event.target.closest('[data-cms-post-page]');if(pageButton){event.preventDefault();run(pageButton,()=>loadPostPage(Number(pageButton.dataset.cmsPostPage)),'list');return;}
  const editButton=event.target.closest('[data-cms-edit]');if(editButton){editorContext++;run(editButton,()=>edit(editButton.dataset.cmsEdit));return;}
  const hideButton=event.target.closest('[data-cms-hide]');
  if(hideButton)run(hideButton,async()=>{const id=Number(hideButton.dataset.cmsHide),epoch=selection,input=inputVersion,selected=Number(form.elements.id.value)===id;const result=await call('hide',{id,expectedRevision:Number(hideButton.dataset.cmsRevision)});hideButton.dataset.cmsRevision=result.revision;hideButton.parentElement.querySelector('span').textContent=statusName('hidden');if(selected)await refresh(result,epoch,input,'Đã ẩn bài.');});
});
root.querySelector('[data-cms-list-search]').addEventListener('submit',event=>{event.preventDefault();run(event.currentTarget.querySelector('button'),()=>loadPostPage(1),'list');});
form.addEventListener('submit',event=>{
  event.preventDefault();const button=form.querySelector('[type=submit]');
  run(button,async()=>{
    const epoch=selection,input=inputVersion;
    const fields=new FormData(form),body=Object.fromEntries(fields);body.entityKeys=fields.getAll('entityKeys');body.expectedRevision=Number(body.expectedRevision);
    for(const key of ['published_at','starts_at','ends_at'])body[key]=body[key]?new Date(body[key]+'+07:00').toISOString():'';
    const result=await call('posts',body);await refresh(result,epoch,input,'Đã lưu phiên bản '+result.revision+'.');
  });
});
const roleForm=root.querySelector('[data-cms-role]');
roleForm?.addEventListener('submit',async event=>{event.preventDefault();const button=roleForm.querySelector('button'),message=roleForm.querySelector('[role=status]');button.disabled=true;try{await call('roles',Object.fromEntries(new FormData(roleForm)));message.textContent='Đã cập nhật quyền biên tập.';}catch(e){message.textContent=e.message;}finally{button.disabled=false;}});
for(const input of root.querySelectorAll('[data-cms-upload]'))input.addEventListener('change',async()=>{
  const file=input.files?.[0],field=input.dataset.cmsUpload,target=form.elements.namedItem(field),note=root.querySelector(`[data-cms-upload-status="${field}"]`);
  if(!file)return;
  const epoch=selection,previous=target.value;input.disabled=true;note.textContent='Đang xử lý và tải ảnh…';
  try {
    if(file.size>8*1024*1024)throw new Error('Ảnh tối đa 8 MB');
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Chỉ nhận ảnh PNG, JPEG hoặc WebP');
    let bitmap;try{bitmap=await createImageBitmap(file);}catch{throw new Error('Không đọc được ảnh. Hãy chọn ảnh PNG, JPEG hoặc WebP khác.');}let blob;
    try {
      const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.84));
    } finally {bitmap.close();}
    if(!blob)throw new Error('Không xử lý được ảnh');
    const body=new FormData();body.append('file',blob,'image.webp');
    let response,result;
    try{response=await fetch('/api/portal/admin/upload',{method:'POST',credentials:'same-origin',body});}catch{throw new Error('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi chọn lại ảnh.');}
    try{result=await response.json();}catch{throw new Error('Máy chủ chưa phản hồi đầy đủ. Vui lòng chọn lại ảnh sau.');}
    if(!response.ok)throw new Error(result.loi||'Không tải được ảnh');
    if(epoch!==selection)return;
    if(target.value!==previous){note.textContent='Ảnh đã tải xong nhưng URL vừa được đổi. URL ảnh mới: '+result.url;return;}
    target.value=result.url;inputVersion++;note.textContent='Đã tải ảnh. Lưu bài để giữ thay đổi.';
  } catch(e){if(epoch===selection)note.textContent=e.message||'Không xử lý được ảnh';}
  finally {input.disabled=false;input.value='';}
});
root.inert=false;root.removeAttribute('aria-busy');root.dataset.cmsReady='1';document.querySelector('[data-cms-loading]')?.remove();
