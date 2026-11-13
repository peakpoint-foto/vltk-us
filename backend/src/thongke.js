// THỐNG KÊ + ĐỒNG HỒ ONLINE do máy chủ ghi mỗi nhịp (hero.srv — máy chủ giữ, client PUT không sửa được; nằm CÙNG lần ghi nhân vật
// nên không tốn thêm câu D1 và không thể nhận hai lần). Dùng cho: Online nhận thưởng, Phúc duyên, tóm tắt phiên, thống kê 7 ngày.
import { ymdVN } from "./gio.js";
export const ONL = { giayNhipToiDa: 10, gapPhienMs: 600000, ngayGiu: 7 };   // web chọn: một nhịp chỉ tính tối đa 10 s online; nghỉ >10 phút = phiên mới

// ev = { bay (ms), giay (giây thực kể từ nhịp trước, đã kẹp), kill, exp (EXP nhận trong nhịp, tính cả lên cấp), vang, roi (số món nhặt), chet }
export function ghiNhip(srv, ev) {
  const ng = ymdVN(ev.bay), on = Math.max(0, Math.min(ONL.giayNhipToiDa, Number(ev.giay) || 0));
  // Đồng hồ tích lũy không reset ngày, cho GetGameTime của nhiệm vụ PC.
  srv.totalOnlineSeconds = (Number(srv.totalOnlineSeconds) || 0) + on;
  // đồng hồ online trong ngày (reset 0h giờ VN) — Online nhận thưởng
  const o = srv.onl && srv.onl.ng === ng ? srv.onl : (srv.onl = { ng, s: 0, nhan: 0, da: 0 });
  o.s = (Number(o.s) || 0) + on;
  // đồng hồ phúc duyên: dồn qua nhiều ngày cho tới khi nhận (PC: TASKID_FY_START_ONLINE_TIME)
  const f = srv.fy && typeof srv.fy === "object" ? srv.fy : (srv.fy = { s: 0, ng: 0, ln: 0 });
  f.s = (Number(f.s) || 0) + on;
  // phiên treo
  let p = srv.pt;
  if (!p || ev.bay - (Number(p.t) || 0) > ONL.gapPhienMs) p = srv.pt = { bd: ev.bay, s: 0, kill: 0, exp: 0, vang: 0, roi: 0, chet: 0, t: ev.bay };
  p.t = ev.bay; p.s += on; p.kill += ev.kill | 0; p.exp += Math.max(0, Number(ev.exp) || 0); p.vang += Math.max(0, Number(ev.vang) || 0); p.roi += ev.roi | 0; p.chet += ev.chet | 0;
  // 7 ngày gần nhất
  const tk = Array.isArray(srv.tk) ? srv.tk : (srv.tk = []);
  let d = tk.find((x) => x.ng === ng);
  if (!d) { d = { ng, s: 0, kill: 0, exp: 0, vang: 0 }; tk.push(d); while (tk.length > ONL.ngayGiu) tk.shift(); }
  d.s += on; d.kill += ev.kill | 0; d.exp += Math.max(0, Number(ev.exp) || 0); d.vang += Math.max(0, Number(ev.vang) || 0);
}
