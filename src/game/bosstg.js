// Boss thế giới máu chung — phía trình duyệt (anh 31/10 — "quái chung" bước 1; máy chủ may-chu/boss-tg.js, kênh tức thời Net.ws*). Máy chủ
// gửi trạng thái b = { u, v, tpl, ten, he, lv, bai, tenBai, x, y, X, Y, mau, mauMax, het, top: [[tên, %]], cua (sát thương của mình máy chủ đã
// tính), nhan (máy chủ đã nhận, cả phần vượt hạn mức không tính), so, muc? (tên người boss đang đánh — mucTieu), ket?: "chet" | "roi" } qua
// kênh WebSocket (hoặc kèm nhịp). Ở đúng bãi:
// sinh boss tại chỗ của nó (World.spawnMob — mẫu Boss Hoàng Kim, cấp 95, hệ của boss); máu boss = máu chung trừ phần mình vừa đánh mà máy chủ
// chưa nhận (đoán trước — khỏi giật). Đánh trúng (World.hit -> onBtg) cộng dồn, gửi mỗi 250 ms qua kênh (kênh chưa mở: kèm nhịp — layNhip).
// Máy mình không tự hạ boss (máu ≥ 1): máy chủ báo chết thì boss ngã. Bảng trên giữa màn (game.css #btg): tên + bãi, thanh máu chung, phần của
// mình, 5 người đánh nhiều nhất; ở bãi khác chỉ 1 dòng. Điện thoại: chỉ ở bãi có boss — thanh gọn (tên + tọa độ, thanh máu) ngay dưới tên bãi, chạm
// thanh mới hiện phần của mình + 5 người. Boss chết: khung kết quả (thuong).
//   BossTG.ganWorld(world) lúc vào bãi · capNhat(b) · trung(m, v) · layNhip() -> [[u, d]] | null · tick() mỗi 250 ms · thuong(ds) · thoat()
import { Net } from "./net.js";

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const so = (n) => Math.max(0, Math.round(n)).toLocaleString("vi-VN");
const BO_CHO = 1500; // phần đã gửi mà sau 1,5 giây máy chủ vẫn chưa nhận (mất trên đường) coi như bị bỏ

// B5: bản ghi boss thiếu/sai số (mau, mauMax, het) không được sinh NaN/undefined trên bảng.
// Trả số đã kiểm + chuỗi hiển thị an toàn; `ve()` chỉ dùng các giá trị này.
export function soBoss(b, now = Date.now()) {
  const num = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
  const mauMax = num(b && b.mauMax), mauGoc = num(b && b.mau), het = num(b && b.het), cua = num(b && b.cua);
  const coMau = mauMax !== null && mauMax > 0 && mauGoc !== null;
  const con = het === null ? null : Math.max(0, Math.round((het - now) / 1000));
  const soNguoi = num(b && b.so) !== null && num(b && b.so) >= 0 ? Math.floor(num(b && b.so)) : 0;
  return {
    coMau, mauMax: coMau ? mauMax : null, mauGoc: coMau ? mauGoc : null,
    cua: cua === null || cua < 0 ? 0 : cua,
    con,
    gio: con === null ? "không rõ" : `${Math.floor(con / 3600)}:${String(Math.floor((con % 3600) / 60)).padStart(2, "0")}:${String(con % 60).padStart(2, "0")}`,
    soNguoi,
  };
}

export function nhanBoss(b, phanDoan = 0, now = Date.now()) {
  const S = soBoss(b, now);
  const doan = Number.isFinite(Number(phanDoan)) && Number(phanDoan) > 0 ? Number(phanDoan) : 0;
  const mau = b && b.ket === "chet" ? 0 : S.coMau ? Math.max(0, S.mauGoc - doan) : null;
  const pct = S.coMau ? (mau * 100) / S.mauMax : 0;
  const minhPct = S.coMau ? Math.max(0, ((S.cua + doan) * 100) / S.mauMax) : 0;
  const fmt = (n) => Math.max(0, Math.round(n)).toLocaleString("vi-VN");
  return {
    ...S, mau, pct, minhPct,
    mauText: S.coMau ? `${fmt(mau)} / ${fmt(S.mauMax)} (${pct.toFixed(1).replace(".", ",")}%)` : "—",
    cuaText: `Bạn: ${minhPct.toFixed(1).replace(".", ",")}% · ${S.soNguoi} người đánh`,
  };
}

export const BossTG = {
  b: null, w: null, mob: null, cho: 0, gui: 0, luc: 0, el: null, uCu: 0,
  api: null, // { msg(chữ, màu), bao(html), ketQua(ds), tenMon(k), fmt(số) } — main.js

  ganWorld(w) { this.w = w; this.mob = null; this.dat(); },
  thoat() { this.w = null; this.mob = null; this.b = null; this.cho = 0; this.gui = 0; this.ve(); },

  capNhat(b) {
    if (b && this.b && b.u === this.b.u && b.v < this.b.v) return; // nhịp tới chậm hơn kênh: bỏ bản cũ
    if (!b || !this.b || b.u !== this.b.u) { this.cho = 0; this.gui = b ? b.nhan || 0 : 0; this.luc = performance.now(); } // vào lại giữa trận: tính từ phần máy chủ đã nhận
    this.b = b;
    this.dat();
    this.ve();
  },

  // phần mình đã đánh mà máy chủ chưa nhận (đang trên đường / chưa gửi) — b.nhan: máy chủ đã nhận, cả phần vượt hạn mức không tính
  doan() {
    const b = this.b; if (!b || b.ket) return 0; // boss đã chết / rời: chỉ còn phần máy chủ đã tính
    const da = b.nhan ?? b.cua;
    if (this.gui > da && performance.now() - this.luc > BO_CHO) this.gui = da; // gửi đi mà máy chủ không nhận được (kênh đứt giữa chừng): thôi đoán
    return Math.max(0, this.gui - da) + this.cho;
  },

  // sinh / cập nhật / hạ boss trên World đang chơi
  dat() {
    const w = this.w, b = this.b; if (!w) return;
    let m = this.mob && w.mobs.includes(this.mob) ? this.mob : w.mobs.find((x) => x.btg && (!b || x.btg === b.u));
    if (m && (!b || m.btg !== b.u)) { if (m.alive) w.mobs.splice(w.mobs.indexOf(m), 1); m = null; } // boss khác / hết boss
    if (!b || b.bai !== w.zone.id) { this.mob = null; return; }
    if (b.ket) { // chết / rời: ngã tại chỗ (rời: biến mất)
      if (m && m.alive) { if (b.ket === "chet") w.kill(m); else w.mobs.splice(w.mobs.indexOf(m), 1); }
      this.uCu = b.u; this.mob = null; return;
    }
    if (!m) {
      if (this.uCu === b.u) return;
      m = w.spawnMob(false, 0, { id: b.tpl, lvl: b.lv, series: b.he, at: [b.x, b.y], ten: b.ten, btg: true });
      if (!m) return;
      Object.assign(m, { btg: b.u, dacBiet: true, name: b.ten, hpMax: b.mauMax });
    }
    m.hp = Math.max(1, Math.min(m.hpMax, b.mau - this.doan()));
    m.muc = this.mucTieu();
    this.mob = m;
  },

  // mục tiêu chung máy chủ chọn (b.muc — tên nhân vật, anh 31/10 "boss đánh không cùng 1 mục tiêu"): mình -> world.player, người khác cùng bãi
  // -> world.others (World.updateMob: đuổi người đó, chỉ trừ máu khi là mình); chưa có / không thấy người đó -> null (boss về chỗ)
  mucTieu() {
    const w = this.w, b = this.b; if (!w || !b || !b.muc || b.ket) return null;
    return b.muc === w.hero.name ? w.player : w.others.get(b.muc) || null;
  },

  // World.hit: sát thương mình gây cho boss
  trung(m, v) { if (this.b && m.btg === this.b.u && !this.b.ket) this.cho += v; },

  // kênh chưa mở: phần chưa gửi đi kèm nhịp
  layNhip() {
    if (!this.cho || !this.b || Net.wsOk) return null;
    const r = [[this.b.u, Math.round(this.cho)]];
    this.gui += this.cho; this.cho = 0; this.luc = performance.now();
    return r;
  },

  tick() {
    const b = this.b;
    if (b && this.cho > 0 && !b.ket && Net.wsGui({ t: "bst", u: b.u, d: Math.round(this.cho) })) { this.gui += this.cho; this.cho = 0; this.luc = performance.now(); }
    if (this.mob && b && !b.ket && this.mob.alive) { this.mob.hp = Math.max(1, Math.min(this.mob.hpMax, b.mau - this.doan())); this.mob.muc = this.mucTieu(); }
    this.ve();
  },

  // thưởng (nhịp — may-chu/boss-tg.js nhanThuong): [{ ten, hang, pct, kn, len, mon: [{ k, n }], kich?, day, cho, bang, so, tenNv, khongDu?, chiXem?, lai }] — vài dòng tin +
  // khung kết quả (windows.js ketQuaBoss: bảng xếp hạng + ô thưởng); lai = phần đồ chờ (lần trước túi đầy) nay mới vào túi: chỉ dòng tin
  thuong(ds) {
    const A = this.api; if (!A) return;
    const mon = (L) => L.map((m) => `${A.tenMon(m.k)}${m.n > 1 ? ` ×${m.n}` : ""}`).join(", ");
    for (const r of ds) {
      const K = r.kich, monK = (K && K.mon) || [];
      if (r.lai) { if (r.mon.length || monK.length) A.msg(`Boss thế giới ${r.ten}: đã nhận phần đồ còn chờ ${mon([...r.mon, ...monK])}.`, "tien"); continue; }
      if (r.kn) A.msg(`Boss thế giới ${r.ten}: hạng ${r.hang} (${String(r.pct).replace(".", ",")}% sát thương) — nhận ${A.fmt(r.kn)} điểm kinh nghiệm.`, "kn");
      if (r.mon && r.mon.length) A.msg(`Boss thế giới ${r.ten}: quà xếp hạng ${mon(r.mon)}.`, "tien");
      if (K && K.kn) A.msg(`Boss thế giới ${r.ten}: đòn kết liễu — thêm ${A.fmt(K.kn)} điểm kinh nghiệm.`, "kn");
      if (monK.length) A.msg(`Boss thế giới ${r.ten}: quà kích sát ${mon(monK)}.`, "tien");
      if (r.khongDu) A.msg(`Boss thế giới ${r.ten} đã bị tiêu diệt — bạn chưa đủ ${r.khongDu}% sát thương, không có thưởng.`);
      if (r.day) A.msg(`Boss thế giới ${r.ten}: hành trang đầy — dọn chỗ để nhận phần đồ (giữ 30 phút).`, "canh");
    }
    const kq = ds.filter((r) => !r.lai);
    if (kq.length && A.ketQua) A.ketQua(kq);
  },

  // bảng trên giữa màn
  ve() {
    const b = this.b;
    if (!b || (b.ket && !this.w)) { if (this.el) { this.el.style.display = "none"; this.el.dataset.sig = ""; this._day(); } return; }
    // điện thoại: chạm bảng = hiện / ẩn 5 người đánh nhiều nhất (game.css .mo)
    if (!this.el) { this.el = document.createElement("div"); this.el.id = "btg"; this.el.onclick = () => { this.el.classList.toggle("mo"); this._day(); }; document.body.appendChild(this.el); }
    const tai = this.w && this.w.zone.id === b.bai;
    // B5: mọi số lấy qua nhanBoss — bản ghi thiếu mau/mauMax/het không sinh NaN/undefined.
    const N = nhanBoss(b, tai ? this.doan() : 0);
    const pct = N.pct;
    const ket = b.ket === "chet" ? "Đã bị tiêu diệt" : b.ket === "roi" ? "Đã rời đi" : `còn ${N.gio}`;
    const sig = [b.u, b.v, tai, Math.round(pct * 10), ket, this.cho > 0].join("|");
    if (this.el.dataset.sig === sig) return;
    this.el.dataset.sig = sig;
    this.el.classList.toggle("gon", !tai);
    this.el.style.display = "";
    const minh = tai ? N.minhPct : 0;
    // dòng đầu: tên + bãi (x/y) (cắt bớt khi chật; điện thoại dọc bỏ tên bãi — đã có ở ô tên bãi ngay trên) · giờ còn (luôn đủ). b.noi: chỗ
    // ở thôn / thành (anh 02/11 — "ngoài Cổng Nam", may-chu/boss-tg.js cho)
    const noi = b.noi ? ` ${esc(b.noi)}` : "";
    const X = b.X ?? b.x ?? "?", Y = b.Y ?? b.y ?? "?";
    this.el.innerHTML = tai
      ? `<div class="btg-ten"><span>${esc(b.ten)} <em><span class="btg-bai">${esc(b.tenBai)}${noi} </span>(${b.X}/${b.Y})</em></span><em class="btg-gio">· ${ket}</em></div>`
        + `<div class="btg-mau"><i style="width:${pct.toFixed(1)}%"></i><span>${N.mauText}</span></div>`
        + `<div class="btg-cua">${N.cuaText}</div>`
        + (b.top && b.top.length ? `<ol class="btg-top">${b.top.map(([t, p]) => `<li><b>${esc(t)}</b> <span>${String(p).replace(".", ",")}%</span></li>`).join("")}</ol>` : "")
      : `<div class="btg-ten">Boss thế giới: ${esc(b.ten)} <em>${esc(b.tenBai || "")}${noi} (${X}/${Y}) · ${ket}</em></div>`;
    this._day();
  },

  // dòng thông báo của quản trị (.qt-loa, top 92, 1–2 dòng) xuống dưới bảng khi bảng nằm ở phần trên màn (máy tính top 46, điện thoại dọc 116 /
  // ngang 70 — game.css --btg-day)
  _day() {
    const r = this.el && this.el.style.display !== "none" ? this.el.getBoundingClientRect() : null;
    document.documentElement.style.setProperty("--btg-day", r && r.height && r.top < 150 ? Math.round(r.bottom + 6) + "px" : "0px");
  },
};
