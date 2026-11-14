import {publishCity,menu,nativeText} from './thanh-publisher.mjs';
const stationScript='script/中原北区/朱仙镇/npc/朱仙镇_车夫对话.lua';
const stationText=nativeText(stationScript,'NewcomerStationCommon','main');
publishCity({
  id:100,
  name:'Chu Tiên trấn',
  selectNpcs:({region})=>{
    const selected=region.filter(n=>/朱仙镇_(?:车夫|云儿)对话\.lua$/.test(n.script));
    if(selected.length!==5)throw Error('Thiếu Vân Nhi hoặc4XaPhu nguồn');
    return selected.map(n=>({...n,name:n.tpl===352?'Vân Nhi':'Xa phu',scriptGoc:n.script,
      script:n.tpl===352?'s1:van-nhi':'s1:chu-tien-station',nguon:'pc-region'}));
  },
  scripts:{
    's1:van-nhi':menu('Nhìn nước chảy dưới cầu khiến ta cứ thấy lòng mình bâng khuâng! Giá như hiện giờ là thời bình thì hay biết mấy!'),
    's1:chu-tien-station':menu(stationText,[['Những nơi đã đi qua','WayPointFun'],['Những thành thị đã đi qua','StationFun'],['Trở lại địa điểm cũ','TownPortalFun']])
  }
});
