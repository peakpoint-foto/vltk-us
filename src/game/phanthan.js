// Phân Thân (anh 05/11 — thuê phân thân của người chơi khác bằng Mật đồ thần bí; KHÔNG phải hệ Đồng hành của client). Khung = Kiểu 2 anh chọn:
// bố cục khung Lập nhóm 队伍管理.ini của client, nền đã che chữ in sẵn (assets/ui/win/img/pt_nen.png — cong-cu/dung-phan-than.mjs):
//   trái "Phân thân của ta" (tối đa 2 phân thân đã thuê hôm nay: tên · cấp · phái, đang theo / đã cất), giữa 5 nút Thuê · Gọi ra · Cất đi ·
//   Cất hết · Làm mới, phải "Thuê được" (bảng xếp hạng: người khác, cấp ≤ cấp mình + 30), dưới: giờ còn lại hôm nay, cấp tối đa, Hướng dẫn, Đóng.
// Máy chủ: may-chu/phan-than.js (POST /api/phan-than; nhịp mang pt { v, con, ra }). Phân thân đi theo / đánh: src/game/nhanvatmay.js (main.js nối).
//   new PhanThan(W, api)   api = { P, net, hero(), msg(t), hoi(html, ok, huy) -> Promise<bool>, bao(html), apply(j) (túi / nhân vật mới),
//                          doiTheo(trạng thái đầy đủ) (phân thân đang theo đổi — main.js dựng / bỏ nhân vật máy) }
//   toggle() · open() · nhip(pt) (nhịp) · ds (trạng thái đầy đủ mới nhất: { v, con, ra, ds: [{ id, ten, lvl, fac, snap }] })
import { ganCuon } from "./npcdlg.js";

const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const gio = (s) => { s = Math.max(0, Math.floor(s / 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const NUT = [["thue", "Thuê", 58], ["goi", "Gọi ra", 78], ["cat", "Cất đi", 98], ["catHet", "Cất hết", 118], ["moi", "Làm mới", 138]];

export class PhanThan {
  constructor(W, api) {
    this.W = W; this.api = api; this.tt = null; this.uv = []; this.chonTa = null; this.chonUv = null; this.dangGoi = false; this.luc = 0;
    const T = W.M.team.sec, B = "img/";
    W.M.phanthan = {
      n: "Phân Thân", ini: "(game — bố cục khung client 队伍管理.ini, nền che chữ: cong-cu/dung-phan-than.mjs)",
      order: ["Main", "LeaderAbility", "MemberList", "NearbyList", "NearbyScroll", "NearbyScroll_Btn", "Cancel"],
      sec: {
        Main: { x: 342, y: 220, w: 340, h: 229, moveable: 1, trans: 0, img: { file: B + "pt_nen.png", w: 340, h: 229, n: 1 } },
        LeaderAbility: { ...T.LeaderAbility, x: 76, w: 72 }, MemberList: { ...T.MemberList }, NearbyList: { ...T.NearbyList },
        NearbyScroll: { ...T.NearbyScroll }, NearbyScroll_Btn: { ...T.NearbyScroll_Btn }, Cancel: { ...T.Cancel, tip: "Đóng khung Phân Thân" },
      },
    };
    const w = (this.w = W.get("phanthan"));
    w.el.classList.add("pt-khung");
    const them = (cls, x, y, wd, ht, html) => { const e = document.createElement("div"); e.className = cls; Object.assign(e.style, { left: x + "px", top: y + "px", width: wd + "px", height: ht + "px" }); e.innerHTML = html; w.el.appendChild(e); return e; };
    them("pt-tieude", 118, 4, 104, 18, "PHÂN THÂN");
    them("pt-dau", 9, 37, 118, 15, "Phân thân của ta");
    them("pt-dau", 213, 37, 104, 15, "Thuê được");
    them("pt-nhan", 4, 179, 70, 14, "Còn lại");
    them("pt-nhan", 150, 179, 58, 14, "Tới cấp");
    this.capEl = them("pt-gt", 210, 179, 126, 13, "");
    this.nut = {};
    for (const [k, t, y] of NUT) { const e = them("pt-nut", 140, y, 60, 16, t); e.dataset.k = k; e.onclick = () => this._bam(k); this.nut[k] = e; }
    const hd = them("pt-nut pt-hd", 4, 207, 173, 18, "Hướng dẫn"); hd.onclick = () => this._huongDan();
    this.ta = w.node("MemberList"); this.ds = w.node("NearbyList");
    for (const el of [this.ta, this.ds]) { el.classList.add("jw-list", "pt-ds"); el.oncontextmenu = (e) => e.preventDefault(); }
    this.cuon = ganCuon(W, w, "NearbyList", "NearbyScroll");
    this.ta.onclick = (e) => { const d = e.target.closest("[data-id]"); if (!d) return; this.chonTa = d.dataset.id; this.api.P.audio.ui("click"); this.ve(); };
    this.ds.onclick = (e) => { const d = e.target.closest("[data-id]"); if (!d) return; this.chonUv = d.dataset.id; this.api.P.audio.ui("click"); this.ve(); };
    this.ds.ondblclick = (e) => { const d = e.target.closest("[data-id]"); if (d) { this.chonUv = d.dataset.id; this._bam("thue"); } };
    w.on("Cancel", () => { this.api.P.audio.ui("click"); w.hide(); });
    w.cb.show = () => { if (this.api.dangMo) this.api.dangMo(true); this.ve(); this.tai(); };
    w.cb.hide = () => { if (this.api.dangMo) this.api.dangMo(false); };
    // đếm ngược giờ còn lại khi khung mở (nhịp mang số chính xác)
    this._dem = setInterval(() => { if (w.visible) this._veGio(); }, 1000);
  }
  phai(id) { const f = id == null ? null : (this.api.P.factions || []).find((x) => x.id === id); return f ? f.n.replace(/\s+(phái|Bang|Giáo|môn)$/i, "") : "Vô phái"; }
  open() {
    const M = this.W.M.phanthan.sec.Main;
    if (!this.w.visible) Object.assign(this.w.el.style, { left: Math.round((1024 - M.w) / 2) + "px", top: Math.round((768 - M.h) / 2) + "px" });
    this.w.show(); this.api.P.audio.ui("click");
  }
  toggle() { if (this.w.visible) this.w.hide(); else this.open(); }
  // vào game bằng nhân vật khác (main.js vaoGame): bỏ trạng thái của nhân vật trước — nhịp đầu tải lại (nhip)
  datLai() { this.tt = null; this.uv = []; this.chonTa = null; this.chonUv = null; if (this.w.visible) this.w.hide(); }
  // máy chủ trả trạng thái đầy đủ (mở khung / thuê / gọi / cất)
  nhan(j) {
    if (!j) return;
    if (j.pt) { const cu = this.tt; this.tt = j.pt; this.luc = Date.now(); if (!cu || cu.v !== j.pt.v || JSON.stringify(cu.ra) !== JSON.stringify(j.pt.ra)) this.api.doiTheo(this.tt); }
    if (j.ds) this.uv = j.ds;
    if (j.tui || j.nv) this.api.apply(j);
    if (j.msg) this.api.msg(j.msg);
    if (this.w.visible) this.ve();
  }
  // nhịp: pt gọn { v, con, ra } — phiên bản đổi (sang ngày, hết giờ, máy khác đổi) thì tải đầy đủ (cần bản chụp để dựng phân thân)
  nhip(pt) {
    if (!pt) return;
    const cu = this.tt;
    if (!cu || cu.v !== pt.v) { if (!this._dangTai) this.tai(); return; }
    cu.con = pt.con; this.luc = Date.now();
    const ra = Array.isArray(pt.ra) ? pt.ra : [];
    if (JSON.stringify(cu.ra) !== JSON.stringify(ra)) { cu.ra = ra.slice(); this.api.doiTheo(cu); }
    if (this.w.visible) this._veGio();
  }
  async tai() {
    const h = this.api.hero(); if (!h) return;
    this._dangTai = true;
    try { this.nhan(await this.api.net.phanThan(h.slot | 0, { viec: "mo" })); }
    catch (e) { if (e.ma !== "het-phien") this.api.msg("Phân thân: " + e.message); }
    finally { this._dangTai = false; }
  }
  conGiay() { return this.tt ? Math.max(0, this.tt.con - (Date.now() - this.luc) / 1000 * ((this.tt.ra || []).length ? 1 : 0)) : 0; }
  _veGio() {
    const la = this.w.node("LeaderAbility"); if (!la) return;
    la.innerHTML = this.tt ? `<span class="pt-vang">${gio(this.conGiay())} giờ</span>` : "";
  }
  ve() {
    const t = this.tt, h = this.api.hero() || {};
    const theo = new Set((t && t.ra) || []), da = (t && t.ds) || [];
    if (this.chonTa && !da.some((x) => x.id === this.chonTa)) this.chonTa = null;
    if (!this.chonTa && da.length) this.chonTa = da[0].id;
    this.ta.innerHTML = da.length ? da.map((x) => `<div data-id="${esc(x.id)}" class="pt-dong${x.id === this.chonTa ? " chon" : ""}"><div class="pt-ten">${esc(x.ten)} · ${x.lvl} ${esc(this.phai(x.fac))}</div>`
      + `<div class="pt-tt ${theo.has(x.id) ? "theo" : ""}">${theo.has(x.id) ? "đang theo" : "đã cất"}</div></div>`).join("")
      + (da.length < ((t && t.toiDa) || 2) ? `<div class="pt-trong">— ô trống —</div>` : "")
      : `<div class="pt-trong">Chưa thuê phân thân nào hôm nay</div>`;
    if (this.chonUv && !this.uv.some((x) => x.id === this.chonUv)) this.chonUv = null;
    this.ds.innerHTML = this.uv.length ? this.uv.map((x) => `<div data-id="${esc(x.id)}" class="pt-dong1${x.id === this.chonUv ? " chon" : ""}${x.da ? " da" : ""}">${esc(x.ten)} · ${x.lvl} ${esc(this.phai(x.fac))}${x.da ? " (đã thuê)" : ""}</div>`).join("")
      : `<div class="pt-trong">${this._dangTai ? "Đang tải…" : "Chưa có ai thuê được"}</div>`;
    if (this.cuon) this.cuon.sync();
    this.capEl.innerHTML = t ? `<span class="pt-xanh">${t.capToi} (cấp mình + ${t.capToi - (h.lvl | 0)})</span>` : "";
    this._veGio();
    // nút: mờ khi không làm được
    const x = da.find((y) => y.id === this.chonTa), uv = this.uv.find((y) => y.id === this.chonUv);
    const tat = { thue: !uv || uv.da || da.length >= ((t && t.toiDa) || 2), goi: !x || theo.has(x.id) || !t || t.con <= 0, cat: !x || !theo.has(x.id), catHet: !theo.size, moi: false };
    for (const [k, e] of Object.entries(this.nut)) e.classList.toggle("tat", !!tat[k]);
  }
  async _goi(b, hoi) {
    const h = this.api.hero(); if (!h || this.dangGoi) return;
    if (hoi && !(await this.api.hoi(...hoi))) return;
    this.dangGoi = true;
    try { this.nhan(await this.api.net.phanThan(h.slot | 0, b)); this.api.P.audio.ui("click"); }
    catch (e) { if (e.ma !== "het-phien") this.api.msg(e.message); }
    finally { this.dangGoi = false; if (this.w.visible) this.ve(); }
  }
  _bam(k) {
    if (this.nut[k] && this.nut[k].classList.contains("tat")) return this._lyDo(k);
    this.api.P.audio.ui("click");
    const t = this.tt;
    if (k === "moi") return this.tai();
    if (k === "thue") {
      const uv = this.uv.find((y) => y.id === this.chonUv); if (!uv) return;
      const con = t ? gio(t.con) : "12:00";
      return this._goi({ viec: "thue", id: uv.id }, [`Thuê phân thân <color=yellow>${esc(uv.ten)}<color> (cấp ${uv.lvl} · ${esc(this.phai(uv.fac))})?<enter>Phí <color=yellow>${(t && t.phi) || 120}<color> Mật đồ thần bí — theo đại hiệp ở bãi train tới hết hôm nay (còn <color=yellow>${con}<color> giờ).`, "Thuê", "Hủy bỏ"]);
    }
    if (k === "goi") return this._goi({ viec: "goi", id: this.chonTa });
    if (k === "cat") return this._goi({ viec: "cat", id: this.chonTa });
    if (k === "catHet") return this._goi({ viec: "cat", id: "tat" });
  }
  // nút mờ: nói vì sao (dòng tin của game, không hộp trình duyệt)
  _lyDo(k) {
    const t = this.tt, da = (t && t.ds) || [];
    const m = { thue: !this.chonUv ? "Chọn 1 người ở cột Thuê được trước" : da.length >= ((t && t.toiDa) || 2) ? `Mỗi ngày chỉ thuê được ${(t && t.toiDa) || 2} phân thân` : "Đã thuê phân thân này hôm nay",
      goi: !this.chonTa ? "Chưa có phân thân — thuê trước" : t && t.con <= 0 ? "Hôm nay đã hết giờ phân thân" : "Phân thân này đang theo rồi",
      cat: "Phân thân này chưa gọi ra", catHet: "Chưa có phân thân nào đang theo" }[k];
    if (m) this.api.msg(m);
  }
  _huongDan() {
    this.api.P.audio.ui("click");
    const t = this.tt || {};
    this.api.bao([
      "<color=yellow>Phân thân<color>: thuê bản sao của cao thủ khác trên bảng xếp hạng — mang <color=yellow>100%<color> chỉ số của người đó lúc thuê.",
      `• Phí <color=yellow>${t.phi || 120} Mật đồ thần bí<color> mỗi phân thân mỗi ngày, tối đa <color=yellow>${t.toiDa || 2}<color> phân thân; người bị sao chép nhận 10% tiền công.`,
      `• Chỉ thuê được cao thủ không quá cấp mình + 30. Mỗi ngày <color=yellow>${t.gioNgay || 12} giờ<color> dùng chung, chỉ trừ lúc phân thân đang theo ở bãi train.`,
      "• Phân thân đi theo, dùng vòng sáng / bùa lợi / hồi máu cho đại hiệp và đánh quái. Quái phân thân giết: đại hiệp nhận đủ kinh nghiệm, không rơi tiền, đồ.",
      "• Vào thành / hoạt động thì phân thân tạm ẩn; ủy thác không có phân thân.",
    ].join("<enter>"));
  }
}
