import fs from 'node:fs';
import path from 'node:path';
import {Lua} from './lua.mjs';
import {docPc,tcvn,WEB} from './lib.mjs';

const npcScript='script/中原北区/朱仙镇/npc/朱仙镇_云儿对话.lua';
const questScript='script/task/newtask/master/xiepai/maintask.lua';

export function sourceVanNhi() {
  const dialogs=[];
  for(const sex of [0,1]) {
    for(const stage of [0,10,20]) {
      const lua=new Lua();
      let dialog;
      lua.G.set('Include',{js:()=>{}});
      lua.G.set('GetTask',{js:()=>stage});
      lua.G.set('nt_getCamp',{js:()=>2});
      lua.G.set('GetSex',{js:()=>sex});
      lua.G.set('Talk',{js:(count,next,...lines)=>{
        if(count!==lines.length)throw Error('Talk count mismatch');
        dialog={sex,stage,lines:lines.map(tcvn),next:next||null};
      }});
      lua.G.set('Say',{js:(text,count)=>{
        if(count!==0)throw Error('Unexpected options');
        dialog={sex,stage,lines:[tcvn(text)],next:null};
      }});
      lua.run(docPc(questScript));
      lua.run(docPc(npcScript));
      lua.call('main',[]);
      if(!dialog)throw Error('Missing Van Nhi dialogue');
      dialogs.push(dialog);
    }
  }
  const lua=new Lua();
  let task=1003,after=10,removed;
  lua.G.set('Include',{js:()=>{}});
  lua.G.set('nt_setTask',{js:(id,value)=>{task=id;after=value;}});
  lua.G.set('DelItem',{js:id=>{removed='qk:'+id;}});
  lua.run(docPc(questScript));
  lua.call('task_level20_01',[]);
  return {npcScript,questScript,map:100,dialogs,handoff:{task,before:10,after,remove:removed}};
}

if(process.argv.includes('--sinh')) {
  fs.writeFileSync(path.join(WEB,'backend/src/van-nhi.json'),JSON.stringify(sourceVanNhi()));
  console.log('Sinh thoại Vân Nhi từ Lua server1');
}
