import {stagingAccess} from './staging-access.js';
/**
 * Backend cho web client Võ Lâm Idle — Cloudflare Worker + D1 + Durable Object.
 *
 * Hợp đồng API lấy từ client (src/game/net.js) và đối chiếu với server tham chiếu:
 *   POST /api/dang-nhap {ten, mk}      -> { ten, admin, nv:[hero|null x3] } + cookie phien
 *   POST /api/dang-xuat                -> { ok }
 *   GET  /api/toi                      -> { ten, admin, nv }
 *   POST /api/nv/:slot {hero}          -> { hero }        (tạo nhân vật)
 *   PUT  /api/nv/:slot {hero}          -> { ok, online }  (lưu nhân vật)
 *   DELETE /api/nv/:slot               -> { ok }
 *   POST /api/nhip {o, s, tin, ...}    -> { ai, tin, tinId, online, nv? }
 *   POST /api/chat {o, ch, t}          -> { ok, tin }
 *   GET  /api/xep-hang                 -> { ds:[{n,lvl,exp,fac,tien}] }
 *   GET  /api/ws                       -> WebSocket (Durable Object "Phong" theo khu vực)
 *
 * Phiên: cookie `phien` = base64url(payload).hmac — payload {u: userId, t: hạn}.
 * Mật khẩu: PBKDF2-SHA256 120k vòng, salt 16 byte.
 */

import { chayCoThu, XungDot } from "./nguyentu.js";
import {runRoomRewardRetention,ROOM_REWARD_RETENTION_JOB} from './room-reward-retention-job.js';
import { json, loi, nguoiDung } from "./util.js";
import {requestRealmPolicy, RealmPolicyError} from './realm-policy.js';
import {supporter} from './api/supporter.js';
import {weekly} from './api/weekly.js';
import {power} from './api/power.js';
import { dangNhap, dangKy, taiNguyen, trangThai, anhCho, dangXuat, toi } from "./api/taikhoan.js";
import { nhanVat } from "./api/nv.js";
import { nhip, chat } from "./api/nhip.js";
import { doVat } from "./api/do.js";
import {openDrinkStream} from './api/drink-stream.js';
import {openPveWorld} from './api/pve-world.js';
import {openPveStream} from './api/pve-stream.js';
import {openPveAction} from './api/pve-action.js';
import {openPveClaim} from './api/pve-claim.js';
import {travel} from './api/travel.js';
import {moKho} from './api/mokho.js';
import {openPrivatePosition} from './api/private-position.js';
import {privateFarm} from './api/privatefarm.js';
import { quanTri } from "./api/quantri.js";
import { tuLam } from "./api/tulam.js";
import { minhChu } from "./api/minhchu.js";
import { nhatChiaSe } from "./api/nhatchiase.js";
import { ruongTb } from "./api/ruongtb.js";
import { thuongDn } from "./api/thuongdn.js";
import { chiso } from "./api/chiso.js";
import { nhiemVu } from "./api/nhiemvu.js";
import { soNhap } from "./api/sonhap.js";
import { duocDiem } from "./api/duocdiem.js";
import { vanNhi } from "./api/vannhi.js";
import { longKhi } from "./api/longkhi.js";
import { nhapPhai } from "./api/nhapphai.js";
import { phongHoa } from "./api/phonghoa.js";
import { vuotAi } from "./api/vuotai.js";
import { tayTuy } from "./api/taytuy.js";
import { phuQuy } from "./api/phuquy.js";
import { viemDe } from "./api/viemde.js";
import { tongKim } from "./api/tongkim.js";
import { daTau } from "./api/datau.js";
import { doiNhom } from "./api/doi.js";
import { giaoDich } from "./api/giaodich.js";
import { choTroi } from "./api/cho.js";
import { lichHd } from "./api/lichhd.js";
import { maQua } from "./api/maqua.js";
import { baoTriDangMo } from "./cauhinh.js";
import { traCuu, xepHang } from "./api/tracuu.js";
import { xemDo } from "./api/xemdo.js";
import { thuongOnline } from "./api/thuongonline.js";
import { thuongCap } from "./api/thuongcap.js";
import { tanThu } from "./api/tan-thu.js";
import { thanHanh } from "./api/than-hanh.js";
import { phucDuyen } from "./api/phucduyen.js";
import { lichSu } from "./api/lichsu.js";
import { tomTatPhien, thongKe, nhacHoatDong } from "./api/tienich.js";
import { toCao } from "./api/tocao.js";
import { baoLoi } from "./api/baoloi.js";
import { npcHang } from "./api/npchang.js";
import { npcSuKien } from "./api/npcsukien.js";   // cụm 4: sự kiện tháng
import { bang } from "./api/bang.js";   // cụm 3: bang hội người chơi
import { congThanh } from "./api/congthanh.js";   // cụm 3: Công Thành Quan
import { npcCongTrang } from "./api/npccongtrang.js";   // cụm 3: Công Trạng Quan + Cột Cờ
import { npcKimHoang } from "./api/npckimhoang.js";   // cụm 2: Thợ Kim Hoàng + phân tách
import { npcTayLuyen } from "./api/npctayluyen.js";   // cụm 2: tẩy luyện đồ xanh
import { npcHuyenTinh } from "./api/npchuyentinh.js";   // cụm 2: ghép Huyền Tinh
import { npcVang } from "./api/npcvang.js";   // cụm 1: trang bị vàng 3 bậc   // M3: hàng 4 NPC Tương Dương   // A: báo lỗi trong game
import { banBe } from "./api/banbe.js";
import { loiNhan } from "./api/loinnhan.js";
import { diemDanh } from "./api/diemdanh.js";
import { satThu } from "./api/satthu.js";
import { pld } from "./api/pld.js";
import { thoat } from "./api/thoat.js";
import { portal, sameOriginWrite, authRateLimit } from "../../portal/src/server.js";
import { dangMo } from "./congtac.js";
import { demViec } from "./gioihan-viec.js";
import { hopLeZone } from "./zone.js";
import { moWs, dongWs } from "./wslimit.js";

export { Phong } from "./phong/index.js";
export { PveWorld } from './phong/pve-world.js';

// F1: endpoint nào thuộc tính năng có công tắc (tắt = 503 "Tính năng đang tắt").
// Thêm tính năng mới thì thêm một dòng ở đây + một dòng ở backend/src/congtac.js.
const TINH_NANG = {
  "thuong-dn:POST": "thuong-dn",
  "thuong-online:POST": "thuong-online",
  "thuong-cap:POST": "thuong-cap",
  "tan-thu:POST": "tan-thu",
  "phuc-duyen:POST": "phuc-duyen",
  "xem-do:POST": "xem-do",
  "lich-su:POST": "lich-su",
  "quan-tri/thong-bao-hen:POST": "thong-bao-hen",
  "quan-tri/gian-lan:POST": "gian-lan",
  "tom-tat-phien:POST": "tom-tat-phien",
  "thong-ke:POST": "thong-ke",
  "nhac-hoat-dong:POST": "nhac-hoat-dong",
  "to-cao:POST": "to-cao",
  "ban-be:POST": "ban-be",
  "loi-nhan:POST": "loi-nhan",
  "diem-danh:POST": "diem-danh",
  "bao-loi:POST": "bao-loi",
  "npc-hang:POST": "npc-hang",
  "npc-cong-trang:POST": "npc-cong-trang",
  "npc-su-kien:POST": "npc-su-kien",
  "bang:POST": "bang",
  "cong-thanh:POST": "cong-thanh",
  "npc-kim-hoang:POST": "npc-kim-hoang",
  "npc-tay-luyen:POST": "npc-tay-luyen",
  "npc-huyen-tinh:POST": "npc-huyen-tinh",
  "npc-vang:POST": "npc-vang",   // cụm 1: trang bị vàng   // M3: hàng NPC        // A: báo lỗi trong game
};

const CSP = "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; " +
  "img-src 'self' data: blob:; media-src 'self'; font-src 'self' data:; " +
  "style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' ws: wss:; object-src 'none'";

// Audit 22/11/2026 (F17): "connect-src ws: wss:" cho phép mở WebSocket tới MỌI host (kênh rò dữ liệu nếu có XSS).
// Thu về đúng host đang phục vụ; ghi rõ wss://host vì Safari cũ không coi wss cùng host là khớp 'self'.
function cspCungHost(res, request) {
  const csp = res.headers.get("Content-Security-Policy");
  if (!csp || !csp.includes(" ws: wss:")) return res;
  const u = new URL(request.url);
  const h = new Headers(res.headers);
  h.set("Content-Security-Policy", csp.replace(" ws: wss:", ` wss://${u.host}` + (u.protocol === "http:" ? ` ws://${u.host}` : "")));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

// G6: tiêu đề bảo mật cho mọi phản hồi do Worker phục vụ (HTML/tĩnh/API). Không ghi đè nếu nơi khác đã đặt.
function baoMat(res) {
  const h = new Headers(res.headers);
  if (!h.has("Content-Security-Policy")) h.set("Content-Security-Policy", CSP);
  if (!h.has("X-Frame-Options")) h.set("X-Frame-Options", "DENY");
  if (!h.has("Referrer-Policy")) h.set("Referrer-Policy", "no-referrer");
  if (!h.has("X-Content-Type-Options")) h.set("X-Content-Type-Options", "nosniff");
  if (!h.has("Strict-Transport-Security")) h.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

// Route của client cũ mà Worker CỐ Ý không mở: trả 404 ngay (bề mặt tối thiểu), không tốn xác thực/đọc D1.
const KHONG_MO = new Set(["danh:POST", "hanh:POST", "phan-than:POST", "phong-hoa-qt:POST", "tong-kim-qt:POST"]);

const CONG_KHAI = {
  "dang-nhap:POST": dangNhap,
  "dang-ky:POST": dangKy,
  "tai-nguyen:GET": taiNguyen,
  "trang-thai:GET": trangThai,
  "anh-cho:GET": anhCho,
};

// Endpoint cần phiên đăng nhập; khoá = "<đường dẫn sau /api/>:<phương thức>"
const RIENG = {
  "private-farm:POST": privateFarm,
  "dang-xuat:POST": dangXuat,
  "toi:GET": toi,
  "nhip:POST": nhip,
  "chat:POST": chat,
  "do:POST": doVat,
  "drink-stream:POST": openDrinkStream,
  "pve-world:POST": openPveWorld,
  "pve-stream:POST": openPveStream,
  "pve-action:POST": openPveAction,
  "pve-claim:POST": openPveClaim,
  'weekly:GET': weekly,
  'weekly:POST': weekly,
  'luc-chien:GET': power,
  'supporter:GET': supporter,
  'supporter:POST': supporter,
  "travel:POST": travel,
  "private-position:POST": openPrivatePosition,
  "tu-lam:POST": tuLam,
  "minh-chu:POST": minhChu,
  "nhat-chia-se:POST": nhatChiaSe,
  "ruong-tb:POST": ruongTb,
  "thuong-dn:POST": thuongDn,
  "chiso:GET": chiso,
  "nhiem-vu:GET": nhiemVu,
  "nhiem-vu:POST": nhiemVu,
  "so-nhap:POST": soNhap,
  "long-khi:POST": longKhi,
    "van-nhi:POST": vanNhi,
    "duoc-diem:POST": duocDiem,
  "nhap-phai:POST": nhapPhai,
  "phong-hoa:POST": phongHoa,
  "vuot-ai:POST": vuotAi,
  "tay-tuy:POST": tayTuy,
  "phu-quy:POST": phuQuy,
  "viem-de:POST": viemDe,
  "tong-kim:POST": tongKim,
  "da-tau:POST": daTau,
  "mo-kho:POST": moKho,
  "doi:POST": doiNhom,
  "giao-dich:POST": giaoDich,
  "cho:POST": choTroi,
  "lich-hd:POST": lichHd,
  "ma-qua:POST": maQua,
  "tra-cuu:GET": traCuu,
  "xep-hang:GET": xepHang,
  "xem-do:POST": xemDo,
  "thuong-online:POST": thuongOnline,
  "thuong-cap:POST": thuongCap,
  "tan-thu:POST": tanThu,
  "than-hanh:POST": thanHanh,
  "phuc-duyen:POST": phucDuyen,
  "lich-su:POST": lichSu,
  "tom-tat-phien:POST": tomTatPhien,
  "thong-ke:POST": thongKe,
  "nhac-hoat-dong:POST": nhacHoatDong,
  "to-cao:POST": toCao,
  "bao-loi:POST": baoLoi,
  "npc-hang:POST": npcHang,
  "npc-cong-trang:POST": npcCongTrang,
  "npc-su-kien:POST": npcSuKien,
  "bang:POST": bang,
  "cong-thanh:POST": congThanh,
  "npc-kim-hoang:POST": npcKimHoang,
  "npc-tay-luyen:POST": npcTayLuyen,
  "npc-huyen-tinh:POST": npcHuyenTinh,
  "npc-vang:POST": npcVang,
  "ban-be:POST": banBe,
  "loi-nhan:POST": loiNhan,
  "diem-danh:POST": diemDanh,
  "sat-thu:POST": satThu,
  "pld:POST": pld,
  "thoat:POST": thoat,
};

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p.startsWith('/api/')) {
      const denied = sameOriginWrite(request);
      if (denied) return denied;
      const limited = await authRateLimit(request, env);
      if (limited) return limited;
    }
    const portalResponse = p === '/ws' ? null : await portal(request, env, ctx);
    if (portalResponse) return baoMat(portalResponse);
    if (p.startsWith('/media/')) {
      if (!env.MEDIA) return new Response('Not found', { status: 404 });
      // Mã hoá hỏng (ví dụ "/media/%") làm decodeURIComponent ném URIError; đó là 404, không phải 500.
      let key;
      try { key = decodeURIComponent(p.slice('/media/'.length)); } catch { return new Response('Not found', { status: 404 }); }
      if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*\.(?:png|jpe?g|webp)$/i.test(key) || key.includes('..') || key.includes('//')) return new Response('Not found', { status: 404 });
      const object = await env.MEDIA.get(key);
      if (!object) return new Response('Not found', { status: 404 });
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      headers.set('X-Content-Type-Options', 'nosniff');
      return new Response(request.method === 'HEAD' ? null : object.body, { headers });
    }
    if (p === '/play') return Response.redirect(url.origin + '/play/', 308);    if (p === '/play/') {
      const response = await env.ASSETS.fetch(new Request(url.origin + '/game', request));
      let html = (await response.text()).replace('<head>', '<head><base href="/">').replaceAll('Võ Lâm Idle', 'Huyền Thiết Khai Phong');
      if (env.PUBLIC_REGISTRATION !== '0') html = html.replace('Chưa có tài khoản? Nhờ quản trị máy chủ tạo cho.', 'Chưa có tài khoản? <a href="/dang-ky/">Đăng ký tại đây</a>.');
      return baoMat(new Response(request.method === 'HEAD' ? null : html, {status:response.status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}));
    }

    // WebSocket tới Durable Object — phải đứng TRƯỚC nhánh /api/* (nếu không sẽ bị 501)
    if (p === "/api/ws" || p === "/ws") {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return loi(426, 'Cần kết nối WebSocket');
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return loi(403, 'Nguồn yêu cầu không hợp lệ');
      const zone = Number(url.searchParams.get("zone") || 0) | 0;
      // G6: chỉ bãi/phòng có thật mới được mở DO (chặn tạo DO tuỳ ý bằng zone lạ)
      if (!hopLeZone(zone)) return loi(400, "Bãi không hợp lệ", "bai-la");
      const phong = env.PHONG.get(env.PHONG.idFromName("zone-" + zone));
      // xác thực bằng cookie phiên rồi gắn danh tính cho DO (header tự khai từ client luôn bị xoá)
      const h = new Headers(request.headers);
      h.delete("X-Uid"); h.delete("X-Tk");
      const nd = await nguoiDung(request, env).catch(() => null);
      // G6: WebSocket PHẢI có phiên — trước đây khách ẩn danh vẫn mở được (uid 0) vào bất kỳ "zone-<số>"
      // (spam chat/hiện diện + tạo DO tuỳ ý → tốn phí). Chặn trước khi chạm DO.
      if (!nd) return loi(401, "Chưa đăng nhập", "het-phien");
      const stagingDenied=stagingAccess(env,nd);if(stagingDenied)return stagingDenied;
      // G6: tối đa 3 kết nối mỗi tài khoản (DO xoá dòng khi đóng; hết hạn 5 phút là lưới an toàn)
      const sockId = await moWs(env, nd.id);
      if (!sockId) return loi(429, "Mở quá nhiều kết nối game — đóng bớt tab rồi thử lại", "thu-lai-sau");
      h.set("X-Ws-Id", sockId);
      h.set("X-Uid", String(nd.id)); h.set("X-Tk", nd.ten);
      try {
        const response = await phong.fetch(new Request(request, { headers: h }));
        if (response.status !== 101) await dongWs(env, nd.id, sockId);
        return response;
      } catch {
        await dongWs(env, nd.id, sockId);
        return loi(503, 'Kết nối game tạm thời không khả dụng');
      }
    }

    if (p.startsWith("/api/")) {
      const goc = p.slice(5);              // "dang-nhap", "toi", "nv/0"…
      const phuong = request.method;
      if (KHONG_MO.has(goc + ":" + phuong)) return loi(404, "Không có chức năng này", "khong-co");
      const c = { request, env, url, p, goc, phuong, ctx, nd: null };

      try {
        const congKhai = CONG_KHAI[goc + ":" + phuong];
        if (congKhai) { const r = await congKhai(c); if (r) return r; }

        c.nd = await nguoiDung(request, env);
        if (!c.nd) return loi(401, "Chưa đăng nhập", "het-phien");
        const stagingDenied=stagingAccess(env,c.nd);if(stagingDenied)return stagingDenied;
        if (!c.nd.admin && !(goc === 'dang-xuat' && phuong === 'POST')) { const bt = await baoTriDangMo(env); if (bt) return loi(503, bt.cau, "bao-tri"); }

        // F1: công tắc tính năng (mặc định bật; quản trị tắt qua /api/quan-tri/cong-tac)
        const tn = TINH_NANG[goc + ":" + phuong];
        if (tn && !(await dangMo(env, tn))) return loi(503, "Tính năng đang tắt", "tinh-nang-tat");

        let h = RIENG[goc + ":" + phuong];
        if (!h && /^nv\/(\d+)$/.test(goc)) h = nhanVat;
        if (!h && goc.startsWith("quan-tri/")) h = quanTri;
        if (h) { const r = await chayCoThu(c, h); if (r) return r; }

        return loi(501, "Chưa hỗ trợ trên bản Cloudflare: " + goc, "chua-ho-tro");
      } catch (e) {
        if (e instanceof XungDot) {
          // G6: chống cố ý gây xung đột liên tục (mỗi lần 409 = 6 lần chạy lại handler).
          // Quá 30 lần 409/phút/tài khoản -> 429, để người khác không bị đẩy vào vòng chạy lại.
          const dem = c.nd && c.nd.id ? await demViec(env, c.nd.id, "xung-dot", 60000, 1).catch(() => 0) : 0;
          if (dem > 30) return loi(429, "Dữ liệu đang xung đột liên tục — chờ một phút rồi thử lại", "thu-lai-sau");
          return loi(409, "Dữ liệu vừa thay đổi, hãy thử lại", "xung-dot");
        }
        console.error('Game API failed', goc, e.message);
        return loi(500, "Lỗi máy chủ. Vui lòng thử lại.");
      }
    }

    // Service worker của client đăng ký với scope "/" nên phải cho phép rõ ràng
    const res = await env.ASSETS.fetch(request);
    if (p.endsWith("/sw.js")) {
      const copy = new Headers(res.headers);
      copy.set("Service-Worker-Allowed", "/");
      copy.set("Cache-Control", "no-cache");
      // CSP không áp cho sw.js (script worker), nhưng vẫn thêm nosniff/frame
      return baoMat(new Response(res.body, { status: res.status, headers: copy }));
    }
    return baoMat(res);
  },
};

// Apply the same policy to HTTP early returns (including API errors).
// Upgrade responses retain their original WebSocket and lease lifecycle.
export default {
  async scheduled(controller,env){
    if(controller.cron!==ROOM_REWARD_RETENTION_JOB.cron)return;
    try{const result=await runRoomRewardRetention(env);console.log('room-reward-retention',JSON.stringify(result));}
    catch(error){console.error('room-reward-retention-failed');throw error;}
  },
  async fetch(request, env, ctx) {
    // Every deployment must name its realm. Legacy single-realm hosts opt in
    // explicitly with REALM_COMPAT=1; anything else is closed before DB access.
    if (env.REALM_ID || env.REALM_COMPAT !== '1') {
      try { requestRealmPolicy(request, env); }
      catch (error) {
        if (!(error instanceof RealmPolicyError)) throw error;
        const message = error.code === 'realm-config'
          ? 'Phiên bản game chưa được cấu hình. Vui lòng thử lại sau.'
          : 'Hoạt động này chưa mở trong phiên bản thử nghiệm.';
        return baoMat(json({ok:false,loi:message,ma:error.code,code:error.code},503));
      }
    }
    const response = await worker.fetch(request, env, ctx);
    return response.status === 101 ? response : cspCungHost(baoMat(response), request);
  },
};
