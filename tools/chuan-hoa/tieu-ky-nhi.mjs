import fs from 'node:fs';
import path from 'node:path';
import {Lua} from './lua.mjs';
import {WEB,docPc,bangPc,npcKey,npcData,tcvn} from './lib.mjs';

export function sourceTieuKyNhi(){
  const spawnScript='script/global/autoexec.lua';
  const deathScript='script/task/newtask/master/xiepai/战斗_小祺儿.lua';
  const teamScript='script/task/newtask/lib_setmembertask.lua';
  const questScript='script/task/newtask/master/xiepai/maintask.lua';
  const lines=docPc(spawnScript).split(/\r?\n/).filter(line=>/^\s*\{722,/.test(line));
  if(lines.length!==1)throw Error('Missing or duplicate spawn722');
  const lua=new Lua();
  lua.run('spawn='+lines[0].trim().replace(/,$/,''));
  const spawn=lua.G.get('spawn');
  const tpl=spawn.get(1),level=spawn.get(2),map=spawn.get(4);
  const row=bangPc('settings/npcs.txt').rows[tpl];
  const series=Number(row.Series);
  const stats={};
  for(const[key,style]of Object.entries({life:'Life',exp:'Exp',ar:'AttackRating',def:'Defense',min:'MinDamage',max:'MaxDamage'})){
    stats[key]=Math.trunc(npcKey(row,series,level,style));
  }
  stats.lifeRep=Math.trunc(npcData(row,series,level,'LifeReplenish'));
  stats.res=['FireResist','ColdResist','LightResist','PoisonResist','PhysicsResist'].map(style=>Math.trunc(npcData(row,series,level,style)));
  let stage=30,message;
  lua.G.set('Include',{js:()=>{}});
  lua.G.set('PlayerIndex',1);
  lua.G.set('GetTeamSize',{js:()=>0});
  lua.G.set('GetTask',{js:()=>stage});
  lua.G.set('nt_setTask',{js:(id,value)=>{if(id!==1003)throw Error('Wrong task');stage=value;}});
  lua.G.set('Msg2Player',{js:text=>{message=tcvn(text);}});
  lua.run(docPc(teamScript));
  lua.run(docPc(questScript));
  lua.run(docPc(deathScript));
  lua.call('OnDeath',[]);
  if(stage!==40||!message)throw Error('Changed death callback');
  return {spawnScript,deathScript,teamScript,questScript,tpl,map,level,series,
    sourceXY:[spawn.get(5)*32,spawn.get(6)*32],name:tcvn(row.Name).trim(),res:row.NpcResType,camp:Number(row.Camp),
    stats,skills:[1,2,3,4].map(i=>({id:Number(row['Skill'+i]),level:Math.trunc(npcData(row,series,level,'Level'+i))})),
    reviveFrames:Number(row.ReviveFrame),drop:{treasure:Number(row.Treasure),file:row.DropRateFile},
    task:1003,before:30,after:40,message};
}
if(process.argv.includes('--sinh')){
 fs.writeFileSync(path.join(WEB,'backend/src/tieu-ky-nhi.json'),JSON.stringify(sourceTieuKyNhi()));
}
