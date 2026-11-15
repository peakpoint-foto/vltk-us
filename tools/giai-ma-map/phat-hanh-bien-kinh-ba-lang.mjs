// Source NPCs already exist in mapnpcs: update dialogs in place, never duplicate.
import fs from 'node:fs';
import path from 'node:path';
import {docJson,docPc,WEB} from '../chuan-hoa/lib.mjs';
import {Lua} from '../chuan-hoa/lua.mjs';
import {nativeText,menu} from './thanh-publisher.mjs';
const maps=docJson('assets/data/mapnpcs.json'),dialogs=docJson('assets/data/npcdialog.json'),extra=docJson('assets/data/npc-them.json');
for(const[id,count]of [[37,9],[53,4]]){
 const region=docJson(`_giai-ma-map/ra/${id}/npc-region.json`);
 const selected=region.filter(n=>/铁匠[12]?对话\.lua$|药店老板对话\.lua$|杂货店老板对话\.lua$|驿站车夫对话\.lua$|马贩子对话\.lua$/.test(n.script));
 if(selected.length!==count)throw Error('Unexpected source service count '+id);
 for(const n of selected){
  const same=r=>r.tpl===n.tpl&&r.script===n.script&&r.x===n.x&&r.y===n.y;
  if(maps.maps[id].talk.filter(same).length!==1||(extra.maps[id]||[]).some(same))throw Error('Source NPC placement mismatch or duplicate '+id+':'+n.tpl);
  if(/车夫/.test(n.script)){
   extra.scripts[n.script]=menu(nativeText(n.script,id===37?'CityStationCommon':'NewcomerStationCommon','main'),[['Những nơi đã đi qua','WayPointFun'],['Những thành thị đã đi qua','StationFun'],['Trở lại địa điểm cũ','TownPortalFun']]);
   continue;
  }
  const L=new Lua();let sale;
  L.G.set('Include',{js:()=>{}});L.G.set('Sale',{js:(...args)=>{sale=args;}});L.run(docPc(n.script));L.call('yes',[]);
  if(!sale||![7,8,37,38,45,99].includes(sale[0]))throw Error('Unexpected source Sale '+n.script);
  const dialog=structuredClone(dialogs.scripts[n.script]);
  if(!dialog?.nodes?.yes)throw Error('Missing existing service dialog '+n.script);
  dialog.nodes.yes={t:'act',acts:[['Sale',...sale]]};
  dialog.nativeShop={map:id,sale:sale[0],source:'server1'};
  extra.scripts[n.script]=dialog;
 }
 console.log(`Source services ${id}: ${selected.length} existing NPCs verified; dialogs updated in place`);
}
const file=path.join(WEB,'assets/data/npc-them.json'),expected=JSON.stringify(extra);
if(process.argv.includes('--kiem')){if(fs.readFileSync(file,'utf8')!==expected)throw Error('Legacy city service publication differs');}
else fs.writeFileSync(file,expected);
