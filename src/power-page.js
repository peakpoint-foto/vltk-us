const select=document.getElementById('power-character'),total=document.getElementById('power-total');
const rank=document.getElementById('power-rank'),status=document.getElementById('power-status');
const items=document.getElementById('power-items'),board=document.getElementById('power-leaderboard'),refresh=document.getElementById('power-refresh');
const slots={Weapon:'Vũ khí',Cloth:'Áo',Ring1:'Nhẫn trên',Ring2:'Nhẫn dưới',Necklace:'Dây chuyền',Shoes:'Giày',Sash:'Thắt lưng',Cap:'Mũ',Bangle:'Hộ uyển',Pendant:'Ngọc bội',Horse:'Ngựa'};
const kinds={meleeweapon:'Vũ khí',rangeweapon:'Vũ khí tầm xa',armor:'Áo',ring:'Nhẫn',amulet:'Dây chuyền',boot:'Giày',belt:'Thắt lưng',helm:'Mũ',cuff:'Hộ uyển',pendant:'Ngọc bội',horse:'Ngựa',hk:'Trang bị Hoàng Kim'};
let data,names=new Map(),busy=false;
const number=n=>Number(n||0).toLocaleString('vi-VN');
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
function render(){
  if(!data)return;
  const hero=data.characters.find(c=>String(c.id)===select.value);
  total.textContent=hero?`${number(hero.power)} lực chiến`:'Chưa có nhân vật';
  rank.textContent=hero?`Hạng ${number(hero.rank)} · Công thức phiên bản ${data.version}`:'';
  items.replaceChildren();
  for(const item of hero?.items||[]){
    const contributed=hero.equipped.some(e=>e.slot===item.slot&&e.itemId===item.itemId);
    const row=node('p',''),name=names.get(item.key)||kinds[item.key.split(':')[0]]||'Trang bị';
    row.append(node('strong',`${name} · bậc ${item.level} · ${number(item.total)} điểm`),node('span',
      ` — ${item.slot?(slots[item.slot]||'Đang mặc'):'Trong túi'}${contributed?' · Đã cộng vào tổng':' · Chưa cộng vào tổng'}. Cấp món: ${number(item.base)}; thuộc tính: ${number(item.options)}.`));
    items.append(row);
  }
  if(!items.childNodes.length)items.append(node('p','Chưa có trang bị được tính điểm.'));
  board.replaceChildren(...data.leaderboard.map(entry=>{
    const row=document.createElement('tr');for(const text of [entry.rank,entry.name,entry.lvl,number(entry.power)])row.append(node('td',text));return row;
  }));
}
async function load(){
  if(busy)return;busy=true;refresh.disabled=true;status.textContent='Đang tính điểm từ trang bị hiện tại…';
  try{
    const response=await fetch('/api/luc-chien',{credentials:'same-origin',cache:'no-store'}),value=await response.json();
    if(!response.ok)throw Error(value.loi||'Chưa tải được lực chiến.');
    const previous=select.value;data=value;
    select.replaceChildren(...value.characters.map(c=>new Option(c.name,String(c.id))));
    if(value.characters.some(c=>String(c.id)===previous))select.value=previous;
    document.getElementById('power-realm').textContent=value.realm==='ctc'?'CÔNG THÀNH CHIẾN':'PHONG HỎA LIÊN THÀNH';
    render();status.textContent='Đã cập nhật. Thay đồ xong có thể bấm Cập nhật để xem điểm mới.';
  }catch(error){status.textContent=error.message;}
  finally{busy=false;refresh.disabled=false;}
}
select.addEventListener('change',render);refresh.addEventListener('click',load);
fetch('/assets/web/item/items.json').then(r=>r.ok?r.json():null).then(pack=>{
  names=new Map((pack?.items||[]).map(item=>[item.k,item.n]));render();
}).catch(()=>{});
void load();
