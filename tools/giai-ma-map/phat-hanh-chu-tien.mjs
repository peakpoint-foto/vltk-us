import {publishCity,menu,nativeText} from './thanh-publisher.mjs';
const stationScript='script/中原北区/朱仙镇/npc/朱仙镇_车夫对话.lua';
const stationText=nativeText(stationScript,'NewcomerStationCommon','main');
const base='script/中原北区/朱仙镇/npc/';
const smithText=nativeText(base+'朱仙镇_铁匠对话.lua','tiejiang_village','main',()=>{},(args,L)=>L.G.get('TIEJIANG_DIALOG')).replace(/<dec>|<npc>/g,'');
const smith=menu(smithText,[['Giao dịch','yes']]);smith.nodes.yes={t:'act',acts:[['Sale',86]]};
const general=menu(nativeText(base+'朱仙镇_杂货店老板对话.lua','Say','main',L=>L.run('function store_sel_village_extend() return {} end')),[['Giao dịch','yes']]);general.nodes.yes={t:'act',acts:[['Sale',87]]};
const pharmacy=menu(nativeText(base+'朱仙镇_药店老板对话.lua','Say','main'),[['Giao dịch','yes']]);pharmacy.nodes.yes={t:'act',acts:[['Sale',99,1]]};
publishCity({
  id:100,
  name:'Chu Tiên trấn',
  selectNpcs:({region})=>{
    const selected=region.filter(n=>/朱仙镇_(?:车夫|云儿|铁匠|杂货店老板|药店老板)对话\.lua$/.test(n.script));
    if(selected.length!==8)throw Error('Thiếu Vân Nhi/4XaPhu/3NPC dịch vụ nguồn');
    const roles={352:['Vân Nhi','s1:van-nhi'],387:['Thợ rèn','s1:chu-tien-smith'],215:['Tạp hóa','s1:chu-tien-general'],203:['Dược điếm','s1:chu-tien-pharmacy']};
    return selected.map(n=>({...n,name:roles[n.tpl]?.[0]||'Xa phu',scriptGoc:n.script,
      script:roles[n.tpl]?.[1]||'s1:chu-tien-station',nguon:'pc-region'}));
  },
  scripts:{
    's1:chu-tien-smith':smith,'s1:chu-tien-general':general,'s1:chu-tien-pharmacy':pharmacy,
    's1:van-nhi':menu('Nhìn nước chảy dưới cầu khiến ta cứ thấy lòng mình bâng khuâng! Giá như hiện giờ là thời bình thì hay biết mấy!'),
    's1:chu-tien-station':menu(stationText,[['Những nơi đã đi qua','WayPointFun'],['Những thành thị đã đi qua','StationFun'],['Trở lại địa điểm cũ','TownPortalFun']])
  }
});
