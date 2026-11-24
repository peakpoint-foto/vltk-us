// Trang weekly: pending trong sessionStorage hỏng phải khóa (fail closed), không xóa và không sinh requestId mới
// (requestId mới có thể cộng dấu / trừ vật tư trùng với lần gửi đã tới máy chủ).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../../src/weekly-page.js',import.meta.url),'utf8');
const KEY='weekly:r:1';

async function chay(stored) {
  const el=()=>({replaceChildren(){},handlers:{},addEventListener(type,fn){this.handlers[type]=fn;},dataset:{},value:'',textContent:'',disabled:false});
  const select=el(),button=Object.assign(el(),{dataset:{action:'claim-npc'}});
  const els={'weekly-character':select,'weekly-progress':el(),'weekly-detail':el(),'weekly-status':el()};
  const luu=stored===undefined?{}:{[KEY]:stored};
  const nhatKy=[];const fetches=[];
  const ctx={document:{getElementById:id=>els[id],querySelectorAll:()=>[button]},Option:class{constructor(t,v){this.text=t;this.value=v;}},
    sessionStorage:{getItem:k=>luu[k]??null,setItem(k,v){nhatKy.push(['set',k]);luu[k]=v;},removeItem(k){nhatKy.push(['remove',k]);delete luu[k];}},
    crypto:{randomUUID:()=>'uuid-moi'},
    fetch:async(url,init={})=>{fetches.push(init.method||'GET');
      return {ok:true,status:200,json:async()=>({realm:'r',accountId:1,week:1,total:0,complete:false,killMarks:0,npcMarks:0,pveMarks:0,availableKills:0,pveRuns:[],
        characters:[{id:1,name:'a',meat:5,slot:0}]})};}};
  vm.runInNewContext(source,ctx);
  await new Promise(r=>setTimeout(r,20));
  return {select,button,status:els['weekly-status'],nhatKy,fetches,luu};
}

// Không có pending: dùng bình thường.
{
  const t=await chay(undefined);
  assert.equal(t.button.disabled,false);assert.equal(t.select.disabled,false);
}
// Pending hợp lệ: chỉ gửi lại đúng thao tác cũ, khóa chọn nhân vật.
{
  const t=await chay(JSON.stringify({o:0,characterId:1,action:'claim-npc',requestId:'abc',ambiguous:true}));
  assert.equal(t.button.disabled,false);assert.equal(t.select.disabled,true);
  assert.match(t.status.textContent,/đang chờ xác nhận/);
}
// Pending hỏng hoặc sai cấu trúc: khóa mọi nút, giữ nguyên dữ liệu, không gửi gì, không ghi/xóa storage.
for(const hong of ['{bad','null','[]','"x"','{"requestId":1,"action":"claim-npc","characterId":1}','{"requestId":"a","action":"claim-npc","characterId":"1"}','{"requestId":"a","characterId":1}']) {
  const t=await chay(hong);
  assert.equal(t.button.disabled,true,'nút phải khóa: '+hong);assert.equal(t.select.disabled,true,'ô chọn phải khóa: '+hong);
  assert.equal(t.luu[KEY],hong,'giữ nguyên pending: '+hong);assert.deepEqual(t.nhatKy,[],'không ghi/xóa storage: '+hong);
  await t.button.handlers.click();
  assert.deepEqual(t.fetches,['GET'],'bấm khi bị khóa không được gửi yêu cầu: '+hong);
  assert.deepEqual(t.nhatKy,[],'bấm khi bị khóa không được đổi storage: '+hong);
}
console.log('PASS weekly-page pending hỏng khóa fail-closed, giữ nguyên và không gửi yêu cầu mới');
