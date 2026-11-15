import assert from 'node:assert/strict';
import {Lua} from '../../tools/chuan-hoa/lua.mjs';
import {docJson,docPc} from '../../tools/chuan-hoa/lib.mjs';
import {sourceTieuKyNhi} from '../../tools/chuan-hoa/tieu-ky-nhi.mjs';

const data=sourceTieuKyNhi();
assert.deepEqual(docJson('backend/src/tieu-ky-nhi.json'),data);
assert.equal(data.tpl,722);
assert.equal(data.map,90);
assert.equal(data.level,30);
assert.equal(docJson('assets/data/maplist.json').maps[90].autoLevel[0],35);
assert.equal(data.stats.life,5000);
assert.equal(data.stats.exp,0);
assert.deepEqual(data.drop,{treasure:0,file:''});
function death(stages,team){
 const lua=new Lua();
 const output=[...stages],messages=stages.map(()=>[]);
 lua.G.set('Include',{js:()=>{}});
 lua.G.set('PlayerIndex',1);
 const player=()=>lua.G.get('PlayerIndex')-1;
 lua.G.set('GetTeamSize',{js:()=>team?stages.length:0});
 lua.G.set('GetTeamMember',{js:i=>i});
 lua.G.set('GetTask',{js:id=>{assert.equal(id,1003);return output[player()];}});
 lua.G.set('nt_setTask',{js:(id,value)=>{assert.equal(id,1003);output[player()]=value;}});
 lua.G.set('Msg2Player',{js:text=>messages[player()].push(text)});
 for(const name of ['AddOwnExp','AddItem','AddEventItem','Add120SkillExp'])lua.G.set(name,{js:()=>{throw Error('Unexpected physical reward '+name);}});
 lua.run(docPc(data.teamScript));
 lua.run(docPc(data.questScript));
 lua.run(docPc(data.deathScript));
 lua.call('OnDeath',[]);
 assert.equal(lua.G.get('PlayerIndex'),1);
 return {output,counts:messages.map(m=>m.length)};
}
assert.deepEqual(death([30],false),{output:[40],counts:[1]});
assert.deepEqual(death([20],false),{output:[20],counts:[0]});
assert.deepEqual(death([30,30,20,40],true),{output:[40,40,20,40],counts:[1,1,0,0]});
assert.deepEqual(death([20,30],true),{output:[20,40],counts:[0,1]});
console.log('OK TiểuKỳNhi nativelevel30vsmap35/5000HP/noordinarydrop/teamstagecredit/noinventphysicalreward');
