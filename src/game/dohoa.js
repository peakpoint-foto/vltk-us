// M5 — Chế độ đồ họa thấp: MỘT công tắc, lưu localStorage (bọc try/catch), đổi là áp ngay không cần tải lại.
// Tác dụng: DPR ≤ 1 · bỏ hiệu ứng kỹ năng (fx.js) · bỏ nhuộm màu theo trạng thái · giảm số bot Tống Kim vẽ mỗi khung.
// Đo 3 giây đầu: nếu < 25 fps thì GỢI Ý bật (không tự đổi — đúng spec E).
const KHOA = "vl-do-hoa-thap";
let thap = false;
try { thap = localStorage.getItem(KHOA) === "1"; } catch (e) { /* chế độ riêng tư: bỏ qua */ }

export const doHoaThap = () => thap;
export const dprToiDa = () => (thap ? 1 : 2);
export const soBotVe = () => (thap ? 12 : 1e9);      // trần số bot Tống Kim vẽ mỗi khung

export function datDoHoaThap(v) {
  thap = !!v;
  try { localStorage.setItem(KHOA, thap ? "1" : "0"); } catch (e) { /* bỏ qua */ }
  try { window.dispatchEvent(new CustomEvent("vl-dohoa", { detail: thap })); } catch (e) { /* bỏ qua */ }
  return thap;
}

// Đo fps trong `giay` giây (dùng để gợi ý). Trả Promise<number>.
export function doFps(giay = 3) {
  return new Promise((ok) => {
    let n = 0;
    const t0 = performance.now();
    const buoc = () => {
      n++;
      if (performance.now() - t0 < giay * 1000) requestAnimationFrame(buoc);
      else ok(Math.round((n * 1000) / (performance.now() - t0)));
    };
    requestAnimationFrame(buoc);
  });
}
