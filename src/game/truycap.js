// UI-5: truy cập bằng bàn phím + trình đọc màn hình cho nút HUD dựng bằng <div> (điện thoại [data-a], khung HUD máy tính .jx-btn).
// - role="button" + tabindex="0" + aria-label (title / chữ trong nút) cho nút chưa có; Enter / Space = bấm (click) khi nút đang giữ focus
// - khung focus nhìn thấy (:focus-visible, game.css) chỉ hiện khi dùng bàn phím — chuột / cảm ứng không đổi
// Không đổi chỗ / cỡ / hành vi chạm. Cửa sổ game: role="dialog" + aria-label đặt ở uiwin.js.
const NUT = "#dt [data-a], #jxhud .jx-btn";
const NATIVE = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/;

export function nhanNut(el) {
  const t = (el.getAttribute("title") || el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
  return t || el.dataset.a || el.dataset.k || "";
}
export function ganNut(el) {
  if (!el || el.nodeType !== 1 || NATIVE.test(el.tagName) || el.dataset.tc) return false;
  el.dataset.tc = "1";
  if (!el.hasAttribute("role")) el.setAttribute("role", "button");
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
  const ten = nhanNut(el); if (ten && !el.hasAttribute("aria-label")) el.setAttribute("aria-label", ten);
  return true;
}
function quet(goc) {
  if (!goc || goc.nodeType !== 1) return;
  if (goc.matches(NUT)) ganNut(goc);
  for (const e of goc.querySelectorAll(NUT)) ganNut(e);
}
let daBat = false;
export function batTruyCap() {
  if (daBat || typeof document === "undefined") return; daBat = true;
  const chay = () => {
    quet(document.body);
    let cho = false; const hang = new Set();
    new MutationObserver((ds) => {
      for (const d of ds) for (const n of d.addedNodes) hang.add(n);
      if (cho) return; cho = true;
      requestAnimationFrame(() => { cho = false; for (const n of hang) quet(n); hang.clear(); });
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) chay(); else addEventListener("DOMContentLoaded", chay, { once: true });
  // Enter / Space trên nút đang giữ focus = bấm. Chặn tiếp để phím tắt của game (Enter mở chat, Space …) không chạy theo
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target;
    if (!el || el.nodeType !== 1 || !el.dataset || !el.dataset.tc || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault(); e.stopPropagation();
    el.click();
  }, true);
}
