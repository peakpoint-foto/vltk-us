import fs from 'node:fs';
import path from 'node:path';
import {Lua} from './lua.mjs';
import {docPc,tcvn,WEB} from './lib.mjs';

export function sourceThaiCongCong(){
  const source='script/task/newtask/master/xiepai/路人_蔡公公.lua';
  const quest='script/task/newtask/master/xiepai/maintask.lua';
  const dialogs=[];
  for(const stage of [0,10,20,30,40,50]){
    const lua=new Lua();
    let dialog;
    lua.G.set('Include',{js:()=>{}});
    lua.G.set('GetTask',{js:()=>stage});
    lua.G.set('Talk',{js:(count,next,...lines)=>{
      if(count!==lines.length)throw Error('Talk count mismatch');
      dialog={stage,lines:lines.map(tcvn),next:next||null};
    }});
    lua.G.set('Say',{js:(text,count)=>{
      if(count!==0)throw Error('Unexpected options');
      dialog={stage,lines:[tcvn(text)],next:null};
    }});
    lua.run(docPc(quest));
    lua.run(docPc(source));
    lua.call('main',[]);
    dialogs.push(dialog);
  }
  const callbacks={};
  for(const [name,before] of [['task_level20_03',20],['task_level20_06',40]]){
    const lua=new Lua();
    let after=before,message=null;
    lua.G.set('Include',{js:()=>{}});
    lua.G.set('nt_setTask',{js:(task,value)=>{if(task!==1003)throw Error('Wrong task');after=value;}});
    lua.G.set('Msg2Player',{js:text=>{message=tcvn(text);}});
    lua.run(docPc(quest));
    lua.call(name,[]);
    callbacks[name]={after,message};
  }
  return {source,quest,map:176,tpl:714,sourceXY:[1628*32,3209*32],dialogs,callbacks};
}
if(process.argv.includes('--sinh')){
 fs.writeFileSync(path.join(WEB,'backend/src/thai-cong-cong.json'),JSON.stringify(sourceThaiCongCong()));
}
