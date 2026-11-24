// A — Báo lỗi trong game: một lớp phủ nhỏ (không đụng khung client), gửi POST /api/bao-loi.
// Tự đính kèm: nhân vật, bản đồ, toạ độ, thiết bị, phiên bản build. Giới hạn 5 lần/giờ do MÁY CHỦ quyết.
import { Net } from "./net.js";

const LOAI = [["hien-thi", "Lỗi hiển thị"], ["chuc-nang", "Lỗi chức năng / nhiệm vụ"], ["do-tien", "Lỗi đồ / tiền"], ["ket-noi", "Lỗi kết nối / giật"], ["khac", "Khác"]];
const DAI = 1000;
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const thietBi = () => {
  try {
    const m = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    return `${m ? "điện thoại" : "máy tính"} · ${innerWidth}×${innerHeight} · ${navigator.userAgent.slice(0, 90)}`;
  } catch (e) { return ""; }
};

let lop = null;

export function moBaoLoi(api) {
  if (lop) { lop.remove(); lop = null; }
  const w = () => (api.hero && api.hero()) || {};
  const vt = () => (w().srv && w().srv.vt) || {};
  const vung = () => { try { return (api.world && api.world() && api.world().zone) || {}; } catch (e) { return {}; } };
  const nguoi = () => { try { return (api.world && api.world() && api.world().player) || {}; } catch (e) { return {}; } };

  const d = document.createElement("div");
  d.className = "bl-lop";
  d.innerHTML = `
    <div class="bl-khung">
      <div class="bl-dau">Báo lỗi<t class="bl-x">✕</t></div>
      <label class="bl-nhan">Loại lỗi
        <select class="bl-loai">${LOAI.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
      </label>
      <textarea class="bl-noi" maxlength="${DAI}" placeholder="Mô tả lỗi bạn gặp (tối đa ${DAI} ký tự)…"></textarea>
      <div class="bl-dem">0 / ${DAI}</div>
      <div class="bl-dinh">Tự đính kèm: ${esc(w().name || "?")} · ${esc(vung().n || "?")} (${esc(vt().z || "?")}) · ${Math.round(vt().x || 0)},${Math.round(vt().y || 0)} · ${esc(thietBi().slice(0, 40))}…</div>
      <div class="bl-nut"><button class="bl-gui" type="button">Gửi</button><button class="bl-dong" type="button">Đóng</button></div>
      <div class="bl-kq"></div>
    </div>
    <style>
      .bl-lop{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}
      .bl-khung{width:min(520px,92vw);background:#1b1a16;color:#e6dcc0;border:1px solid #6b5a35;border-radius:8px;padding:14px;font:14px/1.4 var(--font,sans-serif);box-shadow:0 10px 40px #000}
      .bl-dau{display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:16px;margin-bottom:10px;color:#f0d27a}
      .bl-x{cursor:pointer;font-weight:400;opacity:.8}
      .bl-nhan{display:block;margin:6px 0}
      .bl-loai,.bl-noi{width:100%;box-sizing:border-box;background:#12110e;color:#e6dcc0;border:1px solid #4b4128;border-radius:4px;padding:6px}
      .bl-noi{height:110px;resize:vertical;margin-top:8px}
      .bl-dem{text-align:right;font-size:12px;opacity:.7}
      .bl-dinh{font-size:12px;opacity:.75;margin:6px 0 10px}
      .bl-nut{display:flex;gap:8px;justify-content:flex-end}
      .bl-gui,.bl-dong{background:#3a3222;color:#f0d27a;border:1px solid #6b5a35;border-radius:4px;padding:6px 14px;cursor:pointer}
      .bl-gui{background:#5a4a22}
      .bl-kq{min-height:18px;margin-top:8px;font-size:13px;color:#9fd58a}
    </style>`;
  document.body.appendChild(d);
  lop = d;

  const $ = (s) => d.querySelector(s);
  const noi = $(".bl-noi"), dem = $(".bl-dem"), kq = $(".bl-kq");
  noi.addEventListener("input", () => { dem.textContent = `${noi.value.length} / ${DAI}`; });
  const dong = () => { d.remove(); lop = null; };
  $(".bl-x").onclick = dong; $(".bl-dong").onclick = dong;

  $(".bl-gui").onclick = async () => {
    const noiDung = noi.value.trim();
    if (!noiDung) { kq.textContent = "Chưa nhập nội dung."; kq.style.color = "#e08a7a"; return; }
    if (noiDung.length > DAI) { kq.textContent = `Nội dung tối đa ${DAI} ký tự.`; kq.style.color = "#e08a7a"; return; }
    if (!Net.me) { kq.textContent = "Chưa đăng nhập máy chủ — không gửi được."; kq.style.color = "#e0c07a"; return; }  // bản offline: không có phiên
    $(".bl-gui").disabled = true;
    try {
      const p = nguoi();
      await Net.baoLoi(w().slot | 0, {
        loai: $(".bl-loai").value, noiDung,
        mapId: (vung().id | 0) || 0, x: Math.round(p.x || 0), y: Math.round(p.y || 0),   // dự phòng khi máy chủ chưa có srv.vt
        thietBi: thietBi(), banDung: (Net.sv && Net.sv.phienBan) || "web",
      });
      kq.style.color = "#9fd58a"; kq.textContent = "Đã nhận, cảm ơn bạn!";
      noi.value = ""; dem.textContent = `0 / ${DAI}`;
      setTimeout(dong, 1200);
    } catch (e) {
      kq.style.color = "#e08a7a"; kq.textContent = (e && (e.loi || e.message)) || "Gửi lỗi — thử lại sau.";
      $(".bl-gui").disabled = false;
    }
  };
  noi.focus();
  return d;
}
