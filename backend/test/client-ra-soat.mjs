import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {TravelQueue,thanHanhAction} from '../../src/game/travel-queue.js';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const stream='d4a67eae-098a-4302-a53a-0315f3ba0565';
const rows=new Map(),storage={getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v)};
const opened={drinks:{v:2,cid:17,stream,acks:{[stream]:0}},nv:{viTri:{z:53,x:7548,y:3966},srv:{travelEpoch:2}}};
const queue=()=>{const q=new TravelQueue(storage);assert.equal(q.open('ra-soat:0'),true);assert.equal(q.bind(opened),true);return q;};

// (a) S9-1: Thần Hành Phù — hàm thật actionOf (qua TravelQueue.prepare) phải nhận kind "thanhanh" kèm z,u như /api/travel
{
  const q=queue(),req=q.prepare({kind:'thanhanh',z:37,u:9},opened.nv);
  assert.deepEqual(req,{kind:'thanhanh',z:37,u:9,intent:{cid:17,stream,seq:1,from:53,epoch:2}},'gói gửi lên giữ z và u');
  const again=new TravelQueue(storage);assert.equal(again.open('ra-soat:0'),true);assert.deepEqual(again.pending,req,'gói thanhanh đọc lại được sau khi tải lại trang');
  for(const bad of [{kind:'thanhanh',u:9},{kind:'thanhanh',z:37},{kind:'thanhanh',z:0,u:9},{kind:'thanhanh',z:37,u:-1}]){rows.clear();assert.throws(()=>queue().prepare(bad,opened.nv),/không hợp lệ/,JSON.stringify(bad));}
  rows.clear();assert.throws(()=>queue().prepare({kind:'than-hanh',viec:'thanh',u:9},opened.nv),/không hợp lệ/,'kind cũ than-hanh server không có nhánh nên vẫn bị từ chối');
}
{
  assert.deepEqual(thanHanhAction({kind:'town',z:37},9),{kind:'thanhanh',z:37,u:9});
  assert.deepEqual(thanHanhAction({kind:'farm',z:319,c:1},9),{kind:'thanhanh',z:319,u:9,c:1},'bãi luyện công: giữ c như farm gốc, bỏ viec');
  assert.deepEqual(thanHanhAction({kind:'farm',z:319,c:0},9),{kind:'thanhanh',z:319,u:9,c:0});
  assert.deepEqual(thanHanhAction({kind:'return'},9),{kind:'return'},'chỉ farm/town được đổi');
  rows.clear();const q=queue(),req=q.prepare(thanHanhAction({kind:'farm',z:319,c:1},9),opened.nv);
  assert.equal(req.kind,'thanhanh');assert.equal(req.z,319);assert.equal(req.u,9);assert.equal(req.c,1);assert.ok(!('viec' in req));
  // khớp kiểm tra của server (backend/src/api/travel.js)
  const server=read('backend/src/api/travel.js');
  assert.match(server,/\['farm','town','return','phu','signup','thanhanh'\]\.includes\(kind\)/);
  assert.match(server,/\['farm','town','phu','thanhanh'\]\.includes\(kind\)&&\(!Number\.isSafeInteger\(body\.z\)/);
  assert.match(server,/\['phu','thanhanh'\]\.includes\(kind\)&&\(!Number\.isSafeInteger\(body\.u\)/);
}
const main=read('src/game/main.js');
assert.match(main,/const dichTh = \(a\) => \(thanHanh \? thanHanhAction\(a, thanHanh\.u\) : a\);/,'main.js dichTh phải dùng thanHanhAction');
assert.ok(!main.includes('"than-hanh"')&&!/kind:\s*"than-hanh"/.test(main),'main.js không còn gửi kind than-hanh');

// (c) S5b-5: api/tai-truoc không có route server -> client không gọi nữa
{
  const files=d=>readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?files(p):/\.js$/.test(f)?[p]:[];});
  for(const f of files(decodeURI(new URL('../src/',import.meta.url).pathname).replace(/^\/([A-Za-z]:)/,'$1')))assert.ok(!/tai-truoc/.test(readFileSync(f,'utf8')),'server không có route tai-truoc: '+f);
  assert.ok(!existsSync(new URL('../../src/game/tai-truoc.js',import.meta.url)),'tai-truoc.js phải bị xóa');
  assert.ok(!/tai-truoc|taiTruoc/.test(main),'main.js không còn gọi taiTruoc');
  for(const f of ['index.html','game.html'])if(existsSync(new URL('../../'+f,import.meta.url)))assert.ok(!/tai-truoc/.test(read(f)),f+' không tham chiếu tai-truoc');
  assert.match(main,/async function enterGame\(\) \{\n  LOADING\.start\(null, "Đang vào game…"\); LOADING\.giu = true;\n  try \{ await vaoGame\(\); \} finally \{ LOADING\.giu = false; LOADING\.end\(\); \}/,'Vào game giữ nguyên hành vi');
  assert.match(main,/function dangKySW\(\)[\s\S]*register\("src\/sw\.js"/,'vẫn đăng ký service worker');
}
// (d) Tống Kim / Báo lỗi: dữ liệu do máy chủ hoặc người chơi gửi phải ra dạng chữ, không thành thẻ HTML
{
  const PAYLOAD='<img src=x onerror=alert(1)>"&',ESCAPED='&lt;img src=x onerror=alert(1)&gt;&quot;&amp;';
  const mkEl=()=>({innerHTML:'',dataset:{},style:{},classList:{contains:()=>false,add(){},remove(){}},appendChild(){},remove(){},querySelector:()=>mkEl(),addEventListener(){},focus(){},getBoundingClientRect:()=>({top:0})});
  const keys=['document','innerWidth','innerHeight','navigator'],saved=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  let made=[];
  Object.defineProperty(globalThis,'document',{value:{body:{classList:{contains:()=>false},appendChild(){}},createElement:()=>{const e=mkEl();made.push(e);return e;}},configurable:true,writable:true});
  Object.defineProperty(globalThis,'innerWidth',{value:1,configurable:true,writable:true});
  Object.defineProperty(globalThis,'innerHeight',{value:1,configurable:true,writable:true});
  Object.defineProperty(globalThis,'navigator',{value:{userAgent:'UA'+PAYLOAD},configurable:true});
  try{
    const {TongKim}=await import('../../src/game/tongkim.js');
    const {moBaoLoi}=await import('../../src/game/baoloi.js');
    const t=Date.now();
    const self={p:{me:[0,0,0,0],chu:PAYLOAD,diem:[0,0]},el:null,cho:[],kk:[[t,PAYLOAD,PAYLOAD,1,5]],st:{bots:new Map(),binh:new Map(),phe:0,tran:false},api:{ten:()=>'me',qt:()=>true,fps:()=>60}};
    TongKim.ve.call(self);
    assert.ok(self.el.innerHTML.includes(ESCAPED),'chủ trận phải được escape');
    assert.ok(!self.el.innerHTML.includes('<img'),'không được còn thẻ img từ tên chủ trận / kill feed');
    self.p.chu='me';TongKim.ve.call(self);
    assert.ok(self.el.innerHTML.includes('máy bạn'),"chủ trận là chính mình vẫn hiện 'máy bạn'");
    made=[];
    moBaoLoi({hero:()=>({name:PAYLOAD,srv:{vt:{z:PAYLOAD,x:1,y:2}}}),world:()=>({zone:{n:PAYLOAD},player:{}})});
    const html=made[0].innerHTML;
    assert.ok(html.includes(ESCAPED),'báo lỗi phải escape tên / bãi');
    assert.ok(!html.includes('<img'),'báo lỗi không được chứa thẻ img chèn vào');
  }finally{
    for(const [k,d] of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}
  }
}
// HUD V5: dòng nhiệm vụ rỗng không được làm hỏng thẻ tiến độ.
{
  const {Hud}=await import('../../src/game/hud.js');
  let html='',cao=0;
  const hud={nvBang:{querySelector:()=>({set innerHTML(v){html=v;}})},_nvCao:()=>{cao++;}};
  Hud.prototype._nvV5.call(hud,[{ten:'g',muc:[{ten:'Thử',td:[1,4],trang:'lam',dong:[[['Tiến độ: '],['1/4']],[],[['Hôm nay 1/3']],[['Gặp NPC']]]}]}]);
  assert.equal(cao,1);assert.ok(html.includes('<b>1/4</b>')&&html.includes('width:25%'));assert.ok(html.includes('Gặp NPC'));
  assert.ok(!html.includes('Tiến độ: ')&&!html.includes('Hôm nay'));assert.ok(html.includes('<div></div>'));
}
// Lỗi tải dòng xanh không được giữ promise lỗi trong cache.
{
  const keys=['location','fetch'],saved=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  Object.defineProperty(globalThis,'location',{value:{hostname:'localhost'},configurable:true,writable:true});
  let calls=0,fail=true,status=200;
  Object.defineProperty(globalThis,'fetch',{value:async()=>{calls++;if(fail)throw new Error('mạng lỗi');if(status!==200)return {ok:false,status,json:async()=>({error:'tạm lỗi'})};return {ok:true,status:200,json:async()=>({rows:[{a:1}]})};},configurable:true,writable:true});
  try{
    const {DevTool}=await import('../../src/game/devtool.js');const dev={};
    await assert.rejects(DevTool.prototype.taiDx.call(dev),/mạng lỗi/);assert.equal(dev.dx,undefined);
    fail=false;status=503;calls=0;await assert.rejects(DevTool.prototype.taiDx.call(dev),/503/);
    assert.equal(dev.dx,undefined);assert.equal(calls,1);status=200;await DevTool.prototype.taiDx.call(dev);
    assert.deepEqual(dev.dx,{rows:[{a:1}]});assert.equal(calls,2);await DevTool.prototype.taiDx.call(dev);assert.equal(calls,2);
    const dev2={};fail=true;calls=0;const a=DevTool.prototype.taiDx.call(dev2),b=DevTool.prototype.taiDx.call(dev2);
    assert.equal(a,b);await assert.rejects(a,/mạng lỗi/);assert.equal(calls,1);
  }finally{for(const [k,d] of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}
}
console.log('PASS client-ra-soat');
