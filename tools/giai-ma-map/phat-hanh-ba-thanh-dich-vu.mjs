import fs from 'node:fs';
import path from 'node:path';
import {publishCity,nativeText,menu} from './thanh-publisher.mjs';
import {WEB,docPc} from '../chuan-hoa/lib.mjs';
import {GameMap} from '../../src/game/map.js';

const cities=[
  {id:1,name:'Phượng Tường',prefix:'phuong-tuong',smith:19,general:20},
  {id:11,name:'Thành Đô',prefix:'thanh-do',smith:13,general:14},
  {id:78,name:'Tương Dương',prefix:'tuong-duong',smith:10,general:11},
];
const role=n=>/驿站车夫对话\.lua$/.test(n.script)?'station':
  /铁匠(?:铺老板)?对话\.lua$/.test(n.script)?'smith':
  /药店老板对话\.lua$/.test(n.script)?'pharmacy':
  /杂货店老板对话\.lua$/.test(n.script)?'general':null;
const names={station:'Xa phu',smith:'Thợ rèn',pharmacy:'Dược điếm',general:'Tạp hóa'};
const configure=L=>{
  for(const name of ['GetTask','GetByte','HaveItem'])L.G.set(name,{js:()=>0});
  L.run('function store_sel_extend() return {} end');
  L.run(docPc('script/config/cfg_features.lua'));
};
for(const city of cities){
  const region=JSON.parse(fs.readFileSync(path.join(WEB,'_giai-ma-map/ra',String(city.id),'npc-region.json'),'utf8'));
  const selected=region.filter(n=>role(n));
  // These two cities have a larger disconnected exterior than their streets.
  // Keep both the native service district and the previously playable exterior.
  let walkAnchors;
  if(city.id===1||city.id===78){
    const meta=JSON.parse(fs.readFileSync(path.join(WEB,'_giai-ma-map/ra',String(city.id),'index-entry.json'),'utf8'));
    const n=selected.find(n=>role(n)===(city.id===1?'smith':'pharmacy'));
    const originalMeta={...meta};delete originalMeta.giu;
    const grid=JSON.parse(fs.readFileSync(path.join(WEB,'_giai-ma-map/ra',String(city.id),'jmo.json'),'utf8'));
    const exterior=new GameMap('c'+city.id,originalMeta,grid,null,{});
    if(!exterior.cells.length)throw Error('Bản đồ không có vùng đi được '+city.id);
    walkAnchors=[[(n.x-meta.client.region[0]*512)*.75,(n.y-meta.client.region[1]*1024)/2*.75],exterior.center(exterior.cells[0])];
  }
  for(const[k,count]of Object.entries({station:4,smith:1,pharmacy:1,general:1})){
    if(selected.filter(n=>role(n)===k).length!==count)throw Error(`Thiếu/trùng ${city.id}:${k}`);
  }
  const script=k=>selected.find(n=>role(n)===k).script;
  const station=menu(nativeText(script('station'),'CityStationCommon','main'),[
    ['Những nơi đã đi qua','WayPointFun'],['Những thành thị đã đi qua','StationFun'],['Trở lại địa điểm cũ','TownPortalFun'],
  ]);
  const smith=menu(nativeText(script('smith'),'tiejiang_city','main',configure,(args,L)=>L.G.get('TIEJIANG_DIALOG')).replace(/<dec>|<npc>/g,''),[['Giao dịch','yes']]);
  const general=menu(nativeText(script('general'),'Say','main',configure),[['Giao dịch','yes']]);
  const pharmacy=menu(nativeText(script('pharmacy'),'Say','main',configure),[['Giao dịch','yes']]);
  smith.nodes.yes={t:'act',acts:[['Sale',city.smith]]};
  general.nodes.yes={t:'act',acts:[['Sale',city.general]]};
  pharmacy.nodes.yes={t:'act',acts:[['Sale',99,1]]};
  publishCity({id:city.id,name:city.name,walkAnchors,
    selectNpcs:()=>selected.map(n=>({...n,name:names[role(n)],scriptGoc:n.script,script:`s1:${city.prefix}-${role(n)}`,nguon:'pc-region'})),
    scripts:Object.fromEntries(Object.entries({station,smith,general,pharmacy}).map(([key,value])=>[`s1:${city.prefix}-${key}`,value])),
  });
}
