// R3 — một định nghĩa "được chuyển nhượng" dùng chung cho chợ trời và giao dịch tay.
// Món có hạn (het — ngựa/đồ Kỳ Trân Các) hoặc khoá bảo hiểm (kbh) không rời khỏi nhân vật.
// Kho/rương cùng nhân vật (kho.js act "cat") KHÔNG phải chuyển nhượng nên không áp hàm này.
export const LOI_KHONG_CHUYEN_NHUONG = "Vật phẩm này không thể chuyển nhượng";

export function duocChuyenNhuong(it) {
  if (!it || typeof it !== "object") return false;
  if (it.kbh) return false;
  if (Number(it.het) > 0) return false;
  return true;
}
