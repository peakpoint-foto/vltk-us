// KHO ĐỒ DO MÁY CHỦ GIỮ (11/11/2026, quyết định Q&A "client → máy chủ"): rương chứa đồ, rương mở rộng, túi tử mẫu, tiền rương,
// khoá + mật mã rương, tách chồng, sắp xếp, về thành tự động. Trước đó 21/30 act của client không có ở máy chủ và các trường
// ruong/ruongPhu/tuiTM/ruongMo/coMk/khoa/xoaMk do client tự khai (PUT /api/nv lưu nguyên) — xem docs/KIEM-PHAT-HANH/10-*.md.
// Mỗi hàm xử lý nhận ngữ cảnh {env, nd, slot, hero, bag, equip, body} và trả { msg, them? } hoặc { loi: "…" } (HTTP 409).
// Mật mã và bộ đếm sai được ghép vào cùng batch CAS nhân vật bởi doVat.
import { dat, chuanO, xepLai, kichO, chongDuoc, W, H } from "./luoi.js";
import { uMoi } from "./tui.js";
import { chanNT } from './nguyentu.js';

export const RUONG_MO_GIA = [50, 100, 200];          // Xu cho rương mở rộng thứ 1/2/3 (luật web — client luat().ruong.moRong)
export const LUONG_MOT_XU = 5000000;                  // Tiền trang: ngân lượng đổi 1 Xu (luat().tienTrang.luongMotXu)
export const TIEN_RUONG_TOI_DA = 2000000000;
export const SAI_TOI_DA = 5, KHOA_PHUT = 15;          // nhập sai mật mã ≥ 5 lần: khoá thử 15 phút
const RE_MK = /^\d{1,9}$/;
export const mkHopLe = (s) => typeof s === "string" && RE_MK.test(s) && Number(s) !== 0;

// ---- băm mật mã rương (PBKDF2-SHA256, muối riêng từng nhân vật) ----
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function bam(mk, muoi) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(mk), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(muoi), iterations: 50000 }, k, 256));
}
const muoiMoi = () => hex(crypto.getRandomValues(new Uint8Array(12)));
const docMk = (env, nd, slot) => env.DB.prepare("SELECT muoi, bam, sai, cho_den FROM ruong_mk WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
// Snapshot guard also detects password changes by writers outside this handler.
function capNhatMk(c,r,set,args){
  const raw=c.env.DB.raw;
  c.sql.push(raw.prepare(`UPDATE ruong_mk SET ${set} WHERE user_id = ? AND slot = ? AND muoi IS ? AND bam IS ? AND sai IS ? AND cho_den IS ?`)
    .bind(...args,c.nd.id,c.slot,r.muoi,r.bam,r.sai,r.cho_den),chanNT(raw));
}
// Wrong attempts must be committed even though the operation returns 409.
// The caller commits these commands with the unchanged character CAS.
async function kiemMk(c, mk) {
  const r = await docMk(c.env, c.nd, c.slot);
  if (!r || !r.muoi || !r.bam) return { loi: 'Dữ liệu mật mã rương cần đối soát — rương được giữ khóa' };
  const now = Date.now();
  if (Number(r.cho_den) > now) return { loi: `Nhập sai quá nhiều lần — thử lại sau ${Math.ceil((r.cho_den - now) / 60000)} phút` };
  if (mkHopLe(String(mk??'')) && (await bam(String(mk), r.muoi)) === r.bam) return { ok: 1, row:r };
  const sai = (Number(r.sai) || 0) + 1, cho = sai >= SAI_TOI_DA ? now + KHOA_PHUT * 60000 : 0;
  capNhatMk(c,r,'sai = ?, cho_den = ?',[cho ? 0 : sai,cho]);
  return { loi: cho ? `Nhập sai ${SAI_TOI_DA} lần — khoá thử ${KHOA_PHUT} phút` : "Mật mã sai" };
}
async function ghiMk(c,mk,previous) {
  const muoi = muoiMoi(), b = await bam(mk, muoi);
  if(previous)capNhatMk(c,previous,"muoi = ?, bam = ?, sai = 0, cho_den = 0, luc = datetime('now')",[muoi,b]);
  else{
    const raw=c.env.DB.raw;
    c.sql.push(raw.prepare("INSERT INTO ruong_mk (user_id, slot, muoi, bam, sai, cho_den, luc) SELECT ?, ?, ?, ?, 0, 0, datetime('now') WHERE NOT EXISTS(SELECT 1 FROM ruong_mk WHERE user_id = ? AND slot = ?)")
      .bind(c.nd.id,c.slot,muoi,b,c.nd.id,c.slot),chanNT(raw));
  }
}

// ---- ngày giờ Việt Nam (UTC+7) ----
const ymd = (t) => { const d = new Date(t + 7 * 3600e3); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
const thuBayKe = (t) => { const d = new Date(t + 7 * 3600e3), them = ((6 - d.getUTCDay() + 7) % 7) || 7; return ymd(t + them * 86400e3); };

// ---- chọn kho ----
// r: 0 = rương chính; 1..3 = mở rộng; "tm" = tử mẫu vĩnh viễn hoặc còn hạn legacy.
function layKho(hero, r) {
  if (r === "tm") return hero.srv?.tmVinhVien===1||Number(hero.tmHet) > Date.now() ? (Array.isArray(hero.tuiTM) ? hero.tuiTM : (hero.tuiTM = [])) : null;
  const n = Number(r);
  if (!Number.isInteger(n) || n < 0 || n > 3) return null;
  if (n === 0) return Array.isArray(hero.ruong) ? hero.ruong : (hero.ruong = []);
  if (n > (Number(hero.ruongMo) | 0)) return null;
  hero.ruongPhu = Array.isArray(hero.ruongPhu) ? hero.ruongPhu : [];
  while (hero.ruongPhu.length < 3) hero.ruongPhu.push([]);
  return Array.isArray(hero.ruongPhu[n - 1]) ? hero.ruongPhu[n - 1] : (hero.ruongPhu[n - 1] = []);
}
const maKho = (v) => (v === "tm" ? "tm" : Number(v));
const tenKho = (r) => (r === "tm" ? "túi tử mẫu" : r ? "rương mở rộng " + r : "rương");
const bi = (hero, r) => !!hero.khoa && r !== "tm";                  // đang khoá: không lấy ra khỏi rương (trừ túi tử mẫu)
const KHOA_MSG = "Rương đang khóa — mở khóa bằng mật mã trước";

const u32 = (v) => Number(v) | 0;
const toaDo = (b) => [b.x == null ? null : Number(b.x), b.y == null ? null : Number(b.y)];
const timU = (list, u) => list.find((b) => b && u32(b.u) === u && (Number(b.n) || 0) > 0);

// ---- hành động ----
export const KHO_ACTS = new Set(["dat", "cat", "lay", "datR", "chuyenR", "xep", "tach", "khoa", "moKhoa", "datMk", "doiMk", "xoaMk", "moRuong", "gui", "rut", "loc", "doiXu", "huy"]);

export async function xuLyKho(c) {
  const { env, nd, slot, hero, bag, body } = c, act = c.act, u = u32(body.u);
  hero.ruongMo = Math.max(0, Math.min(3, u32(hero.ruongMo)));
  if (act === "dat") {                                               // kéo-thả TRONG túi (client windows.js _handToBag)
    const b = timU(bag, u); if (!b) return { loi: "Không có vật phẩm trong túi" };
    if (!dat(bag, b, body.x, body.y, true)) return { loi: "Ô đặt không trống hoặc ra ngoài túi" };
    return { msg: "Đã đặt vật phẩm" };
  }
  if (act === "cat") {                                               // túi → kho
    const r = maKho(body.r), K = layKho(hero, r); if (!K) return { loi: "Không dùng được " + tenKho(r) };
    const b = timU(bag, u); if (!b) return { loi: "Không có vật phẩm trong túi" };
    bag.splice(bag.indexOf(b), 1);
    delete b.x; delete b.y;
    const [x, y] = toaDo(body);
    if (!dat(K, b, x, y)) return { loi: x != null ? "Ô đặt không trống" : tenKho(r) + " đã đầy" };
    return { msg: "Đã cất vào " + tenKho(r) };
  }
  if (act === "lay") {                                               // kho → túi
    const r = maKho(body.r), K = layKho(hero, r); if (!K) return { loi: "Không dùng được " + tenKho(r) };
    if (bi(hero, r)) return { loi: KHOA_MSG };
    const b = timU(K, u); if (!b) return { loi: "Không có vật phẩm trong " + tenKho(r) };
    K.splice(K.indexOf(b), 1);
    delete b.x; delete b.y;
    const [x, y] = toaDo(body);
    if (!dat(bag, b, x, y)) { K.push(b); return { loi: x != null ? "Ô đặt không trống" : "Hành trang đã đầy" }; }
    return { msg: "Đã lấy ra túi" };
  }
  if (act === "datR") {                                              // đổi ô trong cùng kho
    const r = maKho(body.r), K = layKho(hero, r); if (!K) return { loi: "Không dùng được " + tenKho(r) };
    if (bi(hero, r)) return { loi: KHOA_MSG };
    const b = timU(K, u); if (!b) return { loi: "Không có vật phẩm trong " + tenKho(r) };
    if (!dat(K, b, body.x, body.y, true)) return { loi: "Ô đặt không trống" };
    return { msg: "Đã đặt vật phẩm" };
  }
  if (act === "chuyenR") {                                           // kho này → kho khác
    const tu = maKho(body.tu), den = maKho(body.den), A = layKho(hero, tu), B = layKho(hero, den);
    if (!A || !B) return { loi: "Không dùng được kho này" };
    if (tu === den) return { loi: "Cùng một kho" };
    if (bi(hero, tu)) return { loi: KHOA_MSG };
    const b = timU(A, u); if (!b) return { loi: "Không có vật phẩm trong " + tenKho(tu) };
    A.splice(A.indexOf(b), 1);
    delete b.x; delete b.y;
    const [x, y] = toaDo(body);
    if (!dat(B, b, x, y)) { A.push(b); return { loi: x != null ? "Ô đặt không trống" : tenKho(den) + " đã đầy" }; }
    return { msg: "Đã chuyển sang " + tenKho(den) };
  }
  if (act === "xep") {                                               // nút Sắp xếp: kho = "tui" | 0 | 1–3 | "tm"
    const k = body.kho, L = k === "tui" ? bag : layKho(hero, maKho(k));
    if (!L) return { loi: "Không dùng được kho này" };
    if (k !== "tui" && bi(hero, maKho(k))) return { loi: KHOA_MSG };
    if(xepLai(L)<0)return {loi:'Số lượng vật phẩm chưa hợp lệ — giữ nguyên để đối soát'};
    return { msg: "Đã sắp xếp" };
  }
  if (act === "tach") {                                              // tách chồng
    const b = timU(bag, u); if (!b) return { loi: "Không có vật phẩm trong túi" };
    if (!chongDuoc(b) || (Number(b.n) || 0) < 2) return { loi: "Món này không tách được" };
    const n=Number(body.n??1),count=Number(b.n),nhieu=!!body.het;
    if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(count)||n>=count)return {loi:'Số lượng tách không hợp lệ'};
    b.n=count;
    let xong = 0;
    for (let i = 0; i < 100 && b.n > n; i++) {
      const moi = { ...structuredClone(b),u: uMoi(hero), n };
      if (!dat(bag, moi)) break;
      b.n -= n; xong++;
      if (!nhieu) break;
    }
    if (!xong) return { loi: "Hành trang đã đầy" };
    return { msg: `Đã tách ${xong} phần` };
  }
  if (act === "huy") {                                               // Lễ quan: hủy vật phẩm (không lấy lại được)
    const ds = Array.isArray(body.ds) ? body.ds.slice(0, 60) : [];
    if (!ds.length) return { loi: "Chưa đặt vật phẩm nào" };
    const dung = new Set(), kiem = [];
    for (const o of ds) {
      const b = timU(bag, u32(o && o.u)), n = Math.max(1, u32(o && o.n) || 1);
      if (!b || dung.has(b.u) || (Number(b.n) || 1) < n || (o.k != null && String(o.k) !== String(b.k))) return { loi: "Vật phẩm đã thay đổi — mở lại khung Hủy vật phẩm" };
      dung.add(b.u); kiem.push([b, n]);
    }
    for (const [b, n] of kiem) { b.n = (Number(b.n) || 1) - n; if (b.n <= 0) bag.splice(bag.indexOf(b), 1); }
    return { msg: "Thao tác hủy vật phẩm thành công" };
  }
  // ---- tiền rương ----
  if (act === "gui" || act === "rut") {
    const n = u32(body.n); if (n <= 0) return { loi: "Số tiền không hợp lệ" };
    const gold = Number(hero.gold) || 0, tr = Number(hero.tienRuong) || 0;
    if (act === "gui") {
      if (gold < n) return { loi: "Không đủ ngân lượng mang theo" };
      if (tr + n > TIEN_RUONG_TOI_DA) return { loi: "Rương không chứa thêm được" };
      hero.gold = gold - n; hero.tienRuong = tr + n;
      return { msg: `Đã gửi ${n} lượng vào rương` };
    }
    if (hero.khoa) return { loi: KHOA_MSG };
    if (tr < n) return { loi: "Rương không đủ ngân lượng" };
    hero.gold = gold + n; hero.tienRuong = tr - n;
    return { msg: `Đã rút ${n} lượng` };
  }
  // ---- rương mở rộng + mật mã + khoá ----
  if (act === "moRuong") {
    const dau = u32(hero.ruongMo);
    if (dau >= RUONG_MO_GIA.length) return { loi: "Đã mua đủ rương mở rộng" };
    const gia = RUONG_MO_GIA[dau];
    if ((Number(hero.xu) || 0) < gia) return { loi: `Không đủ Xu (cần ${gia})` };
    hero.xu = (Number(hero.xu) || 0) - gia; hero.ruongMo = dau + 1;
    layKho(hero, 1);
    return { msg: `Đã mua rương mở rộng thứ ${dau + 1} — ${gia} Xu` };
  }
  if (act === "datMk") {
    if (!u32(hero.ruongMo) && !env.REALM_ID) return { loi: "Cần mua chức năng mở rộng rương trước" };
    if (hero.coMk) return { loi: "Rương đã có mật mã — dùng chức năng đổi mật mã" };
    if (!mkHopLe(String(body.moi == null ? "" : body.moi))) return { loi: "Mật mã gồm 1 đến 9 chữ số, không phải số 0" };
    if(await docMk(env,nd,slot))return {loi:'Dữ liệu mật mã rương cần đối soát trước khi thiết lập lại'};
    await ghiMk(c,String(body.moi));
    hero.coMk = 1;
    return { msg: "Đã thiết lập mật mã rương" };
  }
  if (act === "doiMk") {
    if (!hero.coMk) return { loi: "Rương chưa có mật mã" };
    if (!mkHopLe(String(body.moi == null ? "" : body.moi))) return { loi: "Mật mã gồm 1 đến 9 chữ số, không phải số 0" };
    const k = await kiemMk(c,body.mk); if (k.loi) return { loi: k.loi };
    await ghiMk(c,String(body.moi),k.row);
    return { msg: "Đã đổi mật mã rương" };
  }
  if (act === "khoa") {
    if (!u32(hero.ruongMo) && !env.REALM_ID) return { loi: "Cần mua chức năng mở rộng rương trước" };
    if (!hero.coMk) return { loi: "Chưa thiết lập mật mã rương" };
    hero.khoa = 1;
    return { msg: "Đã khóa rương" };
  }
  if (act === "moKhoa") {
    if (!hero.khoa) return { msg: "Rương chưa khóa" };
    const k = await kiemMk(c,body.mk); if (k.loi) return { loi: k.loi };
    capNhatMk(c,k.row,'sai = 0, cho_den = 0',[]);
    hero.khoa = 0;
    return { msg: "Đã mở khóa rương" };
  }
  if (act === "xoaMk") {                                             // Lễ quan: đăng ký xóa pass rương, đúng thứ 7 sau ngày đăng ký quay lại xác nhận; quá ngày → hủy
    const viec = String(body.viec || "xem"), hom = ymd(Date.now());
    if (hero.xoaMk && Number(hero.xoaMkNgay) < hom) { hero.xoaMk = 0; delete hero.xoaMkNgay; }   // quá ngày xác nhận → đăng ký bị hủy
    let msg = "";
    if (viec === "dangKy") {
      if (!hero.coMk) return { loi: "Rương chưa có mật mã" };
      if (!hero.xoaMk) { hero.xoaMk = 1; hero.xoaMkNgay = thuBayKe(Date.now()); }
      msg = "Đã đăng ký xóa pass rương";
    } else if (viec === "huy") {
      hero.xoaMk = 0; delete hero.xoaMkNgay; msg = "Đã hủy đăng ký xóa pass rương";
    } else if (viec === "xacNhan") {
      if (!hero.xoaMk) return { loi: "Chưa đăng ký xóa pass rương" };
      if (Number(hero.xoaMkNgay) !== hom) return { loi: "Chưa tới ngày xác nhận" };
      const previous=await docMk(env,nd,slot);
      if(previous){const raw=env.DB.raw;c.sql.push(raw.prepare('DELETE FROM ruong_mk WHERE user_id = ? AND slot = ? AND muoi IS ? AND bam IS ? AND sai IS ? AND cho_den IS ?')
        .bind(nd.id,slot,previous.muoi,previous.bam,previous.sai,previous.cho_den),chanNT(raw));}
      else c.sql.push(env.DB.raw.prepare('INSERT INTO chan_nt (x) SELECT NULL WHERE EXISTS(SELECT 1 FROM ruong_mk WHERE user_id = ? AND slot = ?)').bind(nd.id,slot));
      hero.coMk = 0; hero.khoa = 0; hero.xoaMk = 0; delete hero.xoaMkNgay;
      msg = "Đã xóa pass rương";
    }
    return { msg, them: { xoaMk: { dk: hero.xoaMk ? 1 : 0, xoa: hero.xoaMk ? Number(hero.xoaMkNgay) : 0, xacNhan: hero.xoaMk && Number(hero.xoaMkNgay) === hom ? 1 : 0, coMk: hero.coMk ? 1 : 0 } } };
  }
  // ---- bộ lọc tự bán + Tiền trang ----
  if (act === "loc") { hero.locDo = Math.max(0, Math.min(4, u32(body.n))); return { msg: "" }; }
  if (act === "doiXu") {
    const n = u32(body.n); if (n <= 0) return { loi: "Số Xu không hợp lệ" };
    const can = n * LUONG_MOT_XU;
    if (!Number.isSafeInteger(can) || (Number(hero.gold) || 0) < can) return { loi: "Ngân lượng mang theo chưa đủ" };
    hero.gold = (Number(hero.gold) || 0) - can; hero.xu = (Number(hero.xu) || 0) + n;
    return { msg: `Đổi ${n} Xu — ${can} lượng` };
  }
  return { loi: "act chưa hỗ trợ: " + act };
}
export { chuanO };
