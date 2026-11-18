// R2 — loại quái (0 thường, 1 boss, 2 tinh anh, 3 sát thủ, 4 võ công/Vượt Ải) do MÁY CHỦ quyết định.
// Chỉ nhận loại đặc biệt khi máy chủ có nguồn sinh quái tương ứng:
//   - bản quái riêng (private farm legacy, encounter.kind do máy chủ ghi),
//   - boss nhiệm vụ Sát thủ ĐÚNG bãi + chưa hoàn thành (stBoss),
//   - ải Vượt Ải (kind 4) khi đang ở bãi của ải.
// Các nguồn còn lại (bãi công khai, bãi thuyền, bản quái chung) ép kind 0: máy chủ không có
// bản ghi sinh quái cho từng con nên không thể xác thực nhãn client khai.
export const LOAI_QUAI = Object.freeze({ THUONG: 0, BOSS: 1, TINH_ANH: 2, SAT_THU: 3, VO_CONG: 4 });

const hopLe = (k) => Number.isInteger(k) && k >= 0 && k <= LOAI_QUAI.VO_CONG;

export function loaiQuaiMayChu(kindKhai, nguon = {}) {
  const k = Number(kindKhai);
  if (!hopLe(k) || k === LOAI_QUAI.THUONG) return LOAI_QUAI.THUONG;
  if (nguon.privateEncounter) return k;
  if (nguon.vuotAi && k === LOAI_QUAI.VO_CONG) return LOAI_QUAI.VO_CONG;
  if (nguon.satThu) return LOAI_QUAI.SAT_THU;   // boss nhiệm vụ luôn là sát thủ, không tin nhãn khác
  return LOAI_QUAI.THUONG;
}
