import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../../src/game/main.js',import.meta.url),'utf8'),start=source.indexOf('function choLam('),end=source.indexOf('\nfunction ',start+1);
assert.ok(start>=0&&end>start);const fn=source.slice(start,end);
let passed=0,failed=0;
for(const state of ['hero','world','slot'])for(const outcome of ['response','error']){
  const name=`market ${outcome} ignores changed ${state}`,applied=[],messages=[];let resolve,reject;
  const c=vm.createContext({hero:{name:'A',slot:0},world:{id:1},Net:{cho:()=>new Promise((a,b)=>{resolve=a;reject=b;})},applyServer:value=>applied.push(value),P:{hud:{msg:text=>messages.push(text)}}});vm.runInContext(fn,c);
  try{const pending=c.choLam({viec:'dinhGia',u:1,gia:100});if(state==='slot')c.hero.slot=1;else c[state]={name:'B',slot:1};if(outcome==='response')resolve({nv:{name:'A'},msg:'Old success'});else reject(Error('Old failure'));assert.equal(await pending,null);assert.equal(applied.length,0);assert.equal(messages.length,0);passed++;console.log('PASS '+name);}catch(e){failed++;console.error('FAIL '+name,e.stack);}
}
console.log(`${passed} market controller owner checks passed; ${failed} failed`);process.exitCode=failed?1:0;
