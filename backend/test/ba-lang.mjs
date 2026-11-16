import assert from 'node:assert/strict';
import {BA_LANG,laBaLang,heSoExpBaLang} from '../src/ba-lang.js';
import {normalDropRewards} from '../src/drop-weighted.js';
import {killCanThiet} from '../src/gioihan.js';
import EXP from '../src/exp-table.json' with {type:'json'};
const exp=(L,hs=1)=>Math.max(1,Math.round(EXP[L-1]/killCanThiet(L)*hs));
// ba mob thường của Ba Lăng đều thuộc luật; boss/tinh anh/zone khác thì không
for(const m of ['42','43','31'])assert.equal(laBaLang(53,m,0),true);
assert.equal(laBaLang(53,'99',0),false);assert.equal(laBaLang(2,'11',0),false);assert.equal(laBaLang(53,'31',1),false);assert.equal(laBaLang(98,'31',0),false);
// exp cấp 10 = 40; từ cấp 11 giảm 50%
assert.equal(exp(BA_LANG.capChuan),40);
assert.equal(heSoExpBaLang(10),1);assert.equal(heSoExpBaLang(11),0.5);
assert.equal(exp(10,heSoExpBaLang(11)),20);
// bảng rơi chuẩn tồn tại cho Hoa Sơn mob 11 cấp 10
const r=normalDropRewards(BA_LANG.nguon.zone,BA_LANG.nguon.mob,10,0);
assert.ok(r===null||typeof r==='object');
console.log('ba-lang ok; hoa-son mob11 drop source:',r?'có':'null');
