// Hạn mã quà: dòng ma_qua_ct là nguồn duy nhất; het=0 là "không hết hạn", không được hồi sinh hạn từ ma_qua.ngay.
import assert from 'node:assert/strict';
import {hetHan} from '../src/api/maqua.js';

const luc='2026-11-01 00:00:00',DAY=864e5,tao=Date.parse('2026-11-01T00:00:00Z');
// Mã cũ chưa có dòng mở rộng: tính từ ngày tạo + số ngày; ngày 0 là không hạn.
assert.equal(hetHan({ngay:'7',luc},null),tao+7*DAY);
assert.equal(hetHan({ngay:'0',luc},null),0);
assert.equal(hetHan({ngay:'7',luc},undefined),tao+7*DAY);
// Có dòng mở rộng: het>0 là hạn tuyệt đối.
assert.equal(hetHan({ngay:'7',luc},{het:123456}),123456);
// Admin bỏ hạn (het=0, ngay cũ còn >0) hoặc tạo không hạn: KHÔNG hết hạn.
assert.equal(hetHan({ngay:'7',luc},{het:0}),0);
assert.equal(hetHan({ngay:'30',luc},{het:null}),0);
assert.equal(hetHan({ngay:'30',luc},{het:'0'}),0);
console.log('PASS ma-qua-het: dòng mở rộng là nguồn duy nhất, het=0 là không hết hạn');

// Luồng quản trị thật: tạo mã có hạn (ngay>0), bỏ hạn, tắt rồi mở lại: hạn phải còn là 0 và mã còn mở (không bị ghi lại hạn suy từ ma_qua.ngay).
{
  const {strictDB}=await import('./economy-test-db.mjs');
  const {maQuaAdmin}=await import('../src/api/maqua.js');
  const db=strictDB(),c={env:{DB:db},nd:{ten:'admin'}},nk=async()=>{};
  const goi=async body=>{const r=await maQuaAdmin(c,body,nk);return {status:r.status,data:await r.json()};};
  const tao=await goi({viec:'tao',ma:'HETHAN7',tien:1000,toiDa:5,ngay:7,mon:[]});
  assert.equal(tao.status,200,JSON.stringify(tao.data));
  assert.ok((await goi({viec:'lay',ma:'HETHAN7'})).data.het>0,'mã tạo có hạn phải có het>0');
  assert.equal((await goi({viec:'sua',ma:'HETHAN7',tien:1000,toiDa:5,ngay:0,mon:[]})).status,200);
  for(const buoc of ['tat','mo']) {
    assert.equal((await goi({viec:buoc,ma:'HETHAN7'})).status,200);
    assert.equal((await goi({viec:'lay',ma:'HETHAN7'})).data.het,0,'het phải còn 0 sau '+buoc);
  }
  const ds=(await goi({viec:'ds'})).data.ds.find(x=>x.ma==='HETHAN7');
  assert.equal(ds.het,0);assert.equal(ds.tt,'mo');
  db.sqlite.close();
  console.log('PASS ma-qua-het: bỏ hạn rồi tắt/mở qua maQuaAdmin giữ het=0 và trạng thái mở');
}
