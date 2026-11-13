import DATA from "./so-nhap-thu.json";
import { nhanMon, uMoi } from "./tui.js";
export const LETTER_BRANCHES = DATA.branches;
export const LETTER_ITEMS = new Set(["ms:131", "ms:132", "ms:133", "ms:134", ...DATA.branches.map((b) => b.event)]);

// Chuẩn bị patch, chỉ áp dụng khi tất cả vật phẩm đích đều vào được túi.
export function moThuSoNhap(hero, item) {
  if (!["ms:131", "ms:132", "ms:133", "ms:134"].includes(item?.k)) return null;
  const next = { ...hero, bag: structuredClone(hero.bag || []), taskPc: { ...(hero.taskPc || {}) } };
  const current = next.bag.find((b) => b.u === item.u && b.k === item.k && Number(b.n) > 0);
  if (!current) return { error: "Không có thư trong hành trang" };
  const branch = item.k === "ms:131" ? DATA.branches.find((b) => Number(next.taskPc[b.progress]) === 10) : DATA.branches.find((b) => b.letter === item.k);
  if (!branch) return { error: "Túi thư chưa có nhiệm vụ tương ứng" }; // pack.lua return1: giữ túi.
  current.n--;
  if (!current.n) next.bag.splice(next.bag.indexOf(current), 1);
  let letter = null;
  if (item.k === "ms:131") {
    if (![branch.letter, branch.event].every((k) => nhanMon(next, { k, n: 1 }))) return { error: "Hành trang không đủ chỗ nhận hai bức thư" };
    // Không tái sử dụng UID túi vừa tiêu cho thư mới: request lặp còn giữ UID cũ.
    if (current.n === 0) {
      const recycled = next.bag.find((b) => b.u === current.u);
      if (recycled) recycled.u = uMoi(next);
    }
    next.taskPc[branch.progress] = 20;
    if (Number(next.taskPc[1000]) === 440) next.taskPc[1000] = 1000;
  } else if (Number(next.taskPc[branch.progress]) === 20) {
    next.taskPc[branch.progress] = 30;
    if ((Number(next.taskPc[branch.main]) || 0) < 10) next.taskPc[branch.main] = 10;
    letter = branch.text.replaceAll("{name}", String(hero.name || ""));
  }
  return { bag: next.bag, taskPc: next.taskPc, letter,
    msg: item.k === "ms:131" ? "Đã mở túi thư của Long Ngũ; nhấn chuột phải vào thư để đọc." : "Đã đọc thư của Long Ngũ." };
}
