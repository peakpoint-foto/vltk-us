const root=document.querySelector('[data-cms-script]'),form=root.querySelector('[data-cms-form]');
const error=root.querySelector('[data-cms-error]'),status=root.querySelector('[data-cms-status]'),history=root.querySelector('[data-cms-history]');
let selection=0,inputVersion=0;
form.addEventListener('input',()=>inputVersion++);
async function call(name,body){
  const response=await fetch('/api/portal/admin/'+name,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},credentials:'same-origin',body:body?JSON.stringify(body):undefined});
  const data=await response.json();if(!response.ok)throw new Error(data.loi||'Không lưu được nội dung. Vui lòng thử lại.');return data;
}
function dateInput(value){if(!value)return '';const d=new Date(value.includes('T')?value:value.replace(' ','T')+'Z');return new Date(d.getTime()+7*3600000).toISOString().slice(0,16);}
function reset(){selection++;form.elements.id.value='';form.elements.expectedRevision.value='0';form.elements.published_at.value=dateInput(new Date().toISOString());history.replaceChildren();root.querySelector('[data-cms-preview]').hidden=true;error.textContent='';status.textContent='';}
form.addEventListener('reset',()=>setTimeout(reset));reset();
async function edit(id,{guard=inputVersion,saved=null}={}){
  const currentSelection=++selection;
  error.textContent='';
  const [{data},{data:rows}]=await Promise.all([call('posts?id='+id),call('revisions?id='+id)]);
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
  itemButton.textContent=data.post.title;itemButton.parentElement.querySelector('span').textContent=data.publicStatus;
  const hideButton=itemButton.parentElement.querySelector('[data-cms-hide]');if(hideButton)hideButton.dataset.cmsRevision=data.revision;
  history.replaceChildren();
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
  form.elements.title.focus();
  return true;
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
async function run(button,action){button.disabled=true;error.textContent='';try{await action();}catch(e){error.textContent=e.message;}finally{button.disabled=false;}}
root.addEventListener('click',event=>{
  const editButton=event.target.closest('[data-cms-edit]');if(editButton){run(editButton,()=>edit(editButton.dataset.cmsEdit));return;}
  const hideButton=event.target.closest('[data-cms-hide]');
  if(hideButton)run(hideButton,async()=>{const id=Number(hideButton.dataset.cmsHide),epoch=selection,input=inputVersion,selected=Number(form.elements.id.value)===id;const result=await call('hide',{id,expectedRevision:Number(hideButton.dataset.cmsRevision)});hideButton.dataset.cmsRevision=result.revision;if(selected)await refresh(result,epoch,input,'Đã ẩn bài.');});
});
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
