// B2(a) — công tắc từ xa tắt UI V5 bằng cấu hình máy chủ (bảng cau_hinh, khoá `ui_v5`).
// Không cần deploy: client đọc `sv.uiV5` từ /api/toi. Thiếu khoá/lỗi đọc = BẬT (mặc định đã phát hành).
import { docCauHinh, datCauHinh } from "./cauhinh.js";
export const UI_V5_KHOA = "ui_v5";
export async function uiV5Bat(env) {
  try {
    const v = await docCauHinh(env, UI_V5_KHOA);
    return !(v === false || v === 0 || v === "0");
  } catch { return true; }
}
export async function tatUiV5(env) {
  await datCauHinh(env, UI_V5_KHOA, false);
}
export async function batUiV5(env) {
  await datCauHinh(env, UI_V5_KHOA, true);
}
