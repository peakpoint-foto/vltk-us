// The cloud API keeps daily rows; adapt them to the native dialogue window.
const seriesLabel=s=>Number.isInteger(s)?` (hệ ${['Kim','Mộc','Thủy','Hỏa','Thổ'][s]})`:'';
export function daTauState(j,itemName=k=>k){
 if(!Array.isArray(j.ds))return null;
 const q=j.ds.find(q=>q.trang_thai===1);
 return {buoc:q?1:0,nv:q?`Mang đến Dã Tẩu 1 ${itemName(q.ten)}${seriesLabel(q.s)}`:'',item:q?.loai===1?q.ten:null,series:q?.s,nhanNgay:j.homNay?.nhan||0,xongNgay:j.homNay?.tra||0,gioiHan:j.gioiHan||50,tong:j.tong||0};
}
export function daTauMenu(j,itemName=k=>k){
 if(j.say||!Array.isArray(j.ds))return null;
 const active=j.ds.find(q=>q.trang_thai===1),opts=[];
 let text=`Dã Tẩu: Hôm nay ngươi đã hoàn thành ${j.homNay?.tra||0}/${j.gioiHan||50} nhiệm vụ.`;
 if(active){
  text+=`<enter>Nhiệm vụ đang nhận: mang đến 1 ${itemName(active.ten)}${seriesLabel(active.s)}.`;
  if(active.loai===1)opts.push(['Giao vật phẩm nhiệm vụ',{viec:'tra',khoa:active.id}]);
  opts.push(['Bỏ nhiệm vụ đang nhận',{viec:'huy',khoa:active.id}]);
 }else for(const q of j.goiY||[])opts.push([`Nhận: mang 1 ${itemName(q.ten)}${seriesLabel(q.s)}`,{viec:'nhan',id:q.id,loai:q.loai,link:q.link}]);
 if(!active&&!opts.length){
  if(!Array.isArray(j.goiY))opts.push(['Xem nhiệm vụ có thể nhận',{viec:'mo'}]);
  else text+='<enter>Hiện không còn nhiệm vụ giao vật phẩm phù hợp cấp của ngươi trên bản web.';
 }
 opts.push(['Kết thúc đối thoại',null]);return {text,opts};
}
