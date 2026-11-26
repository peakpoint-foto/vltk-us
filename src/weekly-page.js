const select=document.getElementById('weekly-character');
const progress=document.getElementById('weekly-progress');
const detail=document.getElementById('weekly-detail');
const status=document.getElementById('weekly-status');
const buttons=[...document.querySelectorAll('[data-action]')];
let state,pending,key,busy=false;

function render(value) {
  const selected=select.value;state=value;
  select.replaceChildren(...value.characters.map(c=>new Option(`${c.name} · ${c.meat} thịt tươi`,String(c.id))));
  if(value.characters.some(c=>String(c.id)===selected))select.value=selected;
  if(pending)select.value=String(pending.characterId);
  progress.textContent=`${value.total} / 12 dấu${value.complete?' · ✦ Đã hoàn thành tuần':''}`;
  detail.textContent=`Tuần ${value.week} · Diệt quái ${value.killMarks}/8 · Giao vật tư ${value.npcMarks}/8 · Vượt Ải ${value.pveMarks}/8 · Quái đã xác nhận còn lại: ${value.availableKills}`;
  select.disabled=!!pending||busy;
  for(const button of buttons)button.disabled=busy||
    (pending?pending.action!==button.dataset.action:!value.characters.length||value.complete||
      (button.dataset.action==='claim-pve'&&(value.pveMarks>=8||!value.pveRuns.some(r=>r.characterId===Number(select.value)))));
}
select.addEventListener('change',()=>{if(state)render(state);});
async function call(method,body) {
  const response=await fetch('/api/weekly',{method,credentials:'same-origin',cache:'no-store',
    ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw Object.assign(Error(data.loi||'Chưa thể thực hiện.'),{status:response.status,code:data.ma});
  return data;
}
function storePending(value) {
  if(value)sessionStorage.setItem(key,JSON.stringify(value));else sessionStorage.removeItem(key);
  pending=value;
}
for(const button of buttons)button.addEventListener('click',async()=>{
  if(busy||!state)return;
  const character=state.characters.find(c=>c.id===Number(select.value));if(!pending&&!character)return;
  const wasAmbiguous=!!pending?.ambiguous;
  try {
    // Persist before dispatch: a reload after a lost confirmation must use the
    // same intent. Account and realm isolate this from a later login.
    if(!pending){
      const run=button.dataset.action==='claim-pve'?state.pveRuns.find(r=>r.characterId===character.id):null;
      if(button.dataset.action==='claim-pve'&&!run)return;
      // deliver/claim-kills: id tất định do máy chủ cấp (lần thứ n của nguồn trong tuần), nên gửi lại cùng ý định luôn cùng id.
      const requestId=run?'pve-'+run.runId:button.dataset.action==='deliver'?state.next?.deliver:state.next?.claimKills;
      if(typeof requestId!=='string')return;
      storePending({o:character.slot,characterId:character.id,action:button.dataset.action,
        requestId,...(run?{pveRunId:run.runId}:{})});
    }
    storePending({...pending,ambiguous:true});busy=true;render(state);
    const data=await call('POST',pending);
    if(data.requestId!==pending.requestId||data.receipt?.runId!==pending.requestId||!Number.isInteger(data.total))throw Error('Thiếu xác nhận');
    storePending(null);render(data);status.textContent='Đã xác nhận tiến độ tuần.';
  }catch(error) {
    // The server looks up a committed receipt before rejecting a stale id or an expired proof, and rejects them
    // before any write: these are terminal even after an ambiguous delivery.
    const terminal=['weekly-character','weekly-pve-proof','weekly-pve-id','weekly-source-cap','weekly-total-cap','weekly-request-id'].includes(error.code);
    if(terminal||(!wasAmbiguous&&error.status>=400&&error.status<500))storePending(null);
    if(error.code==='weekly-request-id'){try{render(await call('GET'));}catch{}}
    status.textContent=error.status?error.message:'Chưa nhận đủ xác nhận. Hãy thử lại để kiểm tra thao tác trước.';
  }finally{busy=false;render(state);}
});
call('GET').then(value=>{
  key=`weekly:${value.realm}:${value.accountId}`;
  const stored=sessionStorage.getItem(key);
  if(stored){
    // requestId của deliver/claim-kills tính lại được từ trạng thái máy chủ, nên pending không đọc được chỉ cần bỏ đi:
    // không còn phải khóa để tránh trùng. Pending hợp lệ vẫn được gửi lại nguyên id (máy chủ replay hoặc từ chối trước khi ghi).
    try{
      const p=JSON.parse(stored);
      if(!p||typeof p!=='object'||typeof p.requestId!=='string'||typeof p.action!=='string'||!Number.isInteger(p.characterId))throw Error('shape');
      pending=p;
    }catch{sessionStorage.removeItem(key);}
  }
  render(value);
  status.textContent=pending?'Có thao tác đang chờ xác nhận. Hãy thử lại cùng nút.':'Bạn có thể hoàn thành vào bất kỳ ngày nào trong tuần.';
}).catch(()=>{status.textContent='Chưa tải được tiến độ. Hãy đăng nhập và tải lại trang.';});
