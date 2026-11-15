// Read-only projection of the existing server Task1000 chain (api/sonhap.js).
// Clicking a HUD hint only walks to an existing NPC; dialogue owns all actions.
const GREEN=[55,231,63], GRAY=[201,191,165];
const NPC={
  longngu:{npc:'longngu',name:'Long Ngũ',zone:53,place:'Ba Lăng huyện'},
  vosu:{npc:'vosu',name:'Võ sư',zone:53,place:'Ba Lăng huyện'},
  duocsi:{npc:'duocsi',name:'Chủ dược điếm',zone:53,place:'Ba Lăng huyện'},
  theren:{npc:'theren',name:'Thợ rèn',zone:53,place:'Ba Lăng huyện'},
  taphoa:{npc:'taphoa',name:'Chủ tiệm tạp hóa',zone:53,place:'Ba Lăng huyện'},
  join:{npc:'join',name:'Đệ tử tiếp dẫn',zone:53,place:'Ba Lăng huyện'},
  aoyunzong:{npc:'aoyunzong',name:'Ngạo Vân Tông',zone:1,place:'Phụng Tượng'},
  liunanyun:{npc:'liunanyun',name:'Liễu Nam Vân',zone:176,place:'Lâm An'},
  tuoba:{npc:'tuoba',name:'Thác Bạt Hoài Xuyên',zone:37,place:'Biện Kinh'},
  truyennhan:{npc:'truyennhan',name:'Võ Lâm Truyền Nhân',zone:176,place:'Lâm An hoặc Biện Kinh'},
  tientrang:{npc:'tientrang',name:'Chủ tiền trang',zone:176,place:'Lâm An'},
  thoren:{npc:'thoren',name:'Thợ rèn',zone:176,place:'Lâm An'}
};
const count=x=>Number.isFinite(Number(x))?Math.max(0,Math.floor(Number(x))):0;
export function soNhapHud(hero){
  const raw=hero?.taskPc?.[1000]??0, stage=Number(raw);
  let key='longngu',text='Gặp Long Ngũ để nhận nhiệm vụ Sơ nhập.',td=null,ready=true;
  const meat=count(hero?.taskPc?.[1065]),level=count(hero?.lvl);
  if(!Number.isInteger(stage)||stage<0||stage>440||stage%10!==0){key=null;text='Bước Sơ nhập chưa xác minh. Hãy đối thoại lại với Long Ngũ.';ready=false;}
  else if([10,20,30,180,190].includes(stage)){
    key='vosu';const need=stage===10?3:stage===180?5:0;
    ready=!need||meat>=need;td=need?[meat,need]:null;
    text=need?`Thịt tươi: ${meat}/${need}. ${ready?'Đã đủ, gặp Võ sư để giao thịt.':'Hạ thú và nhặt thịt tươi rồi gặp Võ sư.'}`:'Gặp Võ sư để tiếp tục học võ.';
  }else if([60,70,160,170,220,230,280,290].includes(stage)){
    const need=stage<80?3:stage<180?5:stage<240?10:20;
    ready=level>=need;td=[level,need];text=ready?'Đã đủ cấp, gặp Long Ngũ để nghe chỉ dẫn.':`Luyện đến cấp ${need} rồi trở lại Long Ngũ (${level}/${need}).`;
  }else if([80,90,100,110,120,130].includes(stage)){
    key=stage<100?'duocsi':stage<120?'theren':'taphoa';text=`Gặp ${NPC[key].name} để nghe chỉ dẫn của Long Ngũ.`;
  }else if([240,250].includes(stage)){
    key='join';text='Chọn môn phái hợp ngũ hành và gặp Đệ tử tiếp dẫn tại Ba Lăng để nhập phái.';
  }else if([300,310,320,330].includes(stage)){
    const fac=Number(hero?.lastFaction??hero?.fac??-1);
    key=[0,4,6,8].includes(fac)?'aoyunzong':[1,2,5,9].includes(fac)?'liunanyun':[3,7].includes(fac)?'tuoba':null;
    text=key?`Gặp ${NPC[key].name} để tiếp tục chỉ dẫn sau nhập phái.`:'Chưa xác định môn phái; hãy đối thoại lại với Long Ngũ.';ready=!!key;
  }else if([340,350].includes(stage)){key='truyennhan';text='Gặp Võ Lâm Truyền Nhân để nghe chỉ dẫn.';}
  else if([360,370].includes(stage)){key='tientrang';text='Gặp Chủ tiền trang tại Lâm An để nghe chỉ dẫn giữ ngân lượng.';}
  else if([380,390,400,410].includes(stage)){key='thoren';text=stage<400?'Gặp Thợ rèn Lâm An để nhận áo Sơ nhập.':'Gặp Thợ rèn Lâm An để nghe chỉ dẫn ngũ hành trang bị.';}
  else if([420,430].includes(stage)){
    const fac=Number(hero?.lastFaction??hero?.fac??-1);
    key=[0,4,6,8].includes(fac)?'aoyunzong':[1,2,5,9].includes(fac)?'liunanyun':[3,7].includes(fac)?'tuoba':null;
    ready=!!key;
    text=key?`Gặp ${NPC[key].name} để nhận túi thư của Long Ngũ.`:'Chưa xác định môn phái; hãy đối thoại lại với Long Ngũ.';
  }
  else if(stage===440){key=null;text='Đã nhận túi thư của Long Ngũ. Mở túi thư (ms:131) để đọc; nếu làm mất thì xin lại tại chỗ.';ready=true;}
  else if(stage!==0)text='Trở lại gặp Long Ngũ để tiếp tục chỉ dẫn.';
  const guide=key?{...NPC[key]}:null;
  const dong=[[[text]]];
  if(guide)dong.push([['Hướng dẫn: '],[`${guide.name} · ${guide.place}`,GREEN,'sonhap:di']]);
  dong.push([['Tiến độ do máy chủ lưu; nhận thưởng trong đối thoại.',GRAY]]);
  return {k:'sonhap',ten:'Sơ nhập',phu:'Hướng dẫn tân thủ',dong,icon:'ms:206',td,hom:null,trang:ready?'tra':'lam',guide};
}
export function navigateSoNhap(hero,world,msg){
  const {guide}=soNhapHud(hero);
  if(!guide)return msg('Bước tiếp theo chưa sẵn sàng. Hãy đối thoại lại với NPC hướng dẫn.');
  const here=Number(world?.zone?.id),right=here===guide.zone||(guide.npc==='truyennhan'&&here===37);
  if(!right)return msg(`Đến ${guide.place} bằng Xa phu rồi bấm lại hướng dẫn Sơ nhập.`);
  if(guide.npc==='join')return msg('Chọn môn phái hợp ngũ hành và gặp Đệ tử tiếp dẫn tương ứng tại Ba Lăng.');
  const normalize=s=>String(s||'').normalize('NFC').toLocaleLowerCase('vi');
  const scripts={duocsi:/药店老板对话\.lua$/,theren:/巴陵县_铁匠对话\.lua$/,taphoa:/杂货店老板对话\.lua$/,tientrang:/^s1:lam-an-bank$/,thoren:/^s1:lam-an-smith$/};
  const npc=(world.npcs||[]).find(n=>scripts[guide.npc]?.test(n.script||'')||normalize(n.name)===normalize(guide.name));
  if(!npc)return msg(`Tìm ${guide.name} trên bản đồ ${guide.place}; NPC chưa có trong danh sách hiện tại.`);
  world.clickNpc(npc);msg(`Tìm đường tới ${guide.name}. Chỉ nhận thưởng khi chọn trong đối thoại.`);
}
