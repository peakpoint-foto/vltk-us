// Ủy thác + Bạch Câu Hoàn (17/11/2026). node --import ./backend/test/register.mjs backend/test/uy-thac.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {UT,BAI_UY_THAC,laBaiUyThac,ghiMau,danhDau,tocBai,gioConLai,chot,chayMo} from '../src/uy-thac.js';
import {dungVatPham,coTheBan} from '../src/vat-dung.js';
import {docCongTac,dangMo,datCongTac,dsCongTac} from '../src/congtac.js';
import {svInfo} from '../src/util.js';
let n=0;const pass=m=>{n++;console.log('PASS',m);};
const T0=Date.UTC(2026,10,17,5,0,0); // 12:00 giờ VN
const mkRnd=(seed=7)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const hero=(o={})=>({lvl:30,exp:0,gold:0,bag:[],srv:{},auto:{nhat:{kieu:'tu',on:1,tien:1,thuoc:1,trang:1,dong:1}},...o});
// bãi luyện công = 38 bãi chính/phụ của travel-catalog
assert.equal(BAI_UY_THAC.size,38);assert.ok(laBaiUyThac(2)&&laBaiUyThac('341'));assert.ok(!laBaiUyThac(53)&&!laBaiUyThac(1)&&!laBaiUyThac(337));
pass('38 bãi luyện công; thành, Ba Lăng, thuyền không tính');
assert.deepEqual({v:UT.vangGiay,t:UT.tiLe,g:UT.gioNgay,f:UT.gioMienPhi,b:UT.gioMoiBch,k:UT.killMoiLuot,n:UT.killNgay},{v:90,t:0.3,g:6,f:2,b:4,k:2000,n:4000});
const lu=svInfo({}).luat.uyThac;assert.equal(lu.vangGiay,90);assert.equal(lu.tiLe,0.3);assert.equal(lu.gioNgay,6);
pass('luật gửi client: vắng 90 s, 30 %, 6 giờ/ngày, 2 000 kill/lượt, 4 000 kill/ngày');

// ĐO tốc độ: chỉ khi tự đánh, ở bãi luyện công, nhịp liên tục, không tăng ích
{const h=hero();
 ghiMau(h,{zone:2,giay:10,kills:5,auto:false});ghiMau(h,{zone:53,giay:10,kills:5,auto:true});ghiMau(h,{zone:2,giay:10,kills:5,auto:true,tangIch:true});ghiMau(h,{zone:2,giay:60,kills:50,auto:true});
 assert.equal(h.srv.ut,undefined);
 for(let i=0;i<10;i++)ghiMau(h,{zone:2,giay:10,kills:8,auto:true});
 assert.deepEqual(h.srv.ut.toc['2'],[80,100]);
 assert.equal(tocBai(h,2).toc,0.8);
 pass('đo: bỏ nhịp không tự đánh / ngoài bãi / có tăng ích / nghỉ giữa chừng');}
// Chưa đo đúng bãi → null (không lấy bãi khác thay thế)
{const h=hero();assert.equal(tocBai(h,2),null);
 for(let i=0;i<10;i++)ghiMau(h,{zone:2,giay:10,kills:8,auto:true});    // bãi 2 (cấp thấp)
 for(let i=0;i<10;i++)ghiMau(h,{zone:341,giay:10,kills:12,auto:true}); // bãi 341 (cấp cao)
 assert.equal(tocBai(h,3),null,'chưa đo bãi 3 thì không lấy mẫu bãi khác');
 assert.equal(tocBai(h,2).toc,0.8);assert.equal(tocBai(h,341).toc,1.2);
 ghiMau(h,{zone:7,giay:10,kills:1,auto:true});assert.equal(tocBai(h,7),null,'mẫu quá ít chưa tính là đã đo');
 pass('tốc độ chỉ dùng mẫu đúng bãi; chưa đo bãi đó → null');}
// Trần tốc độ đo
{const h=hero();for(let i=0;i<10;i++)ghiMau(h,{zone:2,giay:10,kills:900,auto:true});assert.equal(tocBai(h,2).toc,UT.tocToiDa);pass('trần tốc độ đo');}

// CHỐT: không ủy thác khi chưa vắng đủ / không tự đánh / đã chốt
const dung=(zone=2,kills=8)=>{const h=hero();for(let i=0;i<10;i++)ghiMau(h,{zone,giay:10,kills,auto:true});return h;};
{const h=dung();danhDau(h,{bay:T0,zone:2,auto:true});
 assert.equal(chot(h,{now:T0+89e3}),null);
 const r=chot(h,{now:T0+3600e3,rnd:mkRnd()});assert.ok(r&&r.giay>0);
 assert.equal(chot(h,{now:T0+7200e3}),null,'biên nhận một lần');
 const h2=dung();danhDau(h2,{bay:T0,zone:2,auto:false});assert.equal(chot(h2,{now:T0+3600e3}),null);
 const h3=dung();danhDau(h3,{bay:T0,zone:53,auto:true});assert.equal(chot(h3,{now:T0+3600e3}),null);
 pass('chốt: vắng ≥ 90 s + đang tự đánh ở bãi luyện công; chỉ một biên nhận');}
// Giờ: 2 giờ miễn phí, vắng 10 giờ không BCH chỉ được 2 giờ
{const h=dung();danhDau(h,{bay:T0,zone:2,auto:true});
 const r=chot(h,{now:T0+10*3600e3,rnd:mkRnd()});
 assert.equal(r.giay,2*3600);assert.equal(r.thieuBch,1);assert.equal(r.bch,0);assert.equal(r.conGiay,0);
 assert.equal(r.quai,Math.floor(0.8*2*3600*UT.tiLe));
 assert.ok(r.kn>0&&r.tien>=0);assert.equal(h.srv.ut.fr,2*3600);
 // cùng ngày vắng tiếp: hết giờ, không BCH
 danhDau(h,{bay:T0+11*3600e3,zone:2,auto:true});const r2=chot(h,{now:T0+11*3600e3+1800e3});assert.equal(r2.giay,0);assert.equal(r2.thieuBch,1);
 // sang ngày mới (0 giờ VN): lại 2 giờ
 danhDau(h,{bay:T0+13*3600e3,zone:2,auto:true});const r3=chot(h,{now:T0+14*3600e3,rnd:mkRnd()});assert.equal(r3.giay,3600);
 pass('2 giờ miễn phí/ngày; hết giờ báo thiếu Bạch Câu Hoàn; 0 giờ VN tính lại');}
// BCH chỉ cộng giờ, tối đa 6 giờ/ngày, giờ dư giữ qua ngày
{const h=dung(2,3);h.bag=[{u:1,k:'ms:1157',n:3}];
 const v=dungVatPham(h,{u:1,k:'ms:1157',n:3},{},T0);assert.equal(v.bot,1);assert.equal(h.bch,4*3600);dungVatPham(h,{u:1,k:'ms:1157',n:2},{},T0);assert.equal(h.bch,8*3600);
 danhDau(h,{bay:T0,zone:2,auto:true});
 const r=chot(h,{now:T0+20*3600e3,rnd:mkRnd()});
 assert.equal(r.giay,6*3600,'tối đa 6 giờ/ngày');assert.equal(h.bch,(8-4)*3600,'2 giờ miễn phí dùng trước, BCH trừ 4 giờ');assert.equal(r.bch,4*3600);
 assert.equal(r.quai,Math.floor(0.3*21600*UT.tiLe),'BCH không đổi tỉ lệ');
 assert.equal(coTheBan('ms:1157'),true);
 pass('Bạch Câu Hoàn: +4 giờ/viên, dùng sau 2 giờ miễn phí, trần 6 giờ/ngày, giờ dư giữ lại; mở bán lại');}
// Không đo được → báo lý do, không trừ giờ
{const h=hero();danhDau(h,{bay:T0,zone:2,auto:true});const r=chot(h,{now:T0+3600e3});assert.equal(r.khongDo,1);assert.equal(r.giay,0);assert.equal(gioConLai(h,T0).fr,0);pass('chưa đo bãi nào → không ủy thác, báo lý do, không trừ giờ');}
// Thưởng: exp lên cấp, tiền, đồ theo thẻ Nhặt đồ
{const rnd=mkRnd(11);const h=dung();h.lvl=30;const R=chayMo(h,2,3000,3600,rnd);
 assert.equal(R.quai,3000);assert.equal(R.ta,Math.floor(3000/50)-Math.floor(3000/250));assert.equal(R.trum,12);
 assert.ok(R.kn>0&&h.exp>=0);assert.ok(h.lvl>=30);assert.ok(R.tien>0&&h.gold>=R.tien);
 const so=h.bag.length;assert.ok(R.giuN>=0);
 const h2=dung();h2.auto.nhat.tien=0;h2.auto.nhat.trang=0;const R2=chayMo(h2,2,2000,3600,mkRnd(11));assert.equal(R2.tien,0);assert.equal(h2.gold,R2.banTien);
 pass(`thưởng: ${R.quai} quái, +${R.kn} kn (lên ${R.len} cấp), +${R.tien} tiền, giữ ${R.giuN} món; tắt nhặt tiền thì không có tiền rơi`);}
// Túi đầy → bán
{const h=dung();h.bag=Array.from({length:60},(_,i)=>({u:1000000+i,k:'ms:71',n:1}));
 const R=chayMo(h,2,5000,3600,mkRnd(5));assert.equal(R.giuN,0);assert.equal(h.gold,R.tien+R.banTien);pass(`túi đầy: ${R.day} món bán được ${R.banTien} lượng, không mất đồ`);}
// Hiệu năng: 12 giờ ở tốc độ tối đa
{const t=performance.now();const h=dung();const R=chayMo(h,2,Math.floor(UT.tocToiDa*12*3600*UT.tiLe),12*3600,mkRnd(3));const ms=performance.now()-t;assert.ok(ms<5000,`${ms} ms`);pass(`12 giờ ở trần tốc độ: ${R.quai} quái trong ${Math.round(ms)} ms`);}
// Công tắc mặc định TẮT; nhip.js dùng; route
{const kv=new Map();const env={DB:null};
 assert.equal(readFileSync(new URL('../src/congtac.js',import.meta.url),'utf8').includes('MAC_DINH_TAT'),true);
 const nhip=readFileSync(new URL('../src/api/nhip.js',import.meta.url),'utf8');assert.match(nhip,/dangMo\(env, "uy-thac"\)/);assert.match(nhip,/uyThac: utKq/);
 pass('công tắc "uy-thac" mặc định tắt, nhip.js chốt + gửi uyThac');}
console.log(`\n${n} PASS`);
