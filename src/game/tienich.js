// TIỆN ÍCH CÁ NHÂN (F9–F16) — bảng nổi gọn, tự chứa CSS, mở bằng Ctrl+I.
// Dữ liệu đều do MÁY CHỦ trả (backend/src/api/tienich.js, tocao.js, banbe.js, loinnhan.js, diemdanh.js):
// phiên đang chơi, thống kê 7 ngày, hoạt động sắp tới, điểm danh, bạn bè, tin nhắn ngoại tuyến, tố cáo.
import { Net } from "./net.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const so = (n) => Number(n || 0).toLocaleString("vi-VN");
const gio = (s) => `${Math.floor((Number(s) || 0) / 3600)}g ${String(Math.floor(((Number(s) || 0) % 3600) / 60)).padStart(2, "0")}p`;
const ngayVN = (ng) => String(ng || "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$2/$3");
const TABS = [["phien", "Phiên"], ["tuan", "7 ngày"], ["hd", "Hoạt động"], ["dd", "Điểm danh"], ["bb", "Bạn bè"], ["tin", "Tin nhắn"], ["tc", "Tố cáo"]];

const CSS = `
.ti{position:fixed;right:16px;bottom:16px;width:430px;max-height:72vh;display:flex;flex-direction:column;z-index:2147483000;
  background:linear-gradient(#1b1710,#12100b);color:#e8ddc6;border:1px solid #6b5631;border-radius:8px;
  box-shadow:0 10px 30px rgba(0,0,0,.6);font:13px/1.45 var(--font)}
.ti-head{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #3d3220;flex-wrap:wrap}
.ti-head b{color:#e7c477;font-weight:600;margin-right:auto}
.ti-tab{padding:3px 8px;border:1px solid #4b3d24;border-radius:5px;background:#191510;color:#cfc2a4;cursor:pointer}
.ti-tab.on{background:#3a2f1a;color:#ffdf9e;border-color:#a8873f}
.ti-x{border:0;background:none;color:#c9b98f;font-size:16px;cursor:pointer;padding:0 4px}
.ti-body{padding:10px;overflow:auto;display:flex;flex-direction:column;gap:8px}
.ti-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ti-k{color:#a99a78;min-width:86px}
.ti-v{color:#f1e6cf}
.ti-card{border:1px solid #3a2f1c;border-radius:6px;padding:7px 9px;background:#17130d}
.ti-note{color:#9c8f74;font-size:12px}
.ti-btn{padding:4px 10px;border-radius:5px;border:1px solid #8a6d33;background:#2c2414;color:#f0d79b;cursor:pointer}
.ti-btn:disabled{opacity:.5;cursor:default}
.ti-in{flex:1;min-width:80px;background:#0e0c08;border:1px solid #4b3d24;color:#efe3c9;border-radius:5px;padding:4px 6px}
.ti-bad{color:#ff9b8a}
.ti-list{display:flex;flex-direction:column;gap:6px}
`;

export class TienIch {
  constructor(api) { this.api = api || {}; this.on = false; this.tab = "phien"; this.d = {}; this.el = null; this.css = false; }
  slot() { return (this.api.slot && this.api.slot()) | 0; }
  msg(t, xau) { if (this.api.msg) this.api.msg(t, xau); }
  fresh(slot) { if (this.api.refresh) this.api.refresh(); }

  toggle() { this.on ? this.dong() : this.mo(); }
  mo() {
    if (!document.body) return;
    if (!this.css) { this.css = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); }
    if (!this.el) this.build();
    this.el.style.display = "flex";
    this.on = true;
    this.render();
    this.tai();
  }
  dong() { this.on = false; if (this.el) this.el.style.display = "none"; }
  build() {
    const el = (this.el = document.createElement("div"));
    el.className = "ti";
    el.addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab],[data-act]");
      if (!t) return;
      if (t.dataset.tab) { this.tab = t.dataset.tab; this.render(); this.tai(); return; }
      this.act(t.dataset.act, t);
    });
    el.addEventListener("keydown", (e) => { if (e.key === "Escape") this.dong(); e.stopPropagation(); });
    document.body.appendChild(el);
  }

  render() {
    if (!this.el) return;
    this.el.innerHTML =
      `<div class="ti-head"><b>Tiện ích</b>` +
      TABS.map(([k, n]) => `<button class="ti-tab${k === this.tab ? " on" : ""}" data-tab="${k}">${n}</button>`).join("") +
      `<button class="ti-x" data-act="dong" title="Đóng (Esc)">✕</button></div><div class="ti-body">${this.than()}</div>`;
  }

  than() {
    const d = this.d[this.tab];
    if (d === undefined) return `<div class="ti-note">Đang tải…</div>`;
    if (d === null) return `<div class="ti-note ti-bad">Không tải được — thử lại.</div>`;
    if (this.tab === "phien") {
      const p = d.phien;
      if (!p) return `<div class="ti-note">${esc(d.msg || "Chưa có phiên.")}</div>`;
      return `<div class="ti-card">
          <div class="ti-row"><span class="ti-k">Đã chơi</span><span class="ti-v">${gio(p.giay)}</span></div>
          <div class="ti-row"><span class="ti-k">Tính giờ online</span><span class="ti-v">${gio(p.giayOnline)}</span></div>
          <div class="ti-row"><span class="ti-k">Giết quái</span><span class="ti-v">${so(p.kill)}</span></div>
          <div class="ti-row"><span class="ti-k">EXP</span><span class="ti-v">${so(p.exp)}</span></div>
          <div class="ti-row"><span class="ti-k">Vàng nhặt</span><span class="ti-v">${so(p.vang)}</span></div>
          <div class="ti-row"><span class="ti-k">Nhặt đồ</span><span class="ti-v">${so(p.roi)} món</span></div>
          <div class="ti-row"><span class="ti-k">Chết</span><span class="ti-v">${so(p.chet)} lần</span></div>
        </div>` + (p.nghi > 60 ? `<div class="ti-note">Vắng ${Math.floor(p.nghi / 60)} phút — nghỉ quá 10 phút sẽ tính phiên mới.</div>` : "");
    }
    if (this.tab === "tuan") {
      const ng = d.ngay || [];
      if (!ng.length) return `<div class="ti-note">Chưa có dữ liệu — chơi vài phút rồi xem lại.</div>`;
      return `<div class="ti-card"><div class="ti-row"><span class="ti-k">Tổng ${ng.length} ngày</span><span class="ti-v">${gio(d.tong.s)} · ${so(d.tong.kill)} quái · ${so(d.tong.exp)} EXP · ${so(d.tong.vang)} vàng</span></div></div>` +
        ng.slice().reverse().map((x) => `<div class="ti-row"><span class="ti-k">${ngayVN(x.ng)}</span><span class="ti-v">${gio(x.s)} · ${so(x.kill)} quái · ${so(x.exp)} EXP · ${so(x.vang)} vàng</span></div>`).join("");
    }
    if (this.tab === "hd") {
      const ds = d.ds || [];
      if (!ds.length) return `<div class="ti-note">Không có hoạt động nào trong ${d.phut} phút tới.</div>`;
      return ds.map((x) => `<div class="ti-card"><div class="ti-row"><b>${esc(x.ten)}</b><span class="ti-v" style="margin-left:auto">${x.dang ? "đang diễn ra" : conLaiTxt(x)}</span></div>
        <div class="ti-note">Giờ đặt: ${esc(x.gio)} (giờ Việt Nam)</div></div>`).join("");
    }
    if (this.tab === "dd") {
      const s = d.dd;
      return `<div class="ti-card"><div class="ti-row"><span class="ti-k">Hôm nay</span><span class="ti-v">${s.daNhan ? "đã điểm danh" : "chưa điểm danh"}</span></div>
          <div class="ti-row"><span class="ti-k">Chuỗi ngày</span><span class="ti-v">${so(s.chuoi)}${s.laNgay7 ? " (ngày thứ " + s.chuKy + " — có món tiện ích)" : ""}</span></div>
          <div class="ti-row"><span class="ti-k">Thưởng</span><span class="ti-v">${so(s.thuong.vang)} vàng + ${so(s.thuong.thuoc)} thuốc</span></div>
          <button class="ti-btn" data-act="ddNhan"${s.daNhan ? " disabled" : ""}>Điểm danh</button></div>`;
    }
    if (this.tab === "bb") {
      const ds = d.ds || [];
      return `<div class="ti-row"><input class="ti-in" data-in="bbTen" placeholder="tên nhân vật hoặc tài khoản" autocomplete="off"><button class="ti-btn" data-act="bbThem">Kết bạn</button></div>` +
        (ds.length ? `<div class="ti-list">${ds.map((x) => `<div class="ti-row"><span class="ti-v">${esc(x.ten)}</span>
            <span class="ti-note">${x.dangChoi ? "đang chơi" : "không online"}</span>
            <button class="ti-btn" style="margin-left:auto" data-act="bbXoa" data-id="${x.id}">Bỏ</button></div>`).join("")}</div>`
          : `<div class="ti-note">Chưa có bạn nào (tối đa ${d.toiDa}).</div>`);
    }
    if (this.tab === "tin") {
      const ds = d.ds || [];
      return `<div class="ti-row"><input class="ti-in" data-in="tinTen" placeholder="gửi tới ai" style="max-width:130px" autocomplete="off">
          <input class="ti-in" data-in="tinChu" placeholder="nội dung (≤${d.dai} ký tự)" maxlength="${d.dai}" autocomplete="off"><button class="ti-btn" data-act="tinGui">Gửi</button></div>` +
        (ds.length ? `<div class="ti-list">${ds.map((x) => `<div class="ti-card"><div class="ti-row"><b>${esc(x.tu)}</b><span class="ti-note" style="margin-left:auto">${esc(x.luc)}</span></div>
            <div class="ti-v">${esc(x.chu)}</div>${x.doc ? "" : `<button class="ti-btn" style="margin-top:4px" data-act="tinDoc" data-id="${x.id}">Đã đọc</button>`}</div>`).join("")}</div>`
          : `<div class="ti-note">Không có tin nào trong ${d.giuNgay} ngày.</div>`);
    }
    if (this.tab === "tc") {
      const ds = d.ds || [];
      return `<div class="ti-note">Cấp 10 trở lên, mỗi ngày tối đa ${d.toiDaNgay} lần (còn ${d.conLai} lượt). Quản trị sẽ xem.</div>
        <div class="ti-row"><input class="ti-in" data-in="tcTen" placeholder="tên người vi phạm" autocomplete="off"></div>
        <div class="ti-row"><input class="ti-in" data-in="tcNd" placeholder="mô tả ngắn (≥5 ký tự)" autocomplete="off"><button class="ti-btn" data-act="tcGui">Tố cáo</button></div>` +
        (ds.length ? `<div class="ti-list">${ds.map((x) => `<div class="ti-card"><div class="ti-row"><b>${esc(x.biTen)}</b><span class="ti-note" style="margin-left:auto">${x.trangThai === "moi" ? "chờ xử lý" : "đã xử lý"}</span></div>
            <div class="ti-v">${esc(x.noiDung)}</div></div>`).join("")}</div>` : "");
    }
    return "";
  }

  async tai() {
    const tab = this.tab, slot = this.slot();
    this.d[tab] = undefined;
    if (this.el) this.el.querySelector(".ti-body").innerHTML = this.than();
    try {
      let j;
      if (tab === "phien") j = await Net.tomTatPhien(slot);
      else if (tab === "tuan") j = await Net.thongKe(slot);
      else if (tab === "hd") j = await Net.nhacHoatDong({ phut: 30 });
      else if (tab === "dd") j = await Net.diemDanh(slot, { viec: "mo" });
      else if (tab === "bb") j = await Net.banBe(slot, { viec: "ds" });
      else if (tab === "tin") j = await Net.loiNhan(slot, { viec: "ds" });
      else j = await Net.toCao(slot, { viec: "ds" });
      this.d[tab] = j || null;
    } catch (e) {
      this.d[tab] = null;
      if (e.ma !== "het-phien") this.msg(e.message, true);
    }
    if (this.on && this.tab === tab) { const b = this.el && this.el.querySelector(".ti-body"); if (b) b.innerHTML = this.than(); }
  }

  val(name) { const e = this.el && this.el.querySelector(`[data-in="${name}"]`); return e ? e.value.trim() : ""; }

  async act(a, t) {
    const slot = this.slot();
    try {
      if (a === "dong") return this.dong();
      if (a === "ddNhan") { const j = await Net.diemDanh(slot, { viec: "nhan" }); for (const x of j.tin || []) this.msg(x); if (j.msg) this.msg(j.msg); this.fresh(); return this.tai(); }
      if (a === "bbThem") { const ten = this.val("bbTen"); if (!ten) return; const j = await Net.banBe(slot, { viec: "them", ten }); if (j.msg) this.msg(j.msg); return this.tai(); }
      if (a === "bbXoa") { const j = await Net.banBe(slot, { viec: "xoa", id: Number(t.dataset.id) }); if (j.msg) this.msg(j.msg); return this.tai(); }
      if (a === "tinGui") {
        const ten = this.val("tinTen"), chu = this.val("tinChu");
        if (!ten || !chu) return this.msg("Nhập người nhận và nội dung", true);
        const j = await Net.loiNhan(slot, { viec: "gui", ten, chu }); if (j.msg) this.msg(j.msg);
        const e = this.el.querySelector('[data-in="tinChu"]'); if (e) e.value = "";
        return this.tai();
      }
      if (a === "tinDoc") { await Net.loiNhan(slot, { viec: "doc", id: Number(t.dataset.id) }); return this.tai(); }
      if (a === "tcGui") {
        const ten = this.val("tcTen"), noiDung = this.val("tcNd");
        if (!ten || noiDung.length < 5) return this.msg("Nhập tên và mô tả (≥5 ký tự)", true);
        const j = await Net.toCao(slot, { viec: "gui", ten, noiDung }); if (j.msg) this.msg(j.msg);
        return this.tai();
      }
    } catch (e) { if (e.ma !== "het-phien") this.msg(e.message, true); }
  }
}

const conLaiTxt = (x) => {
  const m = Math.max(0, Math.round(((x.toi || 0) - Date.now()) / 60000));
  return m <= 0 ? "sắp bắt đầu" : `còn ${m} phút`;
};
