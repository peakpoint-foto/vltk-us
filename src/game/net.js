import {PositionCursor} from "./private-position.js";
﻿// Nói chuyện với máy chủ chung (chay-game.js + may-chu/api.js): đăng nhập, 3 ô nhân vật, lưu nhân vật, số người trực tuyến.
//   await Net.check()            -> đã đăng nhập (cookie phiên còn) hay chưa
//   await Net.login(tên, mk) / Net.logout()
//   Net.me = { ten, admin, nv: [nhân vật | null ×3], sv }   — nv là bản mới nhất ở máy (save cập nhật ngay, gửi lên sau)
//   await Net.create(ô, nhân vật) / Net.remove(ô)
//   Net.save(nhân vật)           gom các lần lưu liền nhau, gửi sau SAVE_DELAY; Net.flush(true) gửi ngay (đóng trang: keepalive)
//   await Net.pulse(ô, trạng thái, thêm)  thấy nhau trên bản đồ: gửi vị trí / động tác / đồ mặc (+ thêm: { k: quái đã giết, chet }),
//                                  nhận { ai: người cùng bản đồ, tin: chat mới, nv / kq / tui / phat: kết quả máy chủ tính }
//   Net.leave(ô, keepalive, thêm)  rời game (người khác thôi thấy ngay); await Net.chat(ô, kênh, chữ)
//   await Net.doItem(ô, việc)      mặc / tháo / bán / bộ lọc tự bán (may-chu/do.js); await Net.devSync(ô, nhân vật) công cụ thử (quản trị)
// Mất phiên (tài khoản vừa đăng nhập ở nơi khác; quản trị đá / khóa / đổi mật khẩu — ma "bi-da" / "bi-khoa", câu báo có lý do): gọi
// Net.onLost(câu báo). Lưu lỗi mạng: giữ lại, lần lưu sau gửi tiếp, Net.onWarn(câu báo).
//   await Net.quanTri(việc, dữ liệu)   bảng quản trị (src/game/quantri.js — may-chu/quan-tri.js): ds | tk | xu-ly | qua | mon | thong-bao | nhat-ky

const SAVE_DELAY = 1500;
const MAT_PHIEN = new Set(["het-phien", "bi-da", "bi-khoa", "bao-tri"]); // bao-tri: máy chủ bảo trì, chỉ tài khoản quản trị (may-chu/bao-tri.js)

const CHUA_MO = new Set(["danh", "hanh", "phong-hoa-qt", "tong-kim-qt"]);
export const Net = {
  // kênh tức thời WebSocket (may-chu/ws.js — anh 31/10, boss thế giới máu chung): wsMo({ t: "vao", o, zone }) lúc vào game / đổi bãi (tự nối
  // lại, chờ 1 → 30 giây), wsGui(obj) -> đã gửi chưa (chưa mở thì false — người gọi gửi kèm nhịp), wsNghe(loại, fn(tin)), wsDong() lúc thoát
  ws: null, wsOk: false, _wsVao: null, _wsLan: 0, _wsNghe: new Map(),
  wsMo(vao) {
    this._wsVao = vao;
    const zone = Number((vao && (vao.zone ?? vao.z)) || 0) | 0;
    // Kênh tức thời phải trỏ ĐÚNG Durable Object của bãi (máy chủ chia phòng theo "zone-<bãi>"):
    // trước đây mở "/api/ws" không kèm zone nên socket luôn vào "zone-0" còn nhịp đi "zone-<bãi>"
    // ⇒ hai bên giữ trạng thái khác nhau (Săn Nhím: máu nhím không giảm dù client đã gửi đòn).
    if (this.ws && this._wsZone !== zone) { try { this.ws.close(); } catch { /* đã đóng */ } this.ws = null; this.wsOk = false; }
    if (this.ws && this.ws.readyState <= 1) { if (this.wsOk) this.ws.send(JSON.stringify(vao)); return; }
    this._wsZone = zone;
    const u = new URL("/api/ws" + (zone ? "?zone=" + zone : ""), location.origin);
    u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
    let ws;
    try { ws = new WebSocket(u); } catch { return; }
    this.ws = ws;
    ws.onopen = () => { if(this.ws!==ws)return;this.wsOk = true; this._wsLan = 0; if (this._wsVao) ws.send(JSON.stringify(this._wsVao)); };
    ws.onmessage = (e) => { if(this.ws!==ws)return;let m; try { m = JSON.parse(e.data); } catch { return; } const fn = m && this._wsNghe.get(m.t); if (fn) fn(m); };
    ws.onclose = (e) => {
      if (this.ws === ws) { this.ws = null; this.wsOk = false; if (e && e.code === 4001 && e.reason === "het-phien") this._wsVao = null; } // 4001/het-phien = phiên đã bị thu hồi: nối lại chỉ bị 401, dừng hẳn; 4001/bi-da (admin chỉ đá khỏi phòng, phiên còn) vẫn nối lại
      if (this._wsVao && this.me && !this.ws) setTimeout(() => { if (this._wsVao && !this.ws) this.wsMo(this._wsVao); }, Math.min(30000, 1000 * 2 ** this._wsLan++));
    };
  },
  wsGui(obj) { if (this.wsOk && this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(obj)); return true; } return false; },
  wsNghe(loai, fn) { this._wsNghe.set(loai, fn); },
  wsDong() { this._wsVao = null; const ws = this.ws; this.ws = null; this.wsOk = false; if (ws) try { ws.close(); } catch {} },
  me: null, online: 0, ping: null, onLost: null, onWarn: null,
  server: false, // chế độ server: trạng thái do máy chủ game quyết, không đẩy nhân vật lên nữa
  // nối nút bấm quái của client sang API server (world.js gọi nếu tồn tại)
  ganDanh(hero, slot) { window.__p1danh = (id, skill) => this.danh(slot, id, skill); },
  tinId: null, // mã tin chat cuối đã nhận (null: lần nhịp đầu nhận các tin gần nhất)
  _dirty: new Set(), _busy: false, _again: false, _timer: 0, _warnAt: 0,

  async call(method, url, body, opt = {}) {
    // KIỂM PHÁT HÀNH 11/11/2026: 11 route client có nhưng Worker chưa cài (trả 501) — không gửi lên nữa, báo rõ cho người chơi.
    if (CHUA_MO.has(url)) throw Object.assign(new Error("Tính năng này chưa mở ở bản web."), { status: 501, ma: "chua-ho-tro" });
    let r;
    try {
      r = await fetch("/api/" + url, { method, credentials: "same-origin", cache: "no-store", keepalive: !!opt.keepalive, ...(opt.signal?{signal:opt.signal}:{}),
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    } catch { throw Object.assign(new Error("Không kết nối được máy chủ"), { net: true }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = Object.assign(new Error(j.loi || `Máy chủ báo lỗi ${r.status}`), { status: r.status, ma: j.ma, response:j });
      if (MAT_PHIEN.has(e.ma) && this.me && !opt.preserveIdentityOnError) { this.me = null; this._dirty.clear(); if (this.onLost) this.onLost(e.message); }
      if (MAT_PHIEN.has(e.ma)) e.ma = "het-phien"; // nơi gọi chỉ cần biết "mất phiên" (câu báo đã qua onLost)
      throw e;
    }
    return j;
  },
  async check() {
    try { this.me = await this.call("GET", "toi"); if (this.server) { window.__p1me = this.me; const nv = this.me && this.me.nv; for (const h of (nv || [])) if (h && h.vatPham) window.__p1items = Object.assign(window.__p1items || {}, h.vatPham); } try { document.dispatchEvent(new CustomEvent("vl:me")); } catch {} return true; }
    catch (e) { if (e.ma === "het-phien") return false; throw e; }
  },
  quanTri(viec, b = {}) { return this.call("POST", "quan-tri/" + viec, b); },
  async login(ten, mk) { this.me = await this.call("POST", "dang-nhap", { ten, mk }); try { document.dispatchEvent(new CustomEvent("vl:me")); } catch {} return this.me; },
  async logout() {
    await this.flush();
    try { await this.call("POST", "dang-xuat", {}, { preserveIdentityOnError: true }); }
    catch (e) { if (e.status !== 401) { this.onWarn?.("Chưa đăng xuất: " + e.message); throw e; } }
    this.me = null;
  },
  async create(o, hero) { const j = await this.call("POST", "nv/" + o, { hero }); this.me.nv[o] = j.hero; return j.hero; },
  async remove(o) { await this.call("DELETE", "nv/" + o); this.me.nv[o] = null; this._dirty.delete(o); },

  usePrivatePosition(ticket,slot){this._privatePosition=ticket?new PositionCursor(ticket,slot):null;return this._privatePosition;},
  async pulse(o, s, extra, opt={}) {
    const cursor=this._privatePosition,position=cursor?.next(o);
    const t0 = performance.now(), j = await this.call("POST", "nhip", { o, s, epoch: this.me?.nv?.[o]?.srv?.travelEpoch ?? 0, tradeId:this._tradeViews.get(o)?.id, tin: this.tinId, gh: this.ghId || 0, ...extra,...(position?{position}:{}) },opt);
    if(this._privatePosition!==cursor||cursor&&!cursor.accept(j.position,position.seq))throw Object.assign(Error("private-position-stale-response"),{status:409,ma:"private-position"});
    if ('gd' in j) this.rememberTrade(o,j.gd);
    this.ping = performance.now() - t0; this.tinId = j.tinId; this.online = j.online;
    if (j.gh) this.ghId = j.gh.id; // ghim của quản trị: máy chủ chỉ gửi khi mã khác mã đang có (may-chu/api.js nhip — main.js ghimNhan)
    return j;
  },
  leave(o, keepalive, extra) {
    if(!this.me)return Promise.resolve(null);
    const cursor=this._privatePosition,position=cursor?.next(o);
    return this.call("POST","nhip",{o,s:null,epoch:this.me?.nv?.[o]?.srv?.travelEpoch??0,tin:this.tinId,...extra,...(position?{position}:{})},{keepalive}).then(j=>{
      if(this._privatePosition!==cursor||cursor&&!cursor.accept(j.position,position.seq))return null;
      return j;
    }).catch(()=>null);
  },
  chat(o, ch, t) { return this.call("POST", "chat", { o, ch, t }); },
  danh(o, id, skill) { return this.call("POST", "danh", { o, id, ...(skill ? { skill } : {}) }).catch(() => null); },
  hanh(viec, id) { return this.call("POST", "hanh", { viec, ...(id ? { id } : {}) }).catch(() => null); }, // hành động thật qua server: noi (thoại NPC) | nhat (nhặt đồ) | hoisinh — gateway_web /api/hanh
  doItem(o, b) { const uong=b.uong??this.drinkPacket?.(o);return this.call("POST", "do", { o, ...b, ...(uong?{uong}:{}) }); },
  travel(o,b,opt={}) { return this.call('POST','travel',{o,...b},opt); },
  moKho(o, script) { return this.call("POST", "mo-kho", { o, script }); },
  devSync(o, hero) { return this.call("POST", "quan-tri/nv", { o, hero }); },
  thuongDN(o, b) { return this.call("POST", "thuong-dn", { o, ...b }); }, // đăng nhập nhận thưởng: {} xem | { nhan, chon? } nhận
  maQua(o, ma) { return this.call("POST", "ma-qua", { o, ma }); }, // mã kích hoạt — Lễ quan (may-chu/ma-qua.js): -> { ds, loi, nv, tui }
  xepHang() { return this.call("GET", "xep-hang"); }, // bảng xếp hạng (may-chu/xep-hang.js)
  daTau(o, b) { return this.call("POST", "da-tau", { o, ...b }); }, // Dã Tẩu (may-chu/da-tau.js): { viec, … }
  thuongOnline(o, b) { return this.call("POST", "thuong-online", { o, ...b }); },
  thuongCap(o, b) { return this.call("POST", "thuong-cap", { o, ...b }); }, // Thưởng thăng cấp (may-chu/thuong-cap.js): { viec: "mo" | "xem" | "nhan" } // Online nhận thưởng (may-chu/online.js): { viec: "mo" | "xem" | "nhan" }
  thanHanh(o, b) { return this.call("POST", "than-hanh", { o, ...b }); }, // Thần Hành Phù: đặt điểm hồi sinh (backend/src/api/than-hanh.js)
  tanThu(o, b) { return this.call("POST", "tan-thu", { o, ...b }); }, // Túi hỗ trợ tân thủ (backend/src/api/tan-thu.js): { viec: "mo" | "nhan", vk }
  // G0: Phân Thân đã gỡ khỏi client (không còn phương thức phanThan). // Phân Thân (may-chu/phan-than.js — anh 05/11): { viec: "mo" | "thue" | "goi" | "cat", id? } -> { pt, ds?, msg?, tui?, nv? }
  phucDuyen(o, b) { return this.call("POST", "phuc-duyen", { o, ...b }); }, // phúc duyên (may-chu/phuc-duyen.js): { viec: "mo" | "nhan" | "xem" | "about" | "shop" }
  pld(o, b, opt={}) { return this.call("POST", "pld", { o, ...b },opt); }, // Ferry queries; mutations use durable travel.
  satThu(o, b) { return this.call("POST", "sat-thu", { o, ...b }); }, // Boss Sát thủ — Nhiếp Thí Trần (may-chu/sat-thu.js): { viec, cap?, id?, u? }
  ruongTb(o, id) { return this.call("POST", "ruong-tb", { o, id }); }, // mở Rương Thần Bí (may-chu/ruong-tb.js)
  minhChu(o, b) { return this.call("POST", "minh-chu", { o, ...b }); }, // nhiệm vụ Võ Lâm Minh Chủ (may-chu/minh-chu.js): { viec, ai?, cay? }
  tuLam(o, b) { return this.call("POST", "tu-lam", { o, ...b }); },
  phongHoa(o, b) { return this.call("POST", "phong-hoa", { o, ...b }); }, // Phong Hỏa Liên Thành — Vệ binh thành môn Biện Kinh (may-chu/phong-hoa.js): { viec: "mo" | "vao" }
  lichHd(o) { return this.call("POST", "lich-hd", { o }); }, // Hướng dẫn hoạt động (may-chu/lich-hd.js — anh 05/11): lịch + trạng thái + số lần hôm nay
  // Tra cứu (may-chu/tra-cuu.js): giữ bản đã tải, gửi ETag — máy chủ trả 304 khi chưa đổi
  async traCuu() {
    let r;
    try { r = await fetch("api/tra-cuu", { credentials: "same-origin", cache: "no-store", headers: this._tcv && this._tc ? { "If-None-Match": this._tcv } : {} }); }
    catch { throw Object.assign(new Error("Không kết nối được máy chủ"), { net: true }); }
    if (r.status === 304 && this._tc) return this._tc;
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.loi || `Máy chủ báo lỗi ${r.status}`), { status: r.status, ma: j.ma }); }
    this._tc = await r.json(); this._tcv = r.headers.get("ETag") || this._tc.v; return this._tc;
  },
  phongHoaQt(b) { return this.call("POST", "phong-hoa-qt", b); }, // Phong Hỏa Liên Thành — quản trị thử: { viec: "mo" (baoDanh?, danh?, chuSoai?) | "huy" | "ket" | "xem" } // Trợ Thủ tự làm nhiệm vụ ngày (may-chu/tu-lam.js): { viec: "mo" (+ loai) | "dt" | "st", … }
  tongKimQt(b) { return this.call("POST", "tong-kim-qt", b); }, // Tống Kim bãi thử (chỉ quản trị — may-chu/tong-kim.js quanTri): { viec: "mo" (bai, trai, soBot, tri, cap, hs, moi) | "huy" | "xem" | "phe" | "soBot" | "tri" | "hs" } + trận thật (đợt 2): "moTran" (baoDanh, danh, soai1, soai2 — phút) | "ketTran" | "huyTran"
  // Tống Kim trận thật (anh 06/11 — may-chu/tong-kim.js lam): Mộ binh quan / Quân Nhu quan Biện Kinh: { viec: "mo" | "phe" (x = 0 Tống | 1 Kim) | "vao" | "luat" |
  // "qn" | "shop" | "duc" | "ducOk" } -> { say?: { text, opts: [[nhãn, việc, x?]] }, talk?: { text }, vao?: { zone, at }, shop?: { hang: [[k, giá]], diem }, tin?, nv?, tui? }
  tongKim(o, b) { return this.call("POST", "tong-kim", { o, ...b }); },
  phuQuy(o, b) { return this.call("POST", "phu-quy", { o, ...b }); }, // Phú Quý Cẩm Hạp — Thần Tài (may-chu/phu-quy.js): { viec, n? }
  tayTuy(o, b) { return this.call("POST", "tay-tuy", { o, ...b }); }, // đảo Tẩy Tủy — Xa phu / Thích Minh (may-chu/tay-tuy.js): { viec }
  vuotAi(o, b) { return this.call("POST", "vuot-ai", { o, ...b }); }, // Vượt Ải trong ải (may-chu/vuot-ai.js): { viec: "ra" | "chet" | "xem" }
  viemDe(o, b) { return this.call("POST", "viem-de", { o, ...b }); }, // Viêm Đế Bảo Tàng (may-chu/viem-de.js): { viec, n? }
  nhatChiaSe(o, b) { return this.call("POST", "nhat-chia-se", { o, ...b }); }, // tham khảo cài đặt Nhặt đồ (may-chu/nhat-chia-se.js): { viec: "ds" | "chiaSe" | "go", nhat? } -> { ds, toi }
  doi(o, b) { return this.call("POST", "doi", { o, ...b }); }, // tổ đội (may-chu/to-doi.js): { viec: "lap" | "moi" | "nhan" | "tuChoi" | "roi" | "duoi" | "giao" | "giai", ten?, id? }
  // giao dịch (may-chu/giao-dich.js — anh 30/10): { viec: "mo" | "xin" | "nhan" | "tuChoi" | "dat" | "tien" | "khoa" | "xn" | "huy", ten?, id?, on?, ds?, n? } -> { gd, msg?, nv?, tui? }
  _tradeViews: new Map(),
  rememberTrade(o,gd) {
    if (Number.isSafeInteger(gd?.id)) this._tradeViews.set(o,{id:gd.id,rev:gd.rev});
    else this._tradeViews.delete(o);
  },
  async giaoDich(o, b) {
    const seen = this._tradeViews.get(o);
    // Preserve the snapshot the player saw; never replace it with a fresh read
    // immediately before confirming an offer.
    let result;
    try {
      result = await this.call("POST", "giao-dich", { o, id: seen?.id, rev: seen?.rev, ...b });
    } catch (error) {
      if (error.status === 409) {
        // Refresh what is displayed, but never replay the rejected action.
        try {
          const fresh = await this.call("POST", "giao-dich", { o, viec: 'xem' });
          this.rememberTrade(o,fresh.gd);
          error.gd = fresh.gd;
        } catch { /* preserve the original rejected action and its error */ }
      }
      throw error;
    }
    if ('gd' in result) {
      this.rememberTrade(o,result.gd);
    }
    return result;
  },
  xemDo(o, ten) { return this.call("POST", "xem-do", { o, ten }); }, // xem trang bị người chơi ở gần (may-chu/api.js xemDo) -> { nv }
  // Tiện ích cá nhân F9–F16 (backend/src/api/tienich.js, tocao.js, banbe.js, loinnhan.js, diemdanh.js)
  tomTatPhien(o) { return this.call("POST", "tom-tat-phien", { o }); },
  thongKe(o) { return this.call("POST", "thong-ke", { o }); },
  nhacHoatDong(b) { return this.call("POST", "nhac-hoat-dong", b || {}); },
  diemDanh(o, b) { return this.call("POST", "diem-danh", { o, ...(b || {}) }); },
  banBe(o, b) { return this.call("POST", "ban-be", { o, ...(b || {}) }); },
  loiNhan(o, b) { return this.call("POST", "loi-nhan", { o, ...(b || {}) }); },
  baoLoi(o, b) { return this.call("POST", "bao-loi", { o, ...(b || {}) }); },   // A: báo lỗi trong game
  npcHang(o, b) { return this.call("POST", "npc-hang", { o, ...(b || {}) }); },
  npcSuKien(o, b) { return this.call("POST", "npc-su-kien", { o, ...(b || {}) }); },   // cụm 4: NPC sự kiện tháng
  bang(o, b) { return this.call("POST", "bang", { o, ...(b || {}) }); },   // cụm 3: bang hội người chơi
  congThanh(o, b) { return this.call("POST", "cong-thanh", { o, ...(b || {}) }); },   // cụm 3: Công Thành Quan
  npcCongTrang(o, b) { return this.call("POST", "npc-cong-trang", { o, ...(b || {}) }); },   // cụm 3: Công Trạng Quan + Cột Cờ
  npcKimHoang(o, b) { return this.call("POST", "npc-kim-hoang", { o, ...(b || {}) }); },   // cụm 2: Thợ Kim Hoàng + phân tách
  npcTayLuyen(o, b) { return this.call("POST", "npc-tay-luyen", { o, ...(b || {}) }); },   // cụm 2: tẩy luyện đồ xanh
  npcHuyenTinh(o, b) { return this.call("POST", "npc-huyen-tinh", { o, ...(b || {}) }); },   // cụm 2: ghép Huyền Tinh
  npcVang(o, b) { return this.call("POST", "npc-vang", { o, ...(b || {}) }); },   // cụm 1: trang bị vàng 3 bậc   // M3: hàng 4 NPC Tương Dương
  duocDiem(o, b) { return this.call("POST", "duoc-diem", { o, ...(b || {}) }); },
    soNhap(o, b) { return this.call("POST", "so-nhap", { o, ...(b || {}) }); },
  vanNhi(o, b) { return this.call("POST", "van-nhi", { o, ...(b || {}) }); },
    longKhi(o, b) { return this.call("POST", "long-khi", { o, ...(b || {}) }); },
  nhapPhai(o, b) { return this.call("POST", "nhap-phai", { o, ...(b || {}) }); },
  toCao(o, b) { return this.call("POST", "to-cao", { o, ...(b || {}) }); },
  cho(o, b) { return this.call("POST", "cho", { o, ...b }); }, // chợ trời (may-chu/cho-troi.js): { viec: "toi" | "loiRao" | "dinhGia" | "thuHoi" | "mo" | "xem" | "mua" | "ds", … }
  devHoatDong(o, b) { return this.call("POST", "quan-tri/hoat-dong", { o, ...b }); }, // công cụ thử: { hd: "pld" | "dt" | "st" | "va", viec, … }
  devUyThac(o, b) { return this.call("POST", "quan-tri/uy-thac", { o, ...b }); }, // công cụ thử: ủy thác ngay / xem trạng thái ủy thác

  save(hero) {
    if (!this.me || !hero) return;
    const o = hero.slot | 0;
    this.me.nv[o] = JSON.parse(JSON.stringify(hero));
    if (this.server) return; // trạng thái do server giữ: không gửi lên nữa
    this._dirty.add(o);
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), SAVE_DELAY);
  },
  async flush(keepalive) {
    clearTimeout(this._timer);
    if (this.server || !this.me || !this._dirty.size) return;
    if (this._busy && !keepalive) { this._again = true; return; }
    const list = [...this._dirty]; this._dirty.clear(); this._busy = true;
    try {
      for (const o of list) {
        const h = this.me && this.me.nv[o]; if (!h) continue;
        try { const j = await this.call("PUT", "nv/" + o, { hero: h }, { keepalive }); if (j.online) this.online = j.online; if (j.nv) Object.assign(h, j.nv); }
        catch (e) {
          if (e.ma === "het-phien") return;
          if (e.net) this._dirty.add(o); // mất mạng: giữ lại, lần lưu sau gửi tiếp
          const t = Date.now();
          if (this.onWarn && t - this._warnAt > 30000) { this._warnAt = t; this.onWarn("Chưa lưu được lên máy chủ: " + e.message); }
        }
      }
    } finally {
      this._busy = false;
      if (this._again) { this._again = false; this.flush(); }
    }
  },
};

// B5: dong phien game phia may chu khi roi trang (doi trang / dong tab).
// Khong co buoc nay may chu chi nha nhan vat sau khi het han ping (~73 s).
if (typeof addEventListener === "function") addEventListener("pagehide", () => {
  try { navigator.sendBeacon("api/thoat"); } catch (e) { /* trinh duyet cu: bo qua */ }
});

