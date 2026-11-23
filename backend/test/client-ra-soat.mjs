import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {TravelQueue,thanHanhAction,restorePending} from '../../src/game/travel-queue.js';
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
  assert.deepEqual(thanHanhAction({kind:'farm',z:319,c:1},9),{kind:'thanhanh',z:319,u:9},'bãi luyện công: bỏ c/viec');
  assert.deepEqual(thanHanhAction({kind:'return'},9),{kind:'return'},'chỉ farm/town được đổi');
  rows.clear();const q=queue(),req=q.prepare(thanHanhAction({kind:'farm',z:319,c:1},9),opened.nv);
  assert.equal(req.kind,'thanhanh');assert.equal(req.z,319);assert.equal(req.u,9);assert.ok(!('viec' in req)&&!('c' in req));
  // khớp kiểm tra của server (backend/src/api/travel.js)
  const server=read('backend/src/api/travel.js');
  assert.match(server,/\['farm','town','return','phu','signup','thanhanh'\]\.includes\(kind\)/);
  assert.match(server,/\['farm','town','phu','thanhanh'\]\.includes\(kind\)&&\(!Number\.isSafeInteger\(body\.z\)/);
  assert.match(server,/\['phu','thanhanh'\]\.includes\(kind\)&&\(!Number\.isSafeInteger\(body\.u\)/);
}
const main=read('src/game/main.js');
assert.match(main,/const dichTh = \(a\) => \(thanHanh \? thanHanhAction\(a, thanHanh\.u\) : a\);/,'main.js dichTh phải dùng thanHanhAction');
assert.ok(!main.includes('"than-hanh"')&&!/kind:\s*"than-hanh"/.test(main),'main.js không còn gửi kind than-hanh');

// (b) S5a-2 / S4-12: nhịp rớt mạng phải hoàn lại đủ hit / hao / ph như đường chuyển bãi
{
  const mk=()=>({kills:[],at:[],nhat:[],deaths:0,uong:new Map()});
  const w={hitLog:[[7,1,0]],hao:[1,0,2],luyenDem:new Map([[5,1]])};
  const phong={w,nhipD:new Map([[3,10]]),nhipSt:new Map([[4,[100,50]]])};
  const pending=mk();pending.kills.push(['late']);pending.at.push('late-at');pending.nhat.push('late-nhat');
  const extra={k:[[53,1,1]],chet:1,uong:[[11,2]],nhat:[[9,9]],hit:[[1,0,0],[2,0,1]],hao:[3,4,5],luyen:[[5,2],[6,1]],ph:{s:1,d:[[3,5],[8,7]],st:[[4,200,10],[9,1,2]]}};
  Object.defineProperty(extra,'at',{value:['at1']});
  restorePending(pending,extra,w,phong);
  assert.deepEqual(pending.kills,[[53,1,1],['late']]);assert.deepEqual(pending.at,['at1','late-at']);assert.deepEqual(pending.nhat,[[9,9],'late-nhat']);assert.equal(pending.deaths,1);
  assert.deepEqual([...pending.uong],[[11,2]],'uống (không batch) hoàn lại');
  assert.deepEqual(w.hitLog,[[1,0,0],[2,0,1],[7,1,0]],'hit hoàn lại đứng TRƯỚC đòn mới để kill gửi lại còn bằng chứng sát thương');
  assert.deepEqual(w.hao,[4,4,7]);assert.deepEqual([...w.luyenDem],[[5,3],[6,1]]);
  assert.deepEqual([...phong.nhipD],[[3,15],[8,7]],'sát thương Phong Hỏa gửi kèm nhịp hoàn lại');
  assert.deepEqual([...phong.nhipSt],[[4,[200,50]],[9,[1,2]]]);
  // uống theo gói bền (batch) tự giữ đến khi ACK: không cộng lại
  const batch=mk();batch.uong.batch=()=>[];restorePending(batch,{k:[],at:[],nhat:[],chet:0,uong:[[1,1]]},w,phong);assert.equal(batch.uong.size,0);
  // Phong Hỏa của bãi khác / không phải bãi Phong Hỏa: không đụng
  const khac={w:{},nhipD:new Map(),nhipSt:new Map()};restorePending(mk(),{k:[],at:[],nhat:[],chet:0,uong:[],ph:{d:[[1,1]]}},w,khac);assert.equal(khac.nhipD.size,0);
  restorePending(pending,null,w,phong);
}
assert.ok(!/pending\.kills\.unshift\(\.\.\.extra\.k\)/.test(main),'main.js không còn khối hoàn lại viết tay');
assert.equal((main.match(/restorePending\(pending,\s*extra,\s*w,\s*PhongHoa\)/g)||[]).length,2,'cả nhịp lẫn chuyển bãi dùng chung restorePending');
assert.ok(!main.includes('restoreTravelPending'));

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
console.log('PASS client-ra-soat');
