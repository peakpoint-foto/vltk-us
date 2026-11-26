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
