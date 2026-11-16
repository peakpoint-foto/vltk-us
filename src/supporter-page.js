const form=document.getElementById('badge-form');
const select=document.getElementById('badge-character');
const button=document.getElementById('badge-buy');
const status=document.getElementById('badge-status');
const price=document.getElementById('badge-price');
let state,pending;

function render(value){
  state=value;
  select.replaceChildren(...value.characters.map(c=>new Option(`${c.name} · ${c.xu.toLocaleString('vi-VN')} Xu`,String(c.id))));
  status.textContent=value.owned?'✦ Tài khoản đã sở hữu huy hiệu ủng hộ.':'Huy hiệu được mở cho mọi nhân vật trong tài khoản.';
  price.textContent=`Giá thử nghiệm: ${value.cost.toLocaleString('vi-VN')} Xu.`;
  button.disabled=value.owned||!value.characters.length;
  select.disabled=value.owned;
}
async function call(method,body){
  const response=await fetch('/api/supporter',{method,credentials:'same-origin',cache:'no-store',
    ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw Object.assign(Error(data.loi||'Chưa thể thực hiện. Vui lòng thử lại.'),{status:response.status});
  return data;
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const character=state?.characters.find(c=>c.id===Number(select.value));
  if(!character||state.owned)return;
  if(pending&&pending.characterId!==character.id){status.textContent='Hãy xác nhận giao dịch trước bằng cùng nhân vật.';return;}
  pending??={o:character.slot,characterId:character.id,sku:state.sku,requestId:crypto.randomUUID(),ambiguous:false};
  button.disabled=true;
  try{
    const data=await call('POST',pending);
    if(data.requestId!==pending.requestId||!data.owned||typeof data.receipt?.receiptId!=='string'
      ||!data.receipt.receiptId.endsWith(':'+pending.requestId))throw Error('Chưa nhận đủ xác nhận. Hãy thử lại cùng nhân vật.');
    render(data);pending=null;
  }catch(error){
    if(pending){
      if(!pending.ambiguous&&error.status>=400&&error.status<500)pending=null;
      else pending.ambiguous=true;
    }
    status.textContent=error.message;button.disabled=false;
  }
});
call('GET').then(render).catch(error=>{status.textContent=error.message;});
