// Bảng quản trị (anh 28/10 "làm bảng quản trị trong game cho tài khoản quản trị: người chơi, khóa / đá, gửi quà, thông báo, nhật ký hoạt
// động"): chỉ tài khoản quản trị (Net.me.admin), phím F10 (F9 là PK như client). Cùng kiểu bảng Công cụ thử (src/game/devtool.js — lớp .dv), mở giữa màn hình, kéo
// được bằng thanh tiêu đề. Hỏi xác nhận bằng khung client (GW.hoi — api.hoi). Máy chủ: may-chu/quan-tri.js, nhật ký may-chu/nhat-ky.js.
//   Dòng trên: tình trạng máy chủ (đang chơi, số tài khoản, thời gian chạy, RAM, sao lưu gần nhất) — bảng mở thì tự làm mới DS_MS.
//   Người chơi: danh sách tài khoản (đang chơi / vắng / bị khóa, nhân vật, IP); bấm 1 dòng: chi tiết — Đá ra / Khóa (thời hạn) / Mở khóa /
//     Đổi mật khẩu, từng nhân vật: ngân lượng, Xu, đồ mặc / túi / rương, Soi đồ (anh 30/10: khung Trang bị của client cho nhân vật đó — trỏ
//     / chạm món xem đủ chi tiết; windows.js soiDo), Gửi quà (ngân lượng, Xu, vật phẩm tìm theo tên — trang bị chọn số dòng xanh + ngũ hành). Tạo tài khoản thường. Đổi mật khẩu của tôi (anh 29/10): tài khoản quản trị đang dùng bảng — cần mật khẩu hiện tại,
//     giữ phiên đang chơi (ô nhập che chữ bằng CSS .qt-an — không dùng type=password).
//   Nhật ký: chọn ngày, loại việc, tài khoản, chữ cần tìm — mới trước. Tự cập nhật (anh 03/11 "cái của gm có thêm nút làm mới hay cập nhật theo
//     thời gian thực dc k"): xem ngày mới nhất thì mỗi NK_MS tải lại (ô Tự cập nhật — mặc định bật), dòng mới tô sáng, đang cuộn xuống thì giữ chỗ.
//     Tên món có kèm bản chụp (anh 04/11 "người chơi rớt đồ xịn thì acc GM cũng xem được đó là món gì dòng nào" — nhặt đồ hiếm, chợ trời, giao dịch;
//     may-chu/nhat-ky.js mon) tô màu, trỏ chuột vào: ô xem món như client (monChu — api.tipMon).
//   Bảo trì (anh 31/10 khuya — may-chu/bao-tri.js): nút Bảo trì -> giờ mở (giờ Việt Nam) + lời nhắn: chỉ tài khoản quản trị vào game, tới giờ
//     tự mở; Tắt = mở ngay. Dòng trên báo đang bảo trì tới giờ nào.
//   Nghi tăng tốc trình duyệt (may-chu/chong-hack.js): tài khoản bị đánh dấu hiện đỏ ở danh sách + chi tiết (số lần, đồng hồ ×, nhịp / giây,
//     nhân vật), dòng trên đếm số tài khoản; "Xóa cờ" sau khi đã nhắc. Nhật ký loại "Gian lận".
//   Thông báo: 1 dòng tới mọi người đang chơi (tin hệ thống ở khung chat + loaThongBao). Ghim ở khung chat (anh 03/11): dòng [Ghim] đầu khung
//     chat của mọi người (cả người vào sau — may-chu/quan-tri.js ghim, hud.js ghim), Ghim mới thay ghim cũ, Bỏ ghim.
//   Mã quà (anh 29/10): tạo mã kích hoạt (mã tự đặt / tự sinh, quà như Gửi quà, số lượt, hạn dùng) — người chơi nhập ở Lễ quan Ba Lăng;
//     danh sách mã: tình trạng, ai đã dùng, Sửa (gia hạn, số lượt, quà, lời nhắn — anh 09/11), Tắt / Mở lại / Xóa (may-chu/ma-qua.js).
// loaThongBao(text): dòng chữ vàng giữa trên màn hình LOA_MS (mọi người chơi — main.js gọi khi nhịp nhận tin qt của máy chủ).
// api = { me() -> Net.me, hoi(html, ok, huy) -> Promise<bool>, msg(text), facName(fac, series), soiDo(nv), tipMon(món, chuột), anTip() }
import { Net } from "./net.js";
import { ItemDB } from "./itemdb.js";
import { fmtMoney } from "./money.js";

const DS_MS = 10000, TIM_MS = 250, LOA_MS = 10000, NK_MS = 5000;
const HE = ["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"];
const LOAI = { vao: "Đăng nhập", "sai-mk": "Sai mật khẩu", choi: "Vào game", roi: "Rời game", thoat: "Đăng xuất", nv: "Nhân vật", cap: "Lên cấp", hiem: "Đồ hiếm", ktc: "Kỳ Trân Các", xu: "Đổi Xu", qt: "Quản trị", tb: "Thông báo", ma: "Mã kích hoạt", gd: "Giao dịch", cho: "Chợ trời", hack: "Gian lận", huy: "Hủy vật phẩm", pt: "Phân thân", ip: "IP (băm)" };
const NHOM = [["", "Mọi việc"], ["vao,sai-mk,choi,roi,thoat", "Vào / ra"], ["nv,cap", "Nhân vật, lên cấp"], ["hiem", "Đồ hiếm"], ["gd,cho", "Giao dịch, chợ trời"], ["huy", "Hủy vật phẩm (Lễ quan)"], ["pt", "Thuê phân thân"], ["ktc,xu", "Kỳ Trân Các, đổi Xu"], ["ma", "Mã kích hoạt"], ["hd", "Hoạt động (Phong Hỏa)"], ["qt,tb", "Quản trị, thông báo"], ["hack", "Gian lận (tăng tốc)"], ["ip", "IP (băm) — đa tài khoản"]];
const KHOA_GIO = [[1, "1 giờ"], [24, "1 ngày"], [168, "7 ngày"], [720, "30 ngày"], [0, "Vĩnh viễn"]];
const MA_HAN = [[0, "Không hạn"], [1, "1 ngày"], [3, "3 ngày"], [7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"]];
const MA_TT = { mo: ["qt-xanh", "Đang dùng được"], tat: ["qt-do", "Đã tắt"], het: ["qt-do", "Hết hạn"], day: ["qt-vang", "Hết lượt"] };
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// chữ đưa vào khung hỏi client (richText tự thoát HTML; bỏ < > để chữ người gõ không thành thẻ màu)
const rt = (t) => String(t ?? "").replace(/[<>]/g, "");
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const so = (n) => Math.round(n || 0).toLocaleString("vi-VN");
// giờ Việt Nam (như ngày của nhật ký — may-chu/nhat-ky.js): "21:05 28/10" | giay: "21:05:12"
const p2 = (n) => String(n).padStart(2, "0");
function luc(t, giay) {
  if (!t) return "—";
  const d = new Date(t + 7 * 3600e3), g = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
  return giay ? `${g}:${p2(d.getUTCSeconds())}` : `${g} ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}`;
}
const mb = (b) => `${so(b / 1048576)} MB`;
const gb = (b) => (b / 1073741824).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
function thoiGian(s) { const g = Math.floor(s / 3600), p = Math.floor((s % 3600) / 60); return g >= 24 ? `${Math.floor(g / 24)} ngày ${g % 24} giờ` : g ? `${g} giờ ${p} phút` : `${p} phút`; }
const icon = (m) => (m.ic ? `<img loading="lazy" src="assets/web/icon/${esc(m.ic)}" alt="">` : `<img alt="">`);
// 1 món: tên + số dòng xanh / số lượng
const tenMon = (m) => `${esc(m.n)}${m.d ? ` <i class="qt-xanh">(${m.d} dòng)</i>` : ""}${m.sl > 1 ? ` ×${m.sl}` : ""}${m.con != null ? ` (còn ${m.con})` : ""}`;

export function loaThongBao(text) {
  let el = document.querySelector(".qt-loa");
  if (!el) { el = document.createElement("div"); el.className = "qt-loa"; document.body.appendChild(el); }
  el.textContent = text;
  el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
  clearTimeout(el._het); el._het = setTimeout(() => el.classList.remove("on"), LOA_MS);
}

export class QuanTri {
  constructor(api) {
    this.api = api;
    this.el = null;
    this.tab = "nguoi";
    this.ds = null; this.may = null;
    this.loc = { q: "", kieu: "tat" };
    this.chon = null; this.ct = null;     // tài khoản đang xem + chi tiết (máy chủ)
    this.xemDo = new Set();               // ô nhân vật đang mở danh sách đồ
    this.qua = null;                      // khung gửi quà { o, mon: [{ k, n, loai, ic, so, dong, he }], kq: kết quả tìm }
    this.nk = { ngay: "", loai: "", tk: "", q: "", ds: null, ngays: [], tong: 0, tu: 1 }; // tu: tự cập nhật (ngày mới nhất)
    this.tb = null;                       // thông báo đã gửi hôm nay
    this.maDs = null; this.maMo = new Set(); // thẻ Mã quà: danh sách mã (máy chủ) + mã đang mở danh sách người đã dùng
    this.maForm = { o: -1, mon: [], tien: 0, xu: 0, loi: "", tim: "", kq: [] }; // quà của mã đang tạo (dùng chỗ this.qua khi ở thẻ Mã quà)
    this.maSua = null;                    // mã đang sửa { ma, toiDa, daDung, het } — thẻ Mã quà dùng khung tạo mã để sửa | null
    this.taoTk = false;
    this.hen = 0; this.timHen = 0; this.henNk = 0;
  }

  get on() { return !!(this.el && this.el.classList.contains("on")); }
  toggle(force) {
    const me = this.api.me();
    if (!me || !me.admin) return;
    if (!this.el) this.build();
    const on = force ?? !this.on;
    this.el.classList.toggle("on", on);
    if (!on) this.api.anTip();
    clearInterval(this.hen); clearInterval(this.henNk);
    if (on) { this.render(); this.taiDs(); this.hen = setInterval(() => this.taiDs(), DS_MS); this.henNk = setInterval(() => this.tuNk(), NK_MS); }
  }

  build() {
    const el = (this.el = document.createElement("div"));
    el.className = "dv qt";
    el.innerHTML = `<div class="dv-head"><b>Quản trị máy chủ</b>${[["nguoi", "Người chơi"], ["nk", "Nhật ký"], ["cb", "Cảnh báo"], ["gl", "Săn gian lận"], ["tb", "Thông báo"], ["ma", "Quà & mã"], ["bl", "Báo lỗi"], ["lich", "Lịch hoạt động"], ["bot", "Bot mẫu"], ["congtac", "Công tắc"]]
      .map(([k, n]) => `<button class="dv-tab" data-tab="${k}">${n}</button>`).join("")}<button data-act="dong" title="Đóng (F10)">✕</button></div>
      <div class="qt-may dv-note"></div><div class="qt-bao"></div><div class="dv-body"></div>`;
    // ngay trước lớp cửa sổ client (#jxwin, cùng z-index): bảng nằm trên HUD nhưng dưới khung hỏi xác nhận / cửa sổ client
    const win = document.getElementById("jxwin");
    if (win && win.parentNode === document.body) document.body.insertBefore(el, win); else document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab],[data-act]");
      if (!t) return;
      if (t.dataset.tab) { this.tab = t.dataset.tab; this.render(); return; }
      this.act(t.dataset.act, t);
    });
    el.addEventListener("input", (e) => this.nhap(e.target));
    el.addEventListener("change", (e) => this.nhap(e.target, true));
    el.addEventListener("keydown", (e) => { if (e.key === "Escape") this.toggle(false); e.stopPropagation(); });
    el.querySelector(".dv-head").addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      const mv = (ev) => { el.style.left = Math.max(0, Math.min(innerWidth - 60, ev.clientX - ox)) + "px"; el.style.top = Math.max(0, Math.min(innerHeight - 30, ev.clientY - oy)) + "px"; el.style.transform = "none"; };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up);
      e.preventDefault();
    });
  }

  // câu báo dưới dòng tình trạng (kết quả việc vừa làm / lỗi)
  bao(t, loi = false) { const b = this.el && this.el.querySelector(".qt-bao"); if (!b) return; b.textContent = t || ""; b.classList.toggle("loi", !!loi); }
  async goi(viec, b, im) {
    try { return await Net.quanTri(viec, b); }
    catch (e) { if (e.ma !== "het-phien" && !im) this.bao(e.message, true); return null; }
  }

  // ---------- vẽ ----------
  render() {
    if (!this.el) return;
    this.el.querySelectorAll(".dv-tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === this.tab));
    const body = this.el.querySelector(".dv-body");
    // thẻ Mã quà dùng các dòng chọn quà của Gửi quà (this.qua) cho mã đang tạo; rời thẻ thì trả lại
    if (this.tab === "ma") this.qua = this.maForm; else if (this.qua === this.maForm) this.qua = null;
    if (this.tab === "nguoi") { body.innerHTML = this.tabNguoi(); this.veDs(); this.veCt(); }
    else if (this.tab === "nk") { body.innerHTML = this.tabNk(); this.veNk(); if (!this.nk.ds) this.xemNk(); }
    else if (this.tab === "ma") { body.innerHTML = this.tabMa(); this.veMa(); this.taiMa(); }
    else if (this.tab === "cb") { body.innerHTML = this.tabCb(); this.veCb(); this.taiCb(); }
    else if (this.tab === "gl") { body.innerHTML = this.tabGl(); this.veGl(); this.taiGl(); }
    else if (this.tab === "bl") { body.innerHTML = this.tabBl(); this.taiBl(); }   // A: báo lỗi người chơi gửi
    else if (this.tab === "lich") { body.innerHTML = `<div class="dv-note">Đổi giờ áp dụng ngay, không cần khởi động lại máy chủ — khung Hướng dẫn hoạt động, chữ trong game và lệnh khởi động lại máy chủ đều theo lịch mới. Hoạt động đang diễn ra giữ giờ kết thúc cũ (lịch mới tính từ lần sau). Phú Quý: giờ quay / hạn nhận mới áp dụng từ ngày mai. Lịch lưu trên máy chủ (du-lieu/lich-hd.json) — gửi mã lên VPS không ghi đè.</div><div class="r"><button data-act="lhTai">Tải lại</button></div><div class="qt-lich">Đang tải…</div>`; this.taiLich(); }
    else if (this.tab === "congtac") { body.innerHTML = this.tabCongTac(); this.taiCongTac(); }
    else if (this.tab === "bot") { body.innerHTML = `<div class="dv-note">Bot Tống Kim mặc đồ và đánh theo nhân vật mẫu. Thêm mẫu: thẻ Người chơi → chọn tài khoản → nút Làm mẫu bot ở nhân vật đó (chụp đồ, kỹ năng lúc bấm; bấm lại để cập nhật). Mỗi phái tối đa 3 mẫu, bot phái đó bốc ngẫu nhiên. Phái chưa có mẫu thì bot tự sinh như cũ. Áp dụng từ trận sau.</div><div class="qt-mau"></div>`; this.taiMau(); }
    else { body.innerHTML = this.tabTb(); this.xemTb(); }
    this.veMay();
  }
  veMay() {
    const m = this.may, el = this.el && this.el.querySelector(".qt-may");
    if (!el || !m) return;
    // Bản Cloudflare chỉ có số liệu thật của mình: số đang chơi (bảng online), số tài khoản, bảo trì.
    const phan = [`Đang chơi <b class="qt-vang">${so(m.online ?? m.dang ?? 0)}</b>`, `Tài khoản ${so(m.tk ?? 0)}`];
    if (m.chay) phan.push(`Máy chủ chạy ${thoiGian(m.chay)}`);
    if (m.baoTri) phan.push(`<span class="qt-do">Đang bảo trì${m.baoTri.den ? ` tới ${luc(m.baoTri.den)}` : ""}</span>`);
    if (m.hack) phan.push(`<span class="qt-do">⚠ ${m.hack} tài khoản nghi tăng tốc</span>`);
    el.innerHTML = phan.join(" · ");
  }

  tabNguoi() {
    return `<div class="r"><input data-in="q" placeholder="Tìm tài khoản / nhân vật" value="${esc(this.loc.q)}" style="flex:1">
        <select data-in="kieu">${[["tat", "Tất cả"], ["dang", "Đang chơi"], ["khoa", "Bị khóa"]].map(([v, n]) => `<option value="${v}"${this.loc.kieu === v ? " selected" : ""}>${n}</option>`).join("")}</select>
        <button data-act="moi">Làm mới</button><button data-act="taoTk"${this.taoTk ? ' class="on"' : ""}>Tạo tài khoản</button>
        <button data-act="mkToi"${this.mkToi ? ' class="on"' : ""}>Đổi mật khẩu của tôi</button><button data-act="baoTri"${this.btForm ? ' class="on"' : ""}>Bảo trì</button></div>
      ${this.btForm ? this.veBaoTri() : ""}
      ${this.taoTk ? `<div class="r qt-tao"><span class="k">Tài khoản mới</span><input data-in="tkTen" placeholder="tên (chữ thường, số, _)" maxlength="20" autocomplete="off">
        <input data-in="tkMk" placeholder="mật khẩu (≥ 4 ký tự)" maxlength="40" autocomplete="off"><button data-act="taoTkGui">Tạo</button></div>` : ""}
      ${this.mkToi ? `<div class="r qt-tao"><span class="k">Mật khẩu ${esc((this.api.me() || {}).ten || "")}</span>
        <input data-in="mkCu" class="qt-an" placeholder="mật khẩu hiện tại" maxlength="40" autocomplete="off">
        <input data-in="mkMoi" class="qt-an" placeholder="mật khẩu mới (≥ 4 ký tự)" maxlength="40" autocomplete="off">
        <input data-in="mkLai" class="qt-an" placeholder="nhập lại mật khẩu mới" maxlength="40" autocomplete="off"><button data-act="mkToiGui">Đổi</button></div>` : ""}
      <div class="qt-ds"></div><div class="qt-ct"></div>`;
  }
  // ---------- Lịch hoạt động (anh 05/11: "thêm vào trong quản lý server để anh tuỳ ý chỉnh thời gian của các hoạt động, GM chỉnh xong thì theo lịch đó")
  async taiLich() { const j = await this.goi("lich-hd", { viec: "xem" }); if (j) { this.lich = j; this.veLich(); } }
  veLich() {
    const box = this.el && this.el.querySelector(".qt-lich"); if (!box || !this.lich) return;
    const THU = [[1, "T2"], [2, "T3"], [3, "T4"], [4, "T5"], [5, "T6"], [6, "T7"], [0, "CN"]], now = this.lich.gio || Date.now();
    const hm = (t) => { const d = new Date(t + 7 * 3600e3); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}`; };
    const con = (t) => { const p = Math.max(0, Math.ceil((t - now) / 60000)); return p >= 60 ? `${Math.floor(p / 60)} giờ ${p % 60} phút` : `${p} phút`; };
    const tt = (x) => { const t = x.tt || {}; if (t.dang) return `<i class="qt-xanh">Đang diễn ra</i> — ${esc(t.chu || "")}${t.den ? ` (tới ${hm(t.den).slice(0, 5)})` : ""}`;
      if (!x.bat) return `<i class="qt-do">Đang tạm dừng</i>`; return `${t.nghi ? `<i class="qt-do">Hôm nay nghỉ</i> · ` : ""}${t.toi ? `Lần tới: <b class="qt-vang">${hm(t.toi)}</b> (còn ${con(t.toi)})` : "—"}${t.chu && !t.dang ? " · " + esc(t.chu) : ""}`; };
    box.innerHTML = this.lich.ds.map((x) => {
      // Phú Quý có giờ đang chờ áp dụng: ô giờ hiện giờ chờ (lưu lại — vd chỉ tắt / bật — giữ giờ chờ)
      const gio = x.kieu === "pq" ? `<span class="k">Giờ quay</span><input data-lh="quay" value="${esc((x.cho && x.cho.quay) || x.quay || "")}" maxlength="5" style="width:52px" autocomplete="off"><span>hạn nhận tới</span><input data-lh="hetNhan" value="${esc((x.cho && x.cho.hetNhan) || x.hetNhan || "")}" maxlength="5" style="width:52px" autocomplete="off"><span>hôm sau${x.cho ? " (đang chờ áp dụng)" : ""}</span>`
        : `<span class="k">Giờ</span><input data-lh="gio" value="${esc(x.gio)}" maxlength="140" style="${x.kieu === "mot" ? "width:52px" : "flex:1;min-width:220px"}" autocomplete="off"><span class="dv-note">${x.kieu === "mot" ? "HH:MM" : x.kieu === "gio" ? "giờ 0–23, cách nhau dấu phẩy (mỗi chuyến báo danh 10 phút)" : "nhiều giờ HH:MM, cách nhau dấu phẩy"}</span>`;
      const thu = x.thu ? `<div class="r"><span class="k">Ngày</span>${THU.map(([d, n]) => `<label class="qt-thu"><input type="checkbox" data-lh="thu" value="${d}"${x.thu.includes(d) ? " checked" : ""}>${n}</label>`).join("")}</div>` : "";
      const so = x.so.length ? `<div class="r">${x.so.map(([k, n, a, b, v, st]) => `<span>${esc(n)}</span><input data-lh="${k}" type="number" min="${a}" max="${b}" step="${st || 1}" value="${v}" style="width:56px">`).join("")}</div>` : "";
      const mac = x.kieu === "pq" ? `quay ${x.mac.quay}, nhận tới ${x.mac.hetNhan}` : `${x.mac.gio}${x.mac.so.length ? " · " + x.so.map((s, i) => `${s[1].toLowerCase()} ${x.mac.so[i]}`).join(", ") : ""}`;
      const sua = x.sua ? ` · sửa lần cuối: ${esc(x.sua.ai)} lúc ${hm(x.sua.luc)}${x.sua.mac ? " (về mặc định)" : ""}` : "";
      return `<div class="qt-lich-o${x.bat ? "" : " tat"}" data-id="${x.id}"><div class="r"><b class="qt-vang">${esc(x.ten)}</b><label class="qt-thu"><input type="checkbox" data-lh="bat"${x.bat ? " checked" : ""}>Bật</label><span>${tt(x)}</span></div>` +
        `<div class="r">${gio}</div>${thu}${so}${x.cho ? `<div class="dv-note qt-vang">Chờ áp dụng từ ${x.cho.tu.slice(8, 10)}/${x.cho.tu.slice(5, 7)}: quay ${esc(x.cho.quay)}, nhận tới ${esc(x.cho.hetNhan)}</div>` : ""}` +
        `<div class="r"><button data-act="lhLuu" data-id="${x.id}">Lưu</button>${x.daSua || x.cho ? `<button data-act="lhMac" data-id="${x.id}">Về mặc định</button>` : ""}<span class="dv-note">Mặc định: ${esc(mac)}${sua}</span></div></div>`;
    }).join("");
  }
  // thẻ Bot mẫu (anh 09/11): nhân vật mẫu cho bot Tống Kim, gom theo phái
  async taiMau() { const j = await this.goi("xu-ly", { viec: "ds-mau-bot" }); if (j && this.on && this.tab === "bot") { this.mauBot = j.ds; this.veMau(); } }
  veMau() {
    const box = this.el.querySelector(".qt-mau"); if (!box) return;
    const L = this.mauBot || [], phai = [...new Set(L.map((m) => m.fk))];
    box.innerHTML = L.length ? phai.map((k) => { const ds = L.filter((m) => m.fk === k); return `<div class="r"><span class="k">${esc(this.api.facName(ds[0].fac, ds[0].series))}</span>${ds.map((m) => `<b class="qt-vang">${esc(m.ten)}</b><small>cấp ${m.lvl}</small><button data-act="boMau" data-i="${m.i}">Xóa</button>`).join(" ")}</div>`; }).join("") : `<div class="dv-note">Chưa có mẫu nào — bot đang tự sinh đồ và kỹ năng.</div>`;
  }
  docLich(id) { // giá trị đang nhập của 1 hoạt động
    const o = this.el.querySelector(`.qt-lich-o[data-id="${id}"]`); if (!o) return null;
    const b = { id, thu: [] };
    for (const i of o.querySelectorAll("[data-lh]")) { const k = i.dataset.lh; if (k === "bat") b.bat = i.checked; else if (k === "thu") { if (i.checked) b.thu.push(+i.value); } else b[k] = i.type === "number" ? +i.value : i.value.trim(); }
    if (!o.querySelector('[data-lh="thu"]')) delete b.thu;
    return b;
  }
  // dòng đặt bảo trì: giờ + ngày mở (giờ Việt Nam) — mặc định 13:00 hôm nay (quá 13:00 thì ngày mai), đang bảo trì thì giờ đang đặt
  veBaoTri() {
    const bt = (this.may || {}).baoTri, vn = new Date((bt && bt.den ? bt.den : Date.now()) + 7 * 3600e3);
    if (!(bt && bt.den) && vn.getUTCHours() >= 13) vn.setUTCDate(vn.getUTCDate() + 1);
    const gio = bt && bt.den ? `${p2(vn.getUTCHours())}:${p2(vn.getUTCMinutes())}` : "13:00", ngay = `${p2(vn.getUTCDate())}/${p2(vn.getUTCMonth() + 1)}`;
    return `<div class="r qt-tao"><span class="k">Bảo trì${bt ? ' <i class="qt-do">đang bật</i>' : ""}</span><span>mở lúc</span><input data-in="btGio" value="${gio}" maxlength="5" style="width:52px" autocomplete="off">
        <span>ngày</span><input data-in="btNgay" value="${ngay}" maxlength="5" style="width:52px" autocomplete="off"><input data-in="btLoi" placeholder="lời nhắn thêm (không bắt buộc)" maxlength="120" style="flex:1" autocomplete="off">
        <button data-act="btBat">${bt ? "Đổi giờ" : "Bật bảo trì"}</button>${bt ? `<button data-act="btTat">Tắt (mở ngay)</button>` : ""}</div>
      <div class="dv-note">Đang bảo trì: chỉ tài khoản quản trị đăng nhập / vào game; người đang chơi bị đưa về màn đăng nhập kèm giờ mở. Tới giờ thì tự mở.</div>`;
  }
  // danh sách tài khoản (lọc theo ô tìm + kiểu)
  veDs() {
    const box = this.el && this.el.querySelector(".qt-ds");
    if (!box) return;
    if (!this.ds) { box.innerHTML = `<div class="dv-note">Đang tải…</div>`; return; }
    const q = fold(this.loc.q).trim(), k = this.loc.kieu;
    const L = this.ds.filter((t) => (k !== "dang" || t.dang) && (k !== "khoa" || t.khoa) && (!q || fold(`${t.ten} ${t.nv.map((h) => h.name).join(" ")}`).includes(q)));
    box.innerHTML = `<div class="qt-row qt-tieude"><span class="c1">Tài khoản</span><span class="c2">Nhân vật</span><span class="c3">Trạng thái</span><span class="c4">IP</span></div>` +
      (L.length ? L.map((t) => `<div class="qt-row${t.ten === this.chon ? " on" : ""}" data-act="chon" data-ten="${esc(t.ten)}">
        <span class="c1">${esc(t.ten)}${t.admin ? ' <i class="qt-vang">quản trị</i>' : ""}</span>
        <span class="c2">${t.nv.length ? t.nv.map((h) => `${esc(h.name)} <small>(${h.lvl} · ${esc(this.api.facName(h.fac, h.series))})</small>`).join(", ") : '<small>chưa có nhân vật</small>'}</span>
        <span class="c3">${this.trangThai(t)}</span><span class="c4">${esc(t.ip || "—")}</span></div>`).join("")
        : `<div class="dv-note">Không có tài khoản nào khớp</div>`);
  }
  trangThai(t) {
    const h = t.hack ? `<span class="qt-do">⚠ nghi tăng tốc ×${String(t.hack.x).replace(".", ",")}</span> ` : "";
    return h + this.trangThai0(t);
  }
  trangThai0(t) {
    if (t.khoa) return `<span class="qt-do">Khóa ${t.khoa.den ? `tới ${luc(t.khoa.den)}` : "vĩnh viễn"}</span>`;
    if (t.dang) return `<span class="qt-xanh">● ${esc(t.dang.name)} · ${esc(t.dang.bai)}</span>`;
    if (t.mo) return `<span class="qt-xanh">● Đang đăng nhập (chưa vào game)</span>`;
    return `<small>Vắng · vào lần cuối ${luc(t.vao)}</small>`;
  }
  // chi tiết tài khoản đang chọn
  veCt() {
    const box = this.el && this.el.querySelector(".qt-ct");
    if (!box) return;
    const t = this.ct;
    if (!this.chon) { box.innerHTML = `<div class="dv-note">Bấm 1 tài khoản để xem chi tiết, đá / khóa, gửi quà.</div>`; return; }
    if (!t || t.ten !== this.chon) { box.innerHTML = `<div class="dv-note">Đang tải ${esc(this.chon)}…</div>`; return; }
    const toi = t.ten === (this.api.me() || {}).ten;
    const xuLy = t.admin ? `<div class="dv-note">Tài khoản quản trị — không đá / khóa / đổi mật khẩu từ đây.${toi ? " Đổi mật khẩu của bạn: nút “Đổi mật khẩu của tôi” ở trên." : ""}</div>` : `
      <div class="r"><span class="k">Lý do</span><input data-in="lyDo" placeholder="(không bắt buộc — người chơi thấy)" maxlength="100" style="flex:1" autocomplete="off"></div>
      <div class="r"><span class="k">Xử lý</span><button data-act="da">Đá ra khỏi game</button><button data-act="xoaTk" style="color:#ff8a7a">Xóa tài khoản</button>
        <select data-in="gio">${KHOA_GIO.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select><button data-act="khoa">Khóa</button>
        ${t.khoa ? `<button data-act="moKhoa">Mở khóa</button>` : ""}</div>
      <div class="r"><span class="k">Mật khẩu mới</span><input data-in="mk" placeholder="≥ 4 ký tự" maxlength="40" autocomplete="off"><button data-act="doiMk">Đổi mật khẩu</button></div>`;
    box.innerHTML = `<div class="qt-box">
      <div class="r"><b class="qt-vang">${esc(t.ten)}</b><span class="dv-note">tạo ${luc(t.tao)} · vào lần cuối ${luc(t.vao)} · IP ${esc(t.ip || "—")}</span><button data-act="ctMoi" style="margin-left:auto">Làm mới</button></div>
      ${t.dang ? `<div class="qt-xanh">● Đang chơi: ${esc(t.dang.name)} (cấp ${t.dang.lvl}) · ${esc(t.dang.bai)}</div>` : ""}
      ${t.khoa ? `<div class="qt-do">Đang khóa ${t.khoa.den ? `tới ${luc(t.khoa.den)}` : "vĩnh viễn"}${t.khoa.lyDo ? ` — ${esc(t.khoa.lyDo)}` : ""} (${esc(t.khoa.boi)} khóa lúc ${luc(t.khoa.luc)})</div>` : ""}
      ${t.hack ? `<div class="r qt-do">⚠ Nghi dùng tăng tốc trình duyệt (Cheat Engine / nút tăng tốc): ${t.hack.lan} lần, gần nhất ${luc(t.hack.luc)} — ${esc(t.hack.nv || "")}: đồng hồ trang ×${String(t.hack.x).replace(".", ",")}, ${String(t.hack.f).replace(".", ",")} nhịp / giây (bình thường ×1 và ≤ 2). Nhắc / cảnh cáo rồi xóa cờ; tái phạm thì khóa.<button data-act="boHack" style="margin-left:auto">Xóa cờ (đã nhắc)</button></div>` : ""}
      ${xuLy}
      ${t.nv.length ? t.nv.map((h) => this.veNv(h)).join("") : `<div class="dv-note">Chưa có nhân vật.</div>`}</div>`;
  }
  veNv(h) {
    const mo = this.xemDo.has(h.o), q = this.qua && this.qua.o === h.o ? this.qua : null;
    const ds = (L) => (L.length ? L.map((m) => `<div class="qt-mon">${icon(m)}<span>${tenMon(m)}</span></div>`).join("") : `<small>trống</small>`);
    return `<div class="qt-nv">
      <div class="r"><b>${esc(h.name)}</b><span>cấp ${h.lvl} · ${esc(this.api.facName(h.fac, h.series))}${h.bai ? ` · ${esc(h.bai)}` : ""}</span>
        <button data-act="xemDo" data-o="${h.o}"${mo ? ' class="on"' : ""} style="margin-left:auto">Đồ</button><button data-act="lamMau" data-o="${h.o}">Làm mẫu bot</button><button data-act="soiDo" data-o="${h.o}">Soi đồ</button><button data-act="moQua" data-o="${h.o}"${q ? ' class="on"' : ""}>Gửi quà</button></div>
      <div class="dv-note">Ngân lượng ${fmtMoney(h.gold)} · Xu ${so(h.xu)} · tiền rương ${fmtMoney(h.tienRuong)} · kinh nghiệm ${so(h.exp)}${h.quaCho ? ` · <span class="qt-vang">${h.quaCho} lần quà chưa nhận</span>` : ""}</div>
      ${mo ? `<div class="qt-do-ds"><div class="k">Đang mặc</div>${ds(h.mac)}<div class="k">Hành trang (${h.tui.length})</div>${ds(h.tui)}<div class="k">Rương (${h.ruong.length})</div>${ds(h.ruong)}</div>` : ""}
      ${this.ct && !this.ct.admin ? this.veQl(h) : ""}
      ${q ? this.veQua(h) : ""}</div>`;
  }
  // quản lý nhân vật (anh 04/11): giải kẹt về Ba Lăng, tăng cấp, chuyển môn phái (may-chu/quan-tri.js xu-ly giai-ket / cap / phai)
  veQl(h) {
    const F = this.api.factions ? this.api.factions() : [];
    return `<div class="r"><span class="k">Quản lý</span><button data-act="giaiKet" data-o="${h.o}">Giải kẹt (về Ba Lăng)</button>
      <input data-in="qlLv${h.o}" type="number" min="${h.lvl + 1}" max="200" placeholder="cấp mới" style="width:76px"><button data-act="tangCap" data-o="${h.o}">Tăng cấp</button>
      <select data-in="qlFac${h.o}"><option value="">— chọn phái —</option>${F.filter((f) => !f.nhap && f.id !== h.fac).map((f) => `<option value="${f.id}">${esc(f.n)} (${HE[f.series]})</option>`).join("")}</select><button data-act="doiPhai" data-o="${h.o}">Đổi phái</button></div>`;
  }
  veQua(h) {
    return `<div class="qt-qua">${this.veMucQua()}
      <div class="r"><button data-act="guiQua">Gửi quà cho ${esc(h.name)}</button><button data-act="dongQua">Đóng</button></div></div>`;
  }
  // các dòng chọn quà (this.qua): ngân lượng, Xu, vật phẩm, lời nhắn — Gửi quà và Tạo mã kích hoạt (thẻ Mã quà) dùng chung
  veMucQua() {
    const q = this.qua;
    return `<div class="r"><span class="k">Ngân lượng</span><input data-in="qTien" type="number" min="0" value="${q.tien || ""}" placeholder="0" style="width:120px"><span class="dv-note qt-qtien">${q.tien ? fmtMoney(q.tien) : ""}</span></div>
      <div class="r"><span class="k">Xu</span><input data-in="qXu" type="number" min="0" value="${q.xu || ""}" placeholder="0" style="width:120px"></div>
      <div class="r"><span class="k">Vật phẩm</span><input data-in="qTim" placeholder="gõ tên món — không dấu cũng được" value="${esc(q.tim || "")}" style="flex:1" autocomplete="off"></div>
      <div class="dv-list qt-kq">${this.veKq()}</div>
      <div class="qt-chon">${this.veChon()}</div>
      <div class="r"><span class="k">Lời nhắn</span><input data-in="qLoi" maxlength="100" value="${esc(q.loi || "")}" placeholder="(không bắt buộc — người nhận thấy)" style="flex:1" autocomplete="off"></div>`;
  }

  // ---------- Mã quà (anh 29/10 — mã kích hoạt nhập ở Lễ quan Ba Lăng; may-chu/ma-qua.js) ----------
  tabMa() {
    const S = this.maSua;
    return `<div class="qt-box"><div class="k">${S ? `Đang sửa mã <b class="qt-vang">${esc(S.ma)}</b> — quà của mã` : "Quà — gửi thẳng toàn máy chủ hoặc tạo mã kích hoạt"}</div>
      ${this.veMucQua()}
      ${S ? "" : `<div class="r"><span class="k">Gửi thẳng</span><select data-in="quaAi"><option value="tat">Mọi nhân vật (cả người đang vắng)</option><option value="dang">Chỉ nhân vật đang chơi</option></select>
        <button data-act="guiTat">Gửi toàn máy chủ</button><span class="dv-note">vào thẳng hành trang — túi đầy thì quà chờ, dọn túi là nhận · không gửi tài khoản quản trị</span></div>`}
      <div class="k" style="margin-top:6px">${S ? `Số lượt, hạn dùng của mã ${esc(S.ma)}` : "Mã kích hoạt (nhập ở Lễ quan)"}</div>
      ${S ? "" : `<div class="r"><span class="k">Mã</span><input data-in="maTen" maxlength="32" placeholder="để trống = tự sinh 10 ký tự (chữ không dấu, số, - _)" style="flex:1" autocomplete="off"></div>`}
      <div class="r"><span class="k">Số lượt</span><input data-in="maLuot" type="number" min="0" value="${S ? S.toiDa : 0}" style="width:90px"><span class="dv-note">tổng cả máy chủ, 0 = không giới hạn · ${S ? `đã dùng ${S.daDung} lượt` : "mỗi tài khoản dùng 1 lần"}</span></div>
      <div class="r"><span class="k">Hạn dùng</span><select data-in="maNgay">${(S ? this.hanSua(S) : MA_HAN).map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join("")}</select></div>
      <div class="r">${S ? `<button data-act="luuMa">Lưu thay đổi</button><button data-act="huySua">Hủy sửa</button><span class="dv-note">Người đã dùng mã giữ nguyên quà cũ và không dùng lại được</span>` : `<button data-act="taoMa">Tạo mã</button><span class="dv-note">Người chơi nói chuyện với Lễ quan (Ba Lăng huyện) → Nhập mã kích hoạt</span>`}</div></div>
      <div class="k" style="margin-top:6px">Các mã đã tạo</div><div class="qt-ma-ds"></div>`;
  }
  // các lựa chọn hạn khi sửa mã (anh 09/11 "gia hạn hay sửa đổi code đã tạo"): còn hạn thì cộng vào hạn đang có, hết hạn hoặc không hạn thì tính từ bây giờ (may-chu/ma-qua.js)
  hanSua(S) {
    const now = Date.now(), con = S.het > now, goc = con ? S.het : now;
    return [["giu", `Giữ nguyên (${S.het ? `${con ? "đến" : "đã hết"} ${luc(S.het)}` : "không hạn"})`],
      ...MA_HAN.filter(([v]) => v).map(([v]) => [v, `${con ? "Thêm" : "Dùng được"} ${v} ngày, đến ${luc(goc + v * 864e5)}`]), [0, "Không hạn"]];
  }
  boSua() { this.maSua = null; this.maForm = { o: -1, mon: [], tien: 0, xu: 0, loi: "", tim: "", kq: [] }; this.render(); }
  veMa() {
    const box = this.el && this.el.querySelector(".qt-ma-ds"), L = this.maDs;
    if (!box) return;
    if (!L) { box.innerHTML = `<div class="dv-note">Đang tải…</div>`; return; }
    if (!L.length) { box.innerHTML = `<div class="dv-note">Chưa có mã nào</div>`; return; }
    box.innerHTML = L.map((m) => { const [lop, chu] = MA_TT[m.tt] || MA_TT.mo, mo = this.maMo.has(m.ma); return `<div class="qt-nv">
      <div class="r"><b class="qt-vang qt-ma">${esc(m.ma)}</b><span class="${lop}">${chu}</span>
        <span class="dv-note">${m.daDung}${m.toiDa ? ` / ${m.toiDa}` : ""} lượt · ${m.het ? `hạn ${luc(m.het)}` : "không hạn"} · ${esc(m.tao.boi)} tạo ${luc(m.tao.luc)}</span>
        <button data-act="maAi" data-ma="${esc(m.ma)}"${mo ? ' class="on"' : ""} style="margin-left:auto">Ai đã dùng</button>
        <button data-act="maSua" data-ma="${esc(m.ma)}"${this.maSua && this.maSua.ma === m.ma ? ' class="on"' : ""}>Sửa</button>
        <button data-act="${m.tt === "tat" ? "maMoLai" : "maTat"}" data-ma="${esc(m.ma)}">${m.tt === "tat" ? "Mở lại" : "Tắt"}</button><button data-act="maXoa" data-ma="${esc(m.ma)}">Xóa</button></div>
      <div class="dv-note">Quà: ${esc(m.qua)}${m.loi ? ` · lời nhắn: "${esc(m.loi)}"` : ""}</div>
      ${mo ? (m.ai.length ? m.ai.map((d) => `<div class="qt-nkr"><span class="t">${luc(d.luc)}</span><span class="a">${esc(d.tk)}</span><span class="m">${esc(d.nv)}</span></div>`).join("") : `<div class="dv-note">Chưa ai dùng</div>`) : ""}</div>`; }).join("");
  }
  async taiMa() {
    const j = await this.goi("ma-qua", { viec: "ds" }, true);
    if (!j) return;
    this.maDs = j.ds;
    if (this.tab === "ma") this.veMa();
  }
  veKq() {
    const q = this.qua;
    if (!q.tim) return `<div class="dv-note" style="padding:2px 4px">Tìm món rồi bấm Thêm (thuốc, Thủy Tinh, Tiên Thảo Lộ, trang bị…)</div>`;
    if (!q.kq) return `<div class="dv-note" style="padding:2px 4px">Đang tìm…</div>`;
    if (!q.kq.length) return `<div class="dv-note" style="padding:2px 4px">Không thấy món nào</div>`;
    return q.kq.map((m) => `<div class="dv-it" data-act="themMon" data-k="${esc(m.k)}">${icon(m)}<div style="flex:1;min-width:0">${esc(m.n)}<small>${m.loai === "do" ? `trang bị · ${esc(m.ln)} · cấp ${m.lv}` : m.loai === "chong" ? "xếp chồng" : m.loai === "leBao" ? "lễ bao" : "1 ô"} · ${esc(m.k)}</small></div><button>Thêm</button></div>`).join("");
  }
  veChon() {
    const q = this.qua;
    if (!q.mon.length) return "";
    return `<div class="k">Quà sẽ gửi</div>` + q.mon.map((m, i) => `<div class="qt-mon">${icon(m)}<span style="flex:1">${esc(m.n)}</span>
      ${m.loai === "do" ? `<select data-in="qDong" data-i="${i}">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}"${m.dong === d ? " selected" : ""}>${d ? `${d} dòng` : "trắng"}</option>`).join("")}</select>
        <select data-in="qHe" data-i="${i}"><option value="-1">hệ ngẫu nhiên</option>${HE.map((n, s) => `<option value="${s}"${m.he === s ? " selected" : ""}>${n}</option>`).join("")}</select>` : ""}
      <span class="dv-note">số lượng</span><input data-in="qSo" data-i="${i}" type="number" min="1" max="${m.loai === "chong" ? 999 : m.loai === "do" ? 10 : 20}" value="${m.so}" style="width:56px">
      <button data-act="boMon" data-i="${i}" title="Bỏ món này">✕</button></div>`).join("");
  }

  // ---------- Cảnh báo gian lận (task 16): các lần backend cắt dữ liệu client gửi lên
  tabCb() {
    return `<div class="dv-note">Mỗi dòng là một lần hệ thống cắt dữ liệu client gửi lên vì vượt ngưỡng (backend/src/gioihan.js — GH). Ngưỡng chỉnh một chỗ: GH.nhip.killNen / killMoiGiay, GH.luu.capMoiPhut, GH.phong.mucMau… Thẻ mở thì ${DS_MS / 1000} giây tự tải lại.</div>
      <div class="r"><button data-act="cbTai">Làm mới</button><span class="dv-note qt-cb-dem"></span></div><div class="qt-cb"></div>`;
  }
  async taiCb() { const j = await this.goi("canh-bao", {}, true); if (j && this.on && this.tab === "cb") { this.cb = j; this.veCb(); } }
  veCb() {
    const box = this.el && this.el.querySelector(".qt-cb"), demEl = this.el && this.el.querySelector(".qt-cb-dem");
    if (!box || !this.cb) return;
    const TEN = { "nhip-kill": "Vượt số quái mỗi nhịp", "sat-thuong": "Sát thương phòng ải", "luu-cao": "Tăng cấp khi lưu", "vang": "Vàng tăng bất thường" };
    if (demEl) demEl.innerHTML = this.cb.dem && this.cb.dem.length
      ? "24 giờ: " + this.cb.dem.map((x) => `${esc(TEN[x.loai] || x.loai)} <b class="qt-vang">${so(x.n)}</b>`).join(" · ")
      : "24 giờ: chưa có cảnh báo";
    const hm = (s) => { const t = Date.parse(String(s || "").replace(" ", "T") + "Z"); return Number.isFinite(t) ? luc(t, true) : "—"; };
    box.innerHTML = this.cb.ds && this.cb.ds.length
      ? this.cb.ds.map((o) => `<div class="qt-nkr"><span class="t">${hm(o.luc)}</span><span class="l l-qt">${esc(TEN[o.loai] || o.loai)}</span><span class="a">${esc(o.ten || "")}</span><span class="m">${esc(o.chi_tiet || "")}</span></div>`).join("")
      : `<div class="dv-note">Không có cảnh báo nào.</div>`;
  }
  // ---------- Săn gian lận (F6): gộp cảnh báo + mẫu nhịp bất thường thành bảng xếp hạng nghi vấn
  // ---------- A: tab Báo lỗi ----------
  tabBl() {
    const loc = this.blLoc || "";
    return `<div class="dv-note">Báo lỗi người chơi gửi từ trong game (bảng <b>bao_loi</b>). Mới nhất trước, 50 dòng/trang. Không có luồng trả lời — chỉ đánh dấu "Đã đọc".</div>
      <div class="r">${[["", "Tất cả"], ["moi", "Mới"], ["da-doc", "Đã đọc"]].map(([k, n]) => `<button data-act="blLoc" data-k="${k}"${k === loc ? ' class="on"' : ""}>${n}</button>`).join("")}
        <button data-act="blTai" style="margin-left:auto">Làm mới</button></div><div class="qt-bl"></div>`;
  }
  async taiBl() {
    const j = await this.goi("bao-loi", { trangThai: this.blLoc || "", trang: this.blTrang || 1 }, true);
    if (j && this.on && this.tab === "bl") { this.bl = j; this.veBl(); }
  }
  veBl() {
    const box = this.el && this.el.querySelector(".qt-bl"); if (!box || !this.bl) return;
    const ds = this.bl.ds || [];
    box.innerHTML = ds.length ? ds.map((x) => `<div class="qt-bl-row" style="border-bottom:1px solid #3a3324;padding:6px 2px">
        <div><b>#${x.id}</b> · <span style="color:#f0d27a">${esc(x.tenNv || x.taiKhoan || "?")}</span> · ${esc(x.loai || "")}
          · map ${x.mapId} (${x.x},${x.y}) · <span style="opacity:.7">${esc(x.luc || "")}</span>
          ${x.trangThai === "da-doc" ? '<span style="color:#7fbf6a"> · đã đọc</span>' : `<button data-act="blDoc" data-id="${x.id}" style="margin-left:8px">Đã đọc</button>`}</div>
        <div style="white-space:pre-wrap;margin:4px 0 2px">${esc(x.noiDung || "")}</div>
        <div style="opacity:.6;font-size:11px">${esc(x.thietBi || "")} · build ${esc(x.banDung || "")}</div>
      </div>`).join("") : `<div class="dv-note">Chưa có báo lỗi nào${this.blLoc ? " ở mục này" : ""}.</div>`;
  }

  tabCongTac() {
    return `<div class="dv-note">Bật/tắt tính năng không cần deploy. Tắt thì máy chủ trả 503 "Tính năng đang tắt". Ủy thác mặc định TẮT — chỉ bật khi đã QA.</div><div class="r"><button data-act="ctacTai">Làm mới</button></div><div class="qt-ctac">Đang tải…</div>`;
  }
  async taiCongTac() { const j = await this.goi("cong-tac", {}, true); if (j && this.on && this.tab === "congtac") { this.ctac = j; this.veCongTac(); } }
  veCongTac() {
    const el = this.el && this.el.querySelector(".qt-ctac"); if (!el) return;
    const ds = (this.ctac && this.ctac.ds) || [];
    el.innerHTML = ds.length ? ds.map((x) => `<div class="r" style="align-items:center;gap:8px"><span style="flex:1">${x.moTa} <span class="dv-note">${x.ten}</span></span><button data-act="ctacDat" data-ten="${x.ten}" data-bat="${x.bat ? 0 : 1}" class="${x.bat ? "on" : ""}">${x.bat ? "Đang bật" : "Đang tắt"}</button></div>`).join("") : `<div class="dv-note">Không có công tắc.</div>`;
  }
  tabGl() {    const n = this.glNgay || 3;
    return `<div class="dv-note">Gộp cảnh báo (<b>canh_bao</b>) và mẫu nhịp bất thường (<b>so_nhip</b>) trong ${n} ngày. Điểm nghi vấn = cảnh báo × 2 + mẫu bất thường + tốc độ giết/cắt kill; từ 10 điểm vào danh sách nghi vấn (ngưỡng ở <b>GH.gianLan</b>).</div>
      <div class="r">${[1, 3, 7, 30].map((d) => `<button data-act="glNgay" data-n="${d}"${d === n ? ' class="on"' : ""}>${d} ngày</button>`).join("")}
        <button data-act="glTai" style="margin-left:auto">Làm mới</button><span class="dv-note qt-gl-dem"></span></div><div class="qt-gl"></div>`;
  }
  async taiGl() { const j = await this.goi("gian-lan", { ngay: this.glNgay || 3 }, true); if (j && this.on && this.tab === "gl") { this.gl = j; this.veGl(); } }
  veGl() {
    const box = this.el && this.el.querySelector(".qt-gl"), demEl = this.el && this.el.querySelector(".qt-gl-dem");
    if (!box || !this.gl) return;
    const g = this.gl;
    const hm = (s) => { const t = Date.parse(String(s || "").replace(" ", "T") + "Z"); return Number.isFinite(t) ? luc(t, true) : "—"; };
    if (demEl) demEl.innerHTML = `${so(g.canhBao.tong)} cảnh báo · ${g.nhip.mauBatThuong.length} mẫu bất thường · <b class="qt-vang">${g.nghiVan.length}</b> người nghi vấn`;
    const nguoi = g.nguoi && g.nguoi.length
      ? g.nguoi.slice(0, 40).map((x) => `<div class="qt-nkr"><span class="l l-qt">${so(x.diem)} điểm</span><span class="a">${esc(x.ten)}</span>
          <span class="m">${esc((x.lyDo || []).join(" · "))}${x.killGiayMax ? ` · cao nhất ${Number(x.killGiayMax).toFixed(1)} kill/giây` : ""}${x.cat ? ` · tổng cắt ${so(x.cat)}` : ""}</span></div>`).join("")
      : `<div class="dv-note">Không có người nào bị chấm điểm trong ${g.soNgay} ngày.</div>`;
    const mau = (g.nhip.mauBatThuong || []).slice(0, 40).map((x) => `<div class="qt-nkr"><span class="t">${hm(x.luc)}</span><span class="a">${esc(x.ten || "")}</span>
        <span class="m">bãi ${x.zone} · ${x.kill} kill / ${Number(x.giay).toFixed(1)} s${x.cat ? ` · cắt ${x.cat}` : ""} · cấp ${x.cap}</span></div>`).join("");
    const loai = (g.canhBao.theoLoai || []).map((x) => `${esc(x.loai)} <b class="qt-vang">${so(x.so)}</b>`).join(" · ");
    box.innerHTML = (loai ? `<div class="dv-note">Cảnh báo theo loại: ${loai}</div>` : "") +
      `<div class="k">Người nghi vấn (${g.nghiVan.length})</div>${nguoi}` +
      `<div class="k">Mẫu nhịp bất thường</div>${mau || `<div class="dv-note">Không có mẫu nào vượt ngưỡng.</div>`}`;
  }
  tabNk() {
    const N = this.nk, ngays = N.ngays.length ? N.ngays : [N.ngay || "hôm nay"];
    return `<div class="r"><select data-in="nkNgay">${ngays.map((d) => `<option value="${esc(d)}"${d === N.ngay ? " selected" : ""}>${esc(d)}</option>`).join("")}</select>
        <select data-in="nkLoai">${NHOM.map(([v, n]) => `<option value="${v}"${v === N.loai ? " selected" : ""}>${n}</option>`).join("")}</select>
        <input data-in="nkTk" placeholder="tài khoản" value="${esc(N.tk)}" style="width:110px" autocomplete="off">
        <input data-in="nkQ" placeholder="tìm chữ (tên, món, IP…)" value="${esc(N.q)}" style="flex:1" autocomplete="off"><button data-act="nkXem">Xem</button>
        <label class="qt-tu" title="Đang xem ngày mới nhất: mỗi ${NK_MS / 1000} giây tự tải dòng mới (tô sáng)"><input type="checkbox" data-in="nkTu"${N.tu ? " checked" : ""}> Tự cập nhật</label></div>
      <div class="dv-note qt-nk-dem"></div><div class="qt-nk"></div>`;
  }
  veNk() {
    const box = this.el && this.el.querySelector(".qt-nk"), dem = this.el && this.el.querySelector(".qt-nk-dem"), N = this.nk;
    if (!box) return;
    if (!N.ds) { box.innerHTML = `<div class="dv-note">Đang tải…</div>`; return; }
    dem.textContent = N.tong ? `${so(N.tong)} dòng khớp${N.tong > N.ds.length ? ` — hiện ${so(N.ds.length)} dòng mới nhất` : ""}` : "";
    box.innerHTML = N.ds.length ? N.ds.map((o, i) => `<div class="qt-nkr${N.moi && N.moi.has(o) ? " moi" : ""}"><span class="t">${luc(o.t, true)}</span><span class="l l-${esc(o.l)}">${esc(LOAI[o.l] || o.l)}</span>
      <span class="a" data-act="nkTkLoc" data-tk="${esc(o.tk || "")}">${esc(o.tk || "")}</span><span class="m">${o.nv ? `<b>${esc(o.nv)}</b> ` : ""}${this.monChu(o, i)}${o.ip ? ` <small>· ${esc(o.ip)}</small>` : ""}</span></div>`).join("")
      : `<div class="dv-note">Không có dòng nào${N.ngay ? ` ngày ${esc(N.ngay)}` : ""}</div>`;
    box.onmousemove = (e) => { const t = e.target.closest(".qt-nkm"), L = t && (N.ds[t.dataset.i] || {}).mon, m = L && L[t.dataset.j]; if (m) this.api.tipMon(m, e); else this.api.anTip(); };
    box.onmouseleave = () => this.api.anTip();
  }
  // câu nhật ký o (dòng thứ i): tên món có bản chụp (o.mon) tô màu — xanh nếu có dòng xanh — trỏ vào xem ô xem món; tên không thấy trong câu
  // thì thêm ở cuối. Tìm lần lượt từ chỗ tên trước (giao dịch: món đưa rồi món nhận, đúng thứ tự trong câu)
  monChu(o, i) {
    let s = esc(o.m), tu = 0, them = "";
    (o.mon || []).forEach((m, j) => {
      const x = m && ItemDB.item(m.k); if (!x) return;
      const ten = esc(String(x.n || m.k).trim()), the = `<span class="qt-nkm${(m.d || []).length ? " x" : ""}" data-i="${i}" data-j="${j}">${ten}</span>`, at = s.indexOf(ten, tu);
      if (at < 0) { them += " " + the; return; }
      s = s.slice(0, at) + the + s.slice(at + ten.length); tu = at + the.length;
    });
    return s + them;
  }

  tabTb() {
    return `<div class="r"><input data-in="tb" maxlength="200" placeholder="Nội dung thông báo tới mọi người đang chơi" style="flex:1" autocomplete="off"><button data-act="guiTb">Gửi</button></div>
      <div class="dv-note">Hiện ở khung chat (tin hệ thống) và dòng chữ vàng giữa trên màn hình của mọi người đang chơi; người vào game sau đó không thấy.</div>
      <div class="k" style="margin-top:8px">Ghim ở khung chat</div>
      <div class="r"><input data-in="ghim" maxlength="200" placeholder="Nội dung ghim (mã quà, sự kiện mới…)" style="flex:1" autocomplete="off"><button data-act="ghim">Ghim</button><button data-act="boGhim">Bỏ ghim</button></div>
      <div class="dv-note qt-ghim-nay">…</div>
      <div class="k" style="margin-top:6px">Đã gửi hôm nay</div><div class="qt-tb-ds"></div>`;
  }
  // ghim ở khung chat (anh 03/11 — may-chu/quan-tri.js ghim): dòng [Ghim] đầu khung chat của mọi người, cả người vào game sau; ghim mới thay ghim cũ
  async xemGhim() {
    const j = await this.goi("ghim", {}, true), el = this.el && this.el.querySelector(".qt-ghim-nay");
    if (!el || this.tab !== "tb") return;
    el.innerHTML = j && j.ghim && j.ghim.t ? `Đang ghim: <span class="qt-vang">${esc(j.ghim.t)}</span> — ghim mới sẽ thay dòng này` : "Chưa ghim gì. Ghim hiện ở đầu khung chat của mọi người (cả người vào game sau); người chơi bấm × thì ẩn trên máy họ tới khi có ghim mới.";
  }
  async xemTb() {
    this.xemGhim();
    const j = await this.goi("nhat-ky", { loai: ["tb"], n: 30 }, true), box = this.el && this.el.querySelector(".qt-tb-ds");
    if (!box || this.tab !== "tb") return;
    box.innerHTML = j && j.ds.length ? j.ds.map((o) => `<div class="qt-nkr"><span class="t">${luc(o.t, true)}</span><span class="a">${esc(o.tk)}</span><span class="m">${esc(o.m)}</span></div>`).join("") : `<div class="dv-note">Chưa có</div>`;
  }

  // ---------- tải từ máy chủ ----------
  async taiDs() {
    const j = await this.goi("ds", {}, true);
    if (!j || !this.on) return;
    this.ds = j.ds; this.may = j.may; this.veMay();
    if (this.tab === "nguoi") this.veDs();
    if (this.tab === "cb") this.taiCb();
  }
  async taiCt(ten) {
    const j = await this.goi("tk", { ten });
    if (!j || ten !== this.chon) return;
    this.ct = j.tk;
    if (this.tab === "nguoi") this.veCt();
  }
  // tu: tự cập nhật (tuNk) — lỗi không báo; dòng chưa có ở lần tải trước tô sáng (N.moi); đang cuộn xuống: giữ đúng chỗ đang xem (dòng mới thêm ở đầu)
  async xemNk(tu) {
    const N = this.nk;
    if (tu && this.nkDang) return;
    this.nkDang = true;
    const j = await this.goi("nhat-ky", { ngay: N.ngay || undefined, loai: N.loai ? N.loai.split(",") : undefined, tk: N.tk || undefined, q: N.q || undefined }, tu).finally(() => { this.nkDang = false; });
    if (!j) return;
    const khoa = (o) => o.t + "|" + o.l + "|" + (o.tk || "") + "|" + o.m, cu = tu && N.ds ? new Set(N.ds.map(khoa)) : null;
    N.moi = cu ? new Set(j.ds.filter((o) => !cu.has(khoa(o)))) : null;
    if (tu && N.ds && !N.moi.size && j.tong === N.tong) return; // không có gì mới: khỏi vẽ lại
    Object.assign(N, { ngay: j.ngay, ngays: j.ngays, ds: j.ds, tong: j.tong });
    if (this.tab !== "nk") return;
    const ng = this.el.querySelector('[data-in="nkNgay"]');
    if (ng && !ng.querySelector(`option[value="${j.ngay}"]`)) return this.render();
    const box = this.el.querySelector(".qt-nk"), top = box ? box.scrollTop : 0, cao = box ? box.scrollHeight : 0;
    this.veNk();
    if (box && top > 0) box.scrollTop = top + (box.scrollHeight - cao);
  }
  // tự cập nhật nhật ký (NK_MS): bảng mở ở thẻ Nhật ký, ô Tự cập nhật bật, đang xem ngày mới nhất
  tuNk() {
    const N = this.nk;
    if (!this.on || this.tab !== "nk" || !N.tu || !N.ds || (N.ngays.length && N.ngay !== N.ngays[0])) return;
    this.xemNk(true);
  }
  timMon() {
    clearTimeout(this.timHen);
    const q = this.qua; if (!q) return;
    q.kq = null;
    const box = this.el.querySelector(".qt-kq"); if (box) box.innerHTML = this.veKq();
    if (!q.tim) return;
    this.timHen = setTimeout(async () => {
      const tim = q.tim, j = await this.goi("mon", { q: tim }, true);
      if (this.qua !== q || q.tim !== tim) return;
      q.kq = j ? j.ds : [];
      const b = this.el.querySelector(".qt-kq"); if (b) b.innerHTML = this.veKq();
    }, TIM_MS);
  }

  // ---------- nhập / bấm ----------
  nhap(t, xong) {
    const k = t.dataset.in, v = t.value;
    if (!k) return;
    if (k === "q" || k === "kieu") { this.loc[k] = v; this.veDs(); return; }
    if (k === "nkNgay") { this.nk.ngay = v; this.nk.ds = null; this.veNk(); this.xemNk(); return; }
    if (k === "nkLoai") { this.nk.loai = v; this.xemNk(); return; }
    if (k === "nkTu") { this.nk.tu = t.checked ? 1 : 0; if (t.checked) this.xemNk(true); return; }
    if (k === "nkTk" || k === "nkQ") { this.nk[k === "nkTk" ? "tk" : "q"] = v.trim(); if (xong) this.xemNk(); return; }
    const q = this.qua; if (!q) return;
    if (k === "qTien") { q.tien = Math.max(0, Math.floor(+v || 0)); const n = this.el.querySelector(".qt-qtien"); if (n) n.textContent = q.tien ? fmtMoney(q.tien) : ""; }
    else if (k === "qXu") q.xu = Math.max(0, Math.floor(+v || 0));
    else if (k === "qLoi") q.loi = v;
    else if (k === "qTim") { q.tim = v.trim(); this.timMon(); }
    else if (k === "qSo" || k === "qDong" || k === "qHe") {
      const m = q.mon[t.dataset.i | 0]; if (!m) return;
      if (k === "qSo") m.so = Math.max(1, Math.floor(+v || 1)); else if (k === "qDong") m.dong = v | 0; else m.he = +v;
    }
  }
  val(k) { const i = this.el.querySelector(`[data-in="${k}"]`); return i ? i.value.trim() : ""; }

  async act(a, t) {
    const api = this.api, ct = this.ct;
    switch (a) {
      case "dong": return this.toggle(false);
      case "moi": this.bao(""); return this.taiDs();
      case "taoTk": this.taoTk = !this.taoTk; return this.render();
      case "baoTri": this.btForm = !this.btForm; return this.render();
      case "lhTai": this.bao(""); return this.taiLich();
      case "cbTai": this.bao(""); return this.taiCb();
      case "glTai": this.bao(""); return this.taiGl();
      case "glNgay": this.glNgay = Number(t.dataset.n) || 3; this.render(); return this.taiGl();
      case "blTai": this.bao(""); return this.taiBl();
      case "ctacTai": this.bao(""); return this.taiCongTac();
      case "ctacDat": { const j = await this.goi("cong-tac", { ten: t.dataset.ten, bat: t.dataset.bat === "1" }); if (j) { this.bao(j.msg || ""); this.ctac = j; this.veCongTac(); } return; }
      case "blLoc": this.blLoc = t.dataset.k || ""; this.blTrang = 1; this.render(); return this.taiBl();
      case "blDoc": {
        const j = await this.goi("bao-loi-doc", { id: Number(t.dataset.id) | 0 });
        if (j) { this.bao(`Đã đánh dấu #${t.dataset.id} là đã đọc`); await this.taiBl(); }
        return;
      }
      case "lhLuu": case "lhMac": {
        const id = t.dataset.id, x = this.lich && this.lich.ds.find((d) => d.id === id); if (!x) return;
        if (a === "lhMac") {
          if (!(await api.hoi(`Đưa lịch <color=yellow>${esc(x.ten)}<color> về mặc định (cấu hình máy chủ)?`, "Xác nhận", "Hủy bỏ"))) return;
          const j = await this.goi("lich-hd", { viec: "macDinh", id }); if (!j) return;
          this.lich = j; this.veLich(); return this.bao(`Đã đưa lịch ${x.ten} về mặc định`);
        }
        const b = this.docLich(id); if (!b) return;
        const moTa = x.kieu === "pq" ? `quay ${b.quay}, nhận tới ${b.hetNhan} (áp dụng từ ngày mai)` : `giờ ${b.gio}`;
        if (!(await api.hoi(`Lưu lịch <color=yellow>${esc(x.ten)}<color>: ${b.bat ? "" : "<color=red>TẠM DỪNG<color> · "}${esc(moTa)}?<enter>Áp dụng ngay, không cần khởi động lại máy chủ.`, "Lưu", "Hủy bỏ"))) return;
        const j = await this.goi("lich-hd", { viec: "luu", ...b }); if (!j) return;
        this.lich = j; this.veLich(); this.bao(`Đã lưu lịch ${x.ten}`); return api.msg(`Quản trị: đã lưu lịch ${x.ten}`);
      }
      case "btBat": case "btTat": {
        if (a === "btTat") {
          if (!(await api.hoi("Tắt bảo trì — mở máy chủ cho mọi người vào ngay?", "Xác nhận", "Hủy bỏ"))) return;
          const j = await this.goi("bao-tri", { bat: false }); if (!j) return;
          this.bao("Đã tắt bảo trì — mọi người vào được"); this.btForm = false; return this.taiDs().then(() => this.render());
        }
        const g = /^(\d{1,2}):(\d{2})$/.exec(this.val("btGio")), d = /^(\d{1,2})\/(\d{1,2})$/.exec(this.val("btNgay"));
        if (!g || !d || +g[1] > 23 || +g[2] > 59) return this.bao("Giờ dạng 13:00, ngày dạng 01/11", true);
        const nam = new Date(Date.now() + 7 * 3600e3).getUTCFullYear(), den = Date.UTC(nam, +d[2] - 1, +d[1], +g[1] - 7, +g[2]);
        if (!(den > Date.now())) return this.bao("Giờ mở đã qua — chọn giờ sau bây giờ", true);
        if (!(await api.hoi(`Bật bảo trì tới <color=yellow>${p2(+g[1])}:${g[2]} ngày ${p2(+d[1])}/${p2(+d[2])}<color> (giờ Việt Nam)?<enter>Chỉ tài khoản quản trị vào được game; người đang chơi bị đưa về màn đăng nhập.`, "Xác nhận", "Hủy bỏ"))) return;
        const j = await this.goi("bao-tri", { bat: true, den, loi: this.val("btLoi") }); if (!j) return;
        this.bao(`Đã bật bảo trì — ${j.baoTri ? j.baoTri.cau : ""}`); api.msg("Quản trị: đã bật bảo trì"); this.btForm = false; return this.taiDs().then(() => this.render());
      }
      case "boHack": {
        if (!ct || !(await api.hoi(`Xóa cờ nghi tăng tốc của <color=yellow>${rt(ct.ten)}<color>? (nhật ký vẫn giữ)`, "Xác nhận", "Hủy bỏ"))) return;
        const j = await this.goi("xu-ly", { viec: "bo-hack", ten: ct.ten, lyDo: this.val("lyDo") }); if (!j) return;
        this.bao(j.msg); this.taiDs(); return this.taiCt(ct.ten);
      }
      // đổi mật khẩu của chính tài khoản quản trị đang dùng bảng (anh 29/10 "quản lý sever thêm cái đổi mk" — bảng không đổi mật khẩu tài khoản
      // quản trị): cần mật khẩu hiện tại; máy chủ giữ phiên đang dùng (may-chu/quan-tri.js doi-mk-minh)
      case "mkToi": this.mkToi = !this.mkToi; return this.render();
      case "mkToiGui": {
        const cu = this.val("mkCu"), mk = this.val("mkMoi"), lai = this.val("mkLai"), me = (api.me() || {}).ten || "";
        if (!cu) return this.bao("Nhập mật khẩu hiện tại", true);
        if (mk.length < 4) return this.bao("Mật khẩu mới cần ít nhất 4 ký tự", true);
        if (mk !== lai) return this.bao("Nhập lại mật khẩu mới chưa khớp", true);
        if (mk === cu) return this.bao("Mật khẩu mới giống mật khẩu hiện tại", true);
        if (!(await api.hoi(`Đổi mật khẩu tài khoản <color=yellow>${rt(me)}<color> của bạn?<enter>Lần đăng nhập sau dùng mật khẩu mới.`, "Xác nhận", "Hủy bỏ"))) return;
        const j = await this.goi("xu-ly", { viec: "doi-mk-minh", cu, mk });
        if (!j) return;
        this.bao(j.msg); api.msg(`Quản trị: ${j.msg}`); this.mkToi = false; return this.render();
      }
      case "taoTkGui": {
        const ten = this.val("tkTen"), mk = this.val("tkMk");
        if (!ten || !mk) return this.bao("Nhập tên và mật khẩu cho tài khoản mới", true);
        const j = await this.goi("xu-ly", { viec: "tao", ten, mk });
        if (!j) return;
        this.bao(j.msg); this.taoTk = false; this.render(); return this.taiDs();
      }
      case "chon": {
        const ten = t.dataset.ten;
        if (this.chon !== ten) { this.chon = ten; this.ct = null; this.xemDo.clear(); this.qua = null; }
        this.veDs(); this.veCt(); return this.taiCt(ten);
      }
      case "ctMoi": return this.chon && this.taiCt(this.chon);
      case "lamMau": { // anh 09/11 — chụp đồ + kỹ năng của nhân vật này làm mẫu cho bot Tống Kim cùng phái
        const j = ct && (await this.goi("xu-ly", { viec: "mau-bot", ten: ct.ten, o: t.dataset.o | 0 }));
        if (j) { this.mauBot = j.ds; this.bao(j.msg); api.msg(`Quản trị: ${j.msg}`); }
        return;
      }
      case "boMau": {
        const x = (this.mauBot || []).find((m) => m.i === (t.dataset.i | 0)); if (!x) return;
        if (!(await api.hoi(`Xóa mẫu bot <color=yellow>${rt(x.ten)}<color>?`, "Xóa", "Hủy bỏ"))) return;
        const j = await this.goi("xu-ly", { viec: "bo-mau-bot", i: x.i });
        if (j) { this.mauBot = j.ds; this.veMau(); this.bao(j.msg); }
        return;
      }
      case "xoaTk": { // anh 09/11 "cho admin quyền xóa tài khoản" — máy chủ chuyển tệp sang du-lieu/da-xoa (cứu được nếu xóa nhầm)
        if (!ct) return;
        const lyDo = this.val("lyDo");
        if (!(await api.hoi(`<color=red>XÓA<color> tài khoản <color=yellow>${rt(ct.ten)}<color> cùng toàn bộ nhân vật?<enter>Người đó bị đưa ra khỏi game và không đăng nhập được nữa.`, "Xóa", "Hủy bỏ"))) return;
        const j = await this.goi("xu-ly", { viec: "xoa-tk", ten: ct.ten, lyDo });
        if (!j) return;
        this.bao(j.msg); api.msg(`Quản trị: ${j.msg}`);
        this.chon = null; this.ct = null; this.xemDo.clear(); this.qua = null;
        this.veCt(); return this.taiDs();
      }
      case "da": case "khoa": case "moKhoa": case "doiMk": {
        if (!ct) return;
        const lyDo = this.val("lyDo"), gio = +this.val("gio") || 0, mk = this.val("mk");
        if (a === "doiMk" && mk.length < 4) return this.bao("Mật khẩu mới cần ít nhất 4 ký tự", true);
        const han = (KHOA_GIO.find(([v]) => v === gio) || [0, "vĩnh viễn"])[1].toLowerCase();
        const cau = { da: `Đưa <color=yellow>${rt(ct.ten)}<color> ra khỏi game?`, khoa: `Khóa tài khoản <color=yellow>${rt(ct.ten)}<color> ${rt(han)}?`,
          moKhoa: `Mở khóa tài khoản <color=yellow>${rt(ct.ten)}<color>?`, doiMk: `Đổi mật khẩu tài khoản <color=yellow>${rt(ct.ten)}<color>? Tài khoản đó sẽ bị đăng xuất.` }[a];
        if (!(await api.hoi(cau + (lyDo && (a === "da" || a === "khoa") ? `<enter>Lý do: ${rt(lyDo)}` : ""), "Xác nhận", "Hủy bỏ"))) return;
        const j = await this.goi("xu-ly", { viec: { da: "da", khoa: "khoa", moKhoa: "mo-khoa", doiMk: "doi-mk" }[a], ten: ct.ten, lyDo, gio, mk });
        if (!j) return;
        this.bao(j.msg); api.msg(`Quản trị: ${j.msg}`);
        this.taiDs(); return this.taiCt(ct.ten);
      }
      case "xemDo": { const o = t.dataset.o | 0; if (this.xemDo.has(o)) this.xemDo.delete(o); else this.xemDo.add(o); return this.veCt(); }
      // nút bỏ chọn (blur): Esc tới game -> đóng khung soi đồ (nằm trên bảng) thay vì đóng bảng (keydown của bảng)
      case "soiDo": { const j = ct && (await this.goi("soi", { ten: ct.ten, o: t.dataset.o | 0 })); if (j) { t.blur(); api.soiDo(j.nv); } return; }
      case "moQua": { const o = t.dataset.o | 0; this.qua = this.qua && this.qua.o === o ? null : { o, mon: [], tien: 0, xu: 0, loi: "", tim: "", kq: [] }; return this.veCt(); }
      case "dongQua": this.qua = null; return this.veCt();
      case "themMon": {
        const q = this.qua, m = q && (q.kq || []).find((x) => x.k === t.dataset.k);
        if (!m) return;
        if (q.mon.length >= 20) return this.bao("Mỗi lần gửi tối đa 20 món", true);
        q.mon.push({ ...m, so: 1, dong: m.loai === "do" ? 3 : 0, he: -1 });
        const b = this.el.querySelector(".qt-chon"); if (b) b.innerHTML = this.veChon();
        return;
      }
      case "boMon": { const q = this.qua; if (!q) return; q.mon.splice(t.dataset.i | 0, 1); const b = this.el.querySelector(".qt-chon"); if (b) b.innerHTML = this.veChon(); return; }
      case "guiQua": {
        const q = this.qua, h = ct && ct.nv.find((x) => x.o === q.o);
        if (!q || !h) return;
        const ds = [...q.mon.map((m) => `${m.so} ${m.n}${m.loai === "do" ? ` (${m.dong ? `${m.dong} dòng` : "trắng"}${m.he >= 0 ? `, ${HE[m.he]}` : ""})` : ""}`),
          ...(q.tien ? [fmtMoney(q.tien)] : []), ...(q.xu ? [`${so(q.xu)} Xu`] : [])];
        if (!ds.length) return this.bao("Chưa chọn quà", true);
        if (!(await api.hoi(`Gửi cho <color=yellow>${rt(h.name)}<color> (${rt(ct.ten)}):<enter>${ds.map(rt).join(", ")}${q.loi ? `<enter>Lời nhắn: ${rt(q.loi)}` : ""}`, "Gửi quà", "Hủy bỏ"))) return;
        const j = await this.goi("qua", { ten: ct.ten, o: q.o, tien: q.tien, xu: q.xu, loi: q.loi, mon: q.mon.map((m) => ({ k: m.k, n: m.so, ...(m.loai === "do" ? { dong: m.dong, he: m.he } : {}) })) });
        if (!j) return;
        this.bao(`${j.msg}: ${j.ds.join(", ")}`); api.msg(`Quản trị: ${j.msg}`);
        this.qua = null; return this.taiCt(ct.ten);
      }
      case "taoMa": {
        const q = this.maForm, ma = this.val("maTen"), toiDa = Math.max(0, Math.floor(+this.val("maLuot") || 0)), ngay = +this.val("maNgay") || 0;
        const ds = [...q.mon.map((m) => `${m.so} ${m.n}${m.loai === "do" ? ` (${m.dong ? `${m.dong} dòng` : "trắng"}${m.he >= 0 ? `, ${HE[m.he]}` : ""})` : ""}`),
          ...(q.tien ? [fmtMoney(q.tien)] : []), ...(q.xu ? [`${so(q.xu)} Xu`] : [])];
        if (!ds.length) return this.bao("Chưa chọn quà cho mã", true);
        const han = (MA_HAN.find(([v]) => v === ngay) || [0, "không hạn"])[1].toLowerCase();
        if (!(await api.hoi(`Tạo mã kích hoạt <color=yellow>${ma ? rt(ma.toUpperCase()) : "(tự sinh)"}<color>:<enter>${ds.map(rt).join(", ")}<enter>${toiDa ? `${toiDa} lượt` : "Không giới hạn lượt"} · ${rt(han)}`, "Tạo mã", "Hủy bỏ"))) return;
        const j = await this.goi("ma-qua", { viec: "tao", ma, toiDa, ngay, tien: q.tien, xu: q.xu, loi: q.loi, mon: q.mon.map((m) => ({ k: m.k, n: m.so, ...(m.loai === "do" ? { dong: m.dong, he: m.he } : {}) })) });
        if (!j) return;
        this.bao(`${j.msg} — đưa mã này cho người chơi nhập ở Lễ quan`); api.msg(`Quản trị: ${j.msg}`);
        this.maForm = { o: -1, mon: [], tien: 0, xu: 0, loi: "", tim: "", kq: [] };
        return this.render();
      }
      // quà toàn máy chủ (anh 04/11): dùng các dòng chọn quà của thẻ (this.maForm) — vào thẳng nhân vật (may-chu/quan-tri.js quaTat)
      case "guiTat": {
        const q = this.maForm, ai = this.val("quaAi") === "dang" ? "dang" : "tat";
        const ds = [...q.mon.map((m) => `${m.so} ${m.n}${m.loai === "do" ? ` (${m.dong ? `${m.dong} dòng` : "trắng"}${m.he >= 0 ? `, ${HE[m.he]}` : ""})` : ""}`),
          ...(q.tien ? [fmtMoney(q.tien)] : []), ...(q.xu ? [`${so(q.xu)} Xu`] : [])];
        if (!ds.length) return this.bao("Chưa chọn quà", true);
        if (!(await api.hoi(`Gửi quà cho <color=yellow>${ai === "dang" ? "mọi nhân vật đang chơi" : "MỌI nhân vật của mọi tài khoản"}<color>:<enter>${ds.map(rt).join(", ")}${q.loi ? `<enter>Lời nhắn: ${rt(q.loi)}` : ""}<enter>Vào thẳng hành trang, không thu hồi được.`, "Gửi toàn máy chủ", "Hủy bỏ"))) return;
        const j = await this.goi("qua-tat", { ai, tien: q.tien, xu: q.xu, loi: q.loi, mon: q.mon.map((m) => ({ k: m.k, n: m.so, ...(m.loai === "do" ? { dong: m.dong, he: m.he } : {}) })) });
        if (!j) return;
        this.bao(`${j.msg}: ${j.ds.join(", ")}`); api.msg(`Quản trị: ${j.msg}`);
        this.maForm = { o: -1, mon: [], tien: 0, xu: 0, loi: "", tim: "", kq: [] };
        return this.render();
      }
      // quản lý nhân vật (anh 04/11): giải kẹt / tăng cấp / đổi phái — tài khoản thường
      case "giaiKet": case "tangCap": case "doiPhai": {
        const o = t.dataset.o | 0, h = ct && ct.nv.find((x) => x.o === o);
        if (!h) return;
        let b = { ten: ct.ten, o }, cau = "";
        if (a === "giaiKet") { b.viec = "giai-ket"; cau = `Đưa <color=yellow>${rt(h.name)}<color> về Ba Lăng huyện?<enter>Đang chơi thì chuyển ngay; không chơi thì lần vào game sau đứng ở Ba Lăng.`; }
        else if (a === "tangCap") {
          const lv = Math.floor(+this.val("qlLv" + o) || 0);
          if (!(lv > h.lvl)) return this.bao(`Nhập cấp mới lớn hơn cấp hiện tại (${h.lvl})`, true);
          if (lv > 200) return this.bao("Cấp tối đa là 200", true);
          b = { ...b, viec: "cap", lv }; cau = `Nâng <color=yellow>${rt(h.name)}<color> từ cấp ${h.lvl} lên cấp ${lv}?<enter>Kinh nghiệm của cấp về 0.`;
        } else {
          const v = this.val("qlFac" + o), F = (this.api.factions ? this.api.factions() : []).find((f) => String(f.id) === v);
          if (!F) return this.bao("Chọn môn phái cần chuyển", true);
          b = { ...b, viec: "phai", fac: F.id };
          cau = `Chuyển <color=yellow>${rt(h.name)}<color> sang <color=yellow>${rt(F.n)}<color> (hệ ${HE[F.series]})?<enter>Võ công phái cũ và sách 90 / 120 đã học bị bỏ, điểm kỹ năng trả lại để cộng lại.${ct.dang ? "<enter>Người này đang chơi — sẽ bị đưa ra màn đăng nhập." : ""}`;
        }
        if (!(await api.hoi(cau, "Xác nhận", "Hủy bỏ"))) return;
        const j = await this.goi("xu-ly", b);
        if (!j) return;
        this.bao(j.msg); api.msg(`Quản trị: ${j.msg}`);
        this.taiDs(); return this.taiCt(ct.ten);
      }
      case "maAi": { const k = t.dataset.ma; if (this.maMo.has(k)) this.maMo.delete(k); else this.maMo.add(k); return this.veMa(); }
      // Sửa mã (anh 09/11): nạp mã vào khung tạo mã ở đầu thẻ
      case "maSua": {
        const j = await this.goi("ma-qua", { viec: "lay", ma: t.dataset.ma });
        if (!j) return;
        this.maSua = { ma: j.ma, toiDa: j.toiDa, daDung: j.daDung, het: j.het };
        this.maForm = { o: -1, mon: j.mon, tien: j.tien, xu: j.xu, loi: j.loi, tim: "", kq: [] };
        this.render();
        const b = this.el.querySelector(".dv-body"); if (b) b.scrollTop = 0;
        return this.bao(`Đang sửa mã ${j.ma} ở đầu thẻ`);
      }
      case "huySua": this.bao(""); return this.boSua();
      case "luuMa": {
        const S = this.maSua, q = this.maForm; if (!S) return;
        const toiDa = Math.max(0, Math.floor(+this.val("maLuot") || 0)), v = this.val("maNgay"), ngay = v === "giu" ? "giu" : +v || 0;
        const ds = [...q.mon.map((m) => `${m.so} ${m.n}${m.loai === "do" ? ` (${m.dong ? `${m.dong} dòng` : "trắng"}${m.he >= 0 ? `, ${HE[m.he]}` : ""})` : ""}`),
          ...(q.tien ? [fmtMoney(q.tien)] : []), ...(q.xu ? [`${so(q.xu)} Xu`] : [])];
        if (!ds.length) return this.bao("Chưa chọn quà cho mã", true);
        const han = (this.hanSua(S).find(([x]) => String(x) === v) || [0, ""])[1];
        if (!(await api.hoi(`Lưu thay đổi mã <color=yellow>${rt(S.ma)}<color>:<enter>${ds.map(rt).join(", ")}<enter>${toiDa ? `${toiDa} lượt` : "Không giới hạn lượt"} · ${rt(han)}`, "Lưu", "Hủy bỏ"))) return;
        const j = await this.goi("ma-qua", { viec: "sua", ma: S.ma, toiDa, ngay, tien: q.tien, xu: q.xu, loi: q.loi, mon: q.mon.map((m) => ({ k: m.k, n: m.so, ...(m.loai === "do" ? { dong: m.dong, he: m.he } : {}) })) });
        if (!j) return;
        this.bao(j.msg); api.msg(`Quản trị: ${j.msg}`);
        return this.boSua();
      }
      case "maTat": case "maMoLai": case "maXoa": {
        const k = t.dataset.ma;
        if (a === "maXoa" && !(await api.hoi(`Xóa mã <color=yellow>${rt(k)}<color>? Người chơi sẽ không nhập được mã này nữa.`, "Xóa", "Hủy bỏ"))) return;
        const j = await this.goi("ma-qua", { viec: { maTat: "tat", maMoLai: "mo", maXoa: "xoa" }[a], ma: k });
        if (!j) return;
        this.bao(j.msg);
        if (a === "maXoa" && this.maSua && this.maSua.ma === k) return this.boSua();
        return this.taiMa();
      }
      case "nkXem": { this.nk.tk = this.val("nkTk"); this.nk.q = this.val("nkQ"); return this.xemNk(); }
      case "nkTkLoc": { if (!t.dataset.tk) return; this.nk.tk = t.dataset.tk; this.render(); return this.xemNk(); }
      case "guiTb": {
        const text = this.val("tb");
        if (!text) return this.bao("Nhập nội dung thông báo", true);
        if (!(await api.hoi(`Gửi thông báo tới mọi người đang chơi?<enter><color=yellow>${rt(text)}<color>`, "Gửi", "Hủy bỏ"))) return;
        const j = await this.goi("thong-bao", { t: text });
        if (!j) return;
        this.bao(j.msg);
        const i = this.el.querySelector('[data-in="tb"]'); if (i) i.value = "";
        return this.xemTb();
      }
      case "ghim": case "boGhim": {
        const text = a === "ghim" ? this.val("ghim") : "";
        if (a === "ghim" && !text) return this.bao("Nhập nội dung ghim", true);
        if (!(await api.hoi(a === "ghim" ? `Ghim lên đầu khung chat của mọi người?<enter><color=yellow>${rt(text)}<color>` : "Bỏ dòng ghim ở khung chat của mọi người?", a === "ghim" ? "Ghim" : "Bỏ ghim", "Hủy bỏ"))) return;
        const j = await this.goi("ghim", a === "ghim" ? { t: text } : { bo: 1 });
        if (!j) return;
        this.bao(j.msg);
        const i = this.el.querySelector('[data-in="ghim"]'); if (i && a === "ghim") i.value = "";
        return this.xemTb();
      }
    }
  }
}
