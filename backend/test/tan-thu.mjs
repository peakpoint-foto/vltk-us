import assert from 'node:assert/strict';
import {taoVuKhiTanThu,loaiChoPhai,VU_KHI,DONG_XANH} from '../src/tan-thu.js';
import IX from '../src/tb-index.json' with {type:'json'};
for(const id of Object.keys(VU_KHI))for(let he=0;he<5;he++){
  const w=taoVuKhiTanThu(id,he);
  assert.ok(IX.mon[VU_KHI[id][0]].some(([n,lv])=>n===VU_KHI[id][1]&&lv===1),id);
  assert.equal(w.d.length,DONG_XANH,id+' đủ 6 dòng');assert.equal(new Set(w.d.map(x=>x[0])).size,DONG_XANH);
  for(const [k,v] of w.d){const rs=IX.rows.filter(r=>r[0]===k);const mn=Math.min(...rs.map(r=>r[4])),mx=Math.max(...rs.map(r=>r[5]));assert.ok(v>=mn&&v<=mx);}
}
// giá trị đúng 30% khoảng của dòng cấp thấp nhất
const w=taoVuKhiTanThu('kiem',0,()=>0);const r=IX.rows.filter(x=>x[0]===w.d[0][0]).sort((a,b)=>a[3]-b[3])[0];
assert.equal(w.d[0][1],Math.round(r[4]+(r[5]-r[4])*0.3));
assert.deepEqual(loaiChoPhai(2),['phiTieu','tuTien','phiDao']);assert.deepEqual(loaiChoPhai(-1),['kiem','dao','con']);
console.log('tan-thu ok');
