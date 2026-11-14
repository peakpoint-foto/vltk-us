import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sourceVanNhi} from '../../tools/chuan-hoa/van-nhi.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../src/van-nhi.json',import.meta.url)));
assert.deepEqual(data,sourceVanNhi());
assert.equal(data.map,100);
for(const sex of [0,1]){
 const open=data.dialogs.find(x=>x.stage===10&&x.sex===sex);
 assert.equal(open.next,'task_level20_01');
 assert.equal(open.lines.length,sex===0?10:8);
 const waiting=data.dialogs.find(x=>x.stage===20&&x.sex===sex);
 assert.equal(waiting.next,null);
 assert.ok(waiting.lines[0].includes('Thái Công'));
}
assert.deepEqual(data.handoff,{task:1003,before:10,after:20,remove:'qk:506'});
console.log('OK Vân Nhi 2giới thoại10/20, callbackxóathư vàđổitiếnđộ nguồn');
