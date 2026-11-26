// Trang weekly: requestId của deliver/claim-kills do máy chủ cấp (lần thứ n của nguồn trong tuần), nên pending hỏng chỉ bị bỏ đi:
// không khóa, không sinh UUID, và lần gửi tiếp theo luôn dùng đúng id máy chủ đưa ra.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../../src/weekly-page.js',import.meta.url),'utf8');
const KEY='weekly:r:1';
const NEXT={claimKills:'w1-2026-11-09-k-1',deliver:'w1-2026-11-09-d-2'};

async function chay(stored,{action='deliver',postFail=null}={}) {
  const el=()=>({replaceChildren(){},handlers:{},addEventListener(type,fn){this.handlers[type]=fn;},dataset:{},value:'',textContent:'',disabled:false});
  const select=Object.assign(el(),{value:'1'}),button=Object.assign(el(),{dataset:{action}});
  const els={'weekly-character':select,'weekly-progress':el(),'weekly-detail':el(),'weekly-status':el()};
  const luu=stored===undefined?{}:{[KEY]:stored};
  const nhatKy=[],fetches=[],posts=[];
  const trangThai=()=>({realm:'r',accountId:1,week:'2026-11-09',total:0,complete:false,killMarks:2,npcMarks:4,pveMarks:0,availableKills:0,pveRuns:[],next:NEXT,
    characters:[{id:1,name:'a',meat:5,slot:0}]});
  const ctx={document:{getElementById:id=>els[id],querySelectorAll:()=>[button]},Option:class{constructor(t,v){this.text=t;this.value=v;}},
    sessionStorage:{getItem:k=>luu[k]??null,setItem(k,v){nhatKy.push(['set',k]);luu[k]=v;},removeItem(k){nhatKy.push(['remove',k]);delete luu[k];}},
    crypto:{randomUUID:()=>{throw Error('không được sinh UUID cho deliver/claim-kills');}},
    fetch:async(url,init={})=>{fetches.push(init.method||'GET');
      if(init.method==='POST'){
        const body=JSON.parse(init.body);posts.push(body);
        if(postFail)return {ok:false,status:409,json:async()=>({loi:postFail,ma:postFail})};
        return {ok:true,status:200,json:async()=>({...trangThai(),total:2,requestId:body.requestId,receipt:{runId:body.requestId}})};
      }
      return {ok:true,status:200,json:async()=>trangThai()};}};
  vm.runInNewContext(source,ctx);
  await new Promise(r=>setTimeout(r,20));
  return {select,button,status:els['weekly-status'],nhatKy,fetches,posts,luu};
}

// Không có pending: dùng bình thường, id gửi là id máy chủ cấp cho đúng nguồn.
for(const [action,id] of [['deliver',NEXT.deliver],['claim-kills',NEXT.claimKills]]) {
  const t=await chay(undefined,{action});
  assert.equal(t.button.disabled,false);assert.equal(t.select.disabled,false);
  await t.button.handlers.click();
  assert.deepEqual(t.posts.map(p=>p.requestId),[id],'id gửi phải là id máy chủ cấp: '+action);
}
// Pending hợp lệ: chỉ gửi lại đúng thao tác cũ, khóa chọn nhân vật.
{
  const t=await chay(JSON.stringify({o:0,characterId:1,action:'deliver',requestId:'abc',ambiguous:true}));
  assert.equal(t.button.disabled,false);assert.equal(t.select.disabled,true);
  assert.match(t.status.textContent,/đang chờ xác nhận/);
  await t.button.handlers.click();
  assert.deepEqual(t.posts.map(p=>p.requestId),['abc'],'pending hợp lệ phải gửi lại nguyên id');
}
// Pending hỏng hoặc sai cấu trúc: bị bỏ đi, không khóa; lần gửi sau dùng id máy chủ, không bao giờ là UUID.
for(const hong of ['{bad','null','[]','"x"','{"requestId":1,"action":"deliver","characterId":1}','{"requestId":"a","action":"deliver","characterId":"1"}','{"requestId":"a","characterId":1}']) {
  const t=await chay(hong);
  assert.equal(t.button.disabled,false,'nút không được khóa: '+hong);assert.equal(t.select.disabled,false,'ô chọn không được khóa: '+hong);
  assert.equal(t.luu[KEY],undefined,'pending hỏng phải bị bỏ: '+hong);assert.deepEqual(t.nhatKy,[['remove',KEY]]);
  await t.button.handlers.click();
  assert.deepEqual(t.posts.map(p=>p.requestId),[NEXT.deliver],'id gửi phải là id máy chủ cấp: '+hong);
}
// Máy chủ từ chối id cũ (weekly-request-id): pending bị xóa, trạng thái được tải lại, không tự gửi lại.
{
  const t=await chay(JSON.stringify({o:0,characterId:1,action:'deliver',requestId:'w1-2026-11-09-d-1',ambiguous:true}),{postFail:'weekly-request-id'});
  await t.button.handlers.click();
  assert.equal(t.luu[KEY],undefined);assert.equal(t.posts.length,1);
  assert.deepEqual(t.fetches,['GET','POST','GET'],'phải tải lại trạng thái sau khi bị từ chối');
  assert.equal(t.select.disabled,false);
}
console.log('PASS weekly-page: id tất định từ máy chủ, pending hỏng bị bỏ (không khóa, không UUID), id cũ bị từ chối thì tải lại');
