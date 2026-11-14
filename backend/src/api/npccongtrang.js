// /api/npc-cong-trang — cụm 3 (12/11/2026): hai NPC hoạt động hằng ngày ở Tương Dương
//   tin-su   Công Trạng Quan (tpl 373, npctinsu.lua): điểm Tín Sứ (hero.tinSu, PC task 1205) — đổi Võ Lâm Mật Tịch / Tẩy Tủy Kinh (400 điểm/cái) lấy điểm;
//            đổi điểm lấy Thiên Kỳ Thảo (400) / Hoàng Phượng Nhất Ngọc (600) / Càn Khôn Nhất Thạch (6000) / Càn Khôn Liên Hoa (10000), mỗi lần 1 hoặc 2 cái;
//            ghép Bàn Cổ Thạch = 20 Nhất Thạch + 10 Liên Hoa. => nguồn nguyên liệu cho Thợ Kim Hoàng / Thợ Rèn Vô Song (cụm 1-2).
//   cot-co   Cột Cờ (tpl 1866, chaoco.lua): Chào Cờ (trước 12h) / Hạ Cờ (sau 18h) — trả lời đúng 5 câu điền lời bài hát, +20 điểm Năng Động và 200.000 EXP mỗi lần;
//            mốc 50 / 100 điểm Năng Động nhận 300.000 EXP + 2 / 3 Tiền Đồng (hero.xu). Giờ theo giờ Việt Nam (máy chủ).
//            Chưa làm: 5 Dã Tẩu Chi Bảo (web chưa có vật phẩm này), Bách Chân Đơn Tiêu Dao (hệ chưa có).
// Mọi con số do MÁY CHỦ quyết; hero.tinSu / hero.cotCo là trường máy chủ giữ (nv.js bỏ qua giá trị client gửi lên).
import { SO_O, json, loi } from "../util.js";
import { nhanMon } from "../tui.js";
import { chayNT, XungDot } from "../nguyentu.js";
import { activityOwner, activityWrite } from "../activity-schema.js";
import { congExp } from "../thuong.js";
import { ymdVN, gioVN } from "../gio.js";
import { coMon, truMon } from "./npchang.js";
import {issueNpcOperation,checkNpcOperation,commitNpcOperation,NpcOperationError} from '../npc-operation.js';

export const TIN_SU = {
  moiVatPham: 400,                                    // điểm / vật phẩm đổi vào
  nhan: { "ms:26": "Võ Lâm Mật Tịch", "ms:22": "Tẩy Tủy Kinh", "ms:127": "Phụng Nguyệt Quả Dung", "ms:128": "Cống Nguyệt Phù Dung" },
  hang: [
    { id: "thienky", k: "ms:9106", ten: "Thiên Kỳ Thảo", gia: 400 },
    { id: "hoangphuong", k: "ms:9108", ten: "Hoàng Phượng Nhất Ngọc", gia: 600 },
    { id: "nhatthach", k: "ms:9104", ten: "Càn Khôn Nhất Thạch", gia: 6000 },
    { id: "lienhoa", k: "ms:9103", ten: "Càn Khôn Liên Hoa", gia: 10000 },
  ],
  banCo: { k: "ms:9105", ten: "Bàn Cổ Thạch", nhatThach: 20, lienHoa: 10 },
};
export const CO = {
  chaoTruoc: 12, haSau: 18, exp: 200000, so: 5,
  moc: { 50: { exp: 300000, xu: 2 }, 100: { exp: 300000, xu: 3 } },
  // (đáp án đúng luôn là phương án đầu của bảng PC; máy chủ xáo trộn khi hỏi)
  cau: [
    ["Đoàn quân Việt Nam đi, chung lòng", "", ["cứu quốc", "dựng nước", "giữ nước", "chiến đấu"]],
    ["Cờ in máu chiến thắng", "hồn nước", ["mang", "vang", "giữ", "rạng"]],
    ["Súng ngoài xa chen khúc", "", ["quân hành ca", "khải hoàn ca", "chiến thắng ca", "tiến quân ca"]],
    ["Vì", "chiến đấu không ngừng", ["nhân dân", "non sông", "tổ quốc", "đồng bào"]],
    ["Nước non Việt Nam ta", "", ["vững bền", "bền vững", "vững vàng", "muôn năm"]],
  ],
};
const nf = (n) => Number(n || 0).toLocaleString("vi-VN");

// Năng Động hôm nay: đặt lại khi sang ngày (giờ VN). Trả hero.cotCo đã chuẩn hoá.
export function cotCoHomNay(hero, ngay = ymdVN()) {
  const c = hero.cotCo && typeof hero.cotCo === "object" ? hero.cotCo : (hero.cotCo = {});
  if (c.ngay !== ngay) { c.ngay = ngay; c.chao = 0; c.ha = 0; c.diem = 0; c.n50 = 0; c.n100 = 0; delete c.quiz; }
  c.tich = Math.max(0, Number(c.tich) || 0); c.diem = Math.max(0, Number(c.diem) || 0);
  return c;
}
// cộng điểm Năng Động từ nơi khác (Dã Tẩu +1, Sát Thủ +2 — PC chaoco.lua)
export function congNangDong(hero, n, ngay = ymdVN()) { const c = cotCoHomNay(hero, ngay); c.diem += n; return c.diem; }

export async function npcCongTrang(c) {
  try{return await runNpcCongTrang(c);}catch(error){if(error instanceof NpcOperationError)return loi(409,error.message);throw error;}
}
async function runNpcCongTrang(c) {
  const { request, env, nd } = c;
  const body = await request.json().catch(() => ({}));
  const slot = body.o ?? 0;
  if (!Number.isInteger(slot) || slot < 0 || slot >= SO_O) return loi(400, "Ô nhân vật 0..2");
  const raw = env.DB.raw;
  const row = await raw.prepare("SELECT id, data, ver FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật ở ô này");
  if (!activityOwner(c, row, slot)) return loi(409, "Nhân vật đã thay đổi — hãy mở lại giao dịch");
  let hero; try { hero = JSON.parse(row.data); } catch { return loi(500, "Dữ liệu nhân vật lỗi"); }
  const luu = () => chayNT(raw, activityWrite(raw, nd.id, slot, hero, row));
  const npcK = String(body.npc || "");
  const viec = String(body.viec || "ds");
  const diemTS = () => Math.max(0, Number(hero.tinSu) || 0);

  // ================= Công Trạng Quan =================
  if (npcK === "tin-su") {
    let operation;
    if(viec!=='ds'){
      operation=await checkNpcOperation(hero,row,'cong-trang:tin-su',body,env.SESSION_KEY);
      if(operation.replay){
        const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
        if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
        if(current.ver!==row.ver)throw new XungDot();
        return json(operation.response);
      }
    }
    const tra=async(msg,extra={})=>{const response=commitNpcOperation(hero,row,operation,{ok:true,msg,tinSu:diemTS(),nv:hero,...extra});await luu();return json(response);};
    if (viec === "ds") {
      const dem = {};
      for (const k of Object.keys(TIN_SU.nhan)) dem[k] = coMon(hero, k);
      for (const h of TIN_SU.hang) dem[h.k] = coMon(hero, h.k);
      dem[TIN_SU.banCo.k] = coMon(hero, TIN_SU.banCo.k);
      return json({ tinSu: diemTS(), hang: TIN_SU.hang, banCo: TIN_SU.banCo, nhan: TIN_SU.nhan, moi: TIN_SU.moiVatPham, dem,npcOp:await issueNpcOperation(row,'cong-trang:tin-su',env.SESSION_KEY,hero),nv:hero });
    }
    if (viec === "mua") {
      const h = TIN_SU.hang.find((x) => x.id === String(body.id || ""));
      const n = Number(body.n);
      if (!h) return loi(400, "NPC không bán món này");
      if (n !== 1 && n !== 2) return loi(400, "Mỗi lần đổi 1 hoặc 2 cái");
      const tong = h.gia * n;
      if (diemTS() < tong) return loi(409, `Ngươi không đủ điểm Tín Sứ! Cần ${nf(tong)} điểm để đổi ${n} ${h.ten}.`, "thieu-diem");
      if (!nhanMon(hero, {k: h.k, n})) return loi(409, "Hành trang không đủ ô cho toàn bộ vật phẩm!", "het-o");
      hero.tinSu = diemTS() - tong;
      return tra(`Đổi thành công ${n} ${h.ten}!`, { nhan: { k: h.k, ten: h.ten, n } });
    }
    if (viec === "doi-vat") {   // đổi vật phẩm lấy điểm: body.k = khoá, body.n = số lượng (0/thiếu = tất cả)
      const k = String(body.k || "");
      if (!Object.hasOwn(TIN_SU.nhan,k)) return loi(409, "Vật phẩm không hợp lệ! Ta chỉ nhận Võ Lâm Mật Tịch, Tẩy Tủy Kinh, Cống Nguyệt Phù Dung và Phụng Nguyệt Quả Dung.");
      const co = coMon(hero, k);
      const requested = Number(body.n ?? 0);
      if (!Number.isSafeInteger(requested) || requested < 0) return loi(400, "Số lượng không hợp lệ");
      const n = Math.min(co, requested > 0 ? requested : co);
      if (n < 1) return loi(409, "Trong hành trang không có vật phẩm này", "khong-co-mon");
      truMon(hero, k, n);
      hero.tinSu = diemTS() + n * TIN_SU.moiVatPham;
      return tra(`Giao dịch thành công! Bạn nhận được ${nf(n * TIN_SU.moiVatPham)} điểm Tín Sứ.`);
    }
    if (viec === "ban-co") {
      const b = TIN_SU.banCo, nt = TIN_SU.hang.find((x) => x.id === "nhatthach").k, lh = TIN_SU.hang.find((x) => x.id === "lienhoa").k;
      if (coMon(hero, nt) < b.nhatThach || coMon(hero, lh) < b.lienHoa) {
        return loi(409, `Số lượng không đúng! Cần ${b.nhatThach} Càn Khôn Nhất Thạch (đang có ${coMon(hero, nt)}) và ${b.lienHoa} Càn Khôn Liên Hoa (đang có ${coMon(hero, lh)}).`, "thieu-nguyen-lieu");
      }
      truMon(hero, nt, b.nhatThach); truMon(hero, lh, b.lienHoa);
      if (!nhanMon(hero, {k: b.k, n: 1})) return loi(409, "Hành trang không đủ ô cho thành phẩm!", "het-o");
      return tra("Chế tạo thành công 1 Bàn Cổ Thạch!", { nhan: { k: b.k, ten: b.ten, n: 1 } });
    }
    return loi(400, "việc chưa hỗ trợ: " + viec);
  }

  // ================= Cột Cờ =================
  if (npcK === "cot-co") {
    const now=Date.now(),ngay=ymdVN(now),scope=String(ngay);
    let operation;
    if(viec!=='ds'){
      operation=await checkNpcOperation(hero,row,'cong-trang:cot-co',body,env.SESSION_KEY,scope);
      if(operation.replay){
        const current=await raw.prepare('SELECT id, ver FROM characters WHERE user_id = ? AND slot = ?').bind(nd.id,slot).first();
        if(!current||current.id!==row.id)return loi(409,'Nhân vật đã thay đổi');
        if(current.ver!==row.ver)throw new XungDot();
        return json(operation.response);
      }
    }
    // Menu is read-only: quote the raw persisted state and normalize only its view.
    const menuOp=viec==='ds'?await issueNpcOperation(row,'cong-trang:cot-co',env.SESSION_KEY,hero,scope):undefined;
    const co = cotCoHomNay(viec==='ds'?structuredClone(hero):hero,ngay);
    const gio = env.TEST_MODE === "1" && Number.isInteger(body.gio) ? body.gio : gioVN(now);
    const tra = async(msg, extra = {}) => {
      const response=commitNpcOperation(hero,row,operation,{ok:true,...(msg?{msg}:{}),...trangThai(),nv:hero,...extra});
      await luu();return json(response);
    };
    const trangThai = () => ({ tich: co.tich, diem: co.diem, chao: co.chao, ha: co.ha, n50: co.n50, n100: co.n100, gio });
    const dieuKien = (loai) => {   // loai 1 = Chào Cờ, 2 = Hạ Cờ
      if (loai === 2) {
        if (gio < CO.haSau) return "Chưa đến giờ Hạ Cờ! Nghi thức chỉ được thực hiện sau 18h00 tối.";
        if (co.ha === 1) return "Tối nay ngươi đã thực hiện Hạ Cờ rồi, nghỉ ngơi sớm đi!";
      } else {
        if (gio >= CO.chaoTruoc) return "Đã quá giờ Chào Cờ! Nghi thức chỉ diễn ra trước 12h00 trưa mỗi ngày.";
        if (co.chao === 1) return "Sáng nay ngươi đã thực hiện Chào Cờ rồi, hãy quay lại Hạ Cờ vào chiều tối.";
      }
      return "";
    };
    const hoi = (rnd = Math.random) => {   // câu hỏi hiện tại co.quiz = { loai, n, dap }
      const q = co.quiz;
      const thuTu = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [thuTu[i], thuTu[j]] = [thuTu[j], thuTu[i]]; }
      q.dap = thuTu.indexOf(0);q.order=thuTu;
      return hienHoi();
    };
    const hopLe=()=>{const q=co.quiz;return q&&[1,2].includes(q.loai)&&Number.isInteger(q.n)&&q.n>=1&&q.n<=CO.cau.length&&Array.isArray(q.order)&&q.order.length===4&&new Set(q.order).size===4&&q.order.every(x=>Number.isInteger(x)&&x>=0&&x<4)&&q.dap===q.order.indexOf(0);};
    const hienHoi=()=>{if(!hopLe())return undefined;const q=co.quiz,cau=CO.cau[q.n-1];return {cau:cau[0],sau:cau[1],dsp:q.order.map(i=>cau[2][i]),n:q.n,tong:CO.cau.length,loai:q.loai};};
    if (viec === "ds") return json({ ...trangThai(), moc: CO.moc, exp: CO.exp, dangHoi: !!hopLe(), ...(hopLe()?{hoi:hienHoi()}:{}),npcOp:menuOp,nv:hero });
    if (viec === "bat-dau") {
      const loai = body.loai;
      if(![1,2].includes(loai))return loi(400,'Nghi thức không hợp lệ');
      const e = dieuKien(loai);
      if (e) return loi(409, e);
      co.quiz = { loai, n: 1, dap: 0 };
      const q = hoi();
      return tra(undefined,{hoi:q});
    }
    if (viec === "tra-loi") {
      const q = co.quiz;
      if (!hopLe()) return loi(409, "Hãy bắt đầu lại nghi thức");
      const k = body.k;
      if(!Number.isInteger(k)||k<0||k>3)return loi(400,'Đáp án không hợp lệ');
      if (k !== q.dap) {
        delete co.quiz;
        return tra(`Sai rồi! Ngươi đã trả lời sai câu ${q.n}/${CO.cau.length}. Nghi thức ${q.loai === 2 ? "Hạ Cờ" : "Chào Cờ"} thất bại, phải làm lại từ câu 1.`,{sai:true});
      }
      if (q.n < CO.cau.length) {
        q.n += 1;
        const h = hoi();
        return tra(undefined,{dung:true,hoi:h});
      }
      // đủ 5 câu -> trao thưởng (kiểm lại điều kiện giờ/ngày như PC cc_hoan_thanh)
      const loai = q.loai;
      delete co.quiz;
      const e = dieuKien(loai);
      if (e) return tra(e,{hetGio:true});
      co.diem += 20;
      let dayCount = co.tich;
      if (co.chao === 0 && co.ha === 0) { dayCount += 1; if (dayCount > 7) dayCount = 1; co.tich = dayCount; }
      congExp(hero, CO.exp);
      if (loai === 2) co.ha = 1; else co.chao = 1;
      return tra(`Ngươi đã trả lời đúng cả ${CO.cau.length} câu, hoàn thành nghi thức ${loai === 2 ? "Hạ Cờ" : "Chào Cờ"}! Năng động +20. Ngày tham gia công dồn thứ ${dayCount}. Nhận ${nf(CO.exp)} EXP.`, { xong: true, loai });
    }
    if (viec === "bo-do") { delete co.quiz; return tra(); }
    if (viec === "nhan-moc") {
      const moc = body.moc;
      if(![50,100].includes(moc))return loi(400,'Mốc không có');
      const cf = CO.moc[moc];
      const cuaMoc = moc === 50 ? "n50" : "n100";
      if (co.diem < moc) return loi(409, `Ngươi chưa tích đủ ${moc} điểm Năng Động! Hãy làm thêm Dã Tẩu hoặc Sát thủ để tích lũy.`, "thieu-diem");
      if (co[cuaMoc] === 1) return loi(409, `Ngươi đã nhận phần thưởng Năng Động mốc ${moc} điểm của hôm nay rồi!`);
      co[cuaMoc] = 1;
      congExp(hero, cf.exp);
      hero.xu = Math.max(0, Number(hero.xu) || 0) + cf.xu;
      return tra(`Nhận thưởng Năng Động thành công! Bạn nhận được ${nf(cf.exp)} EXP và ${cf.xu} Tiền Đồng.`);
    }
    return loi(400, "việc chưa hỗ trợ: " + viec);
  }
  return loi(400, "NPC không có hệ này");
}
