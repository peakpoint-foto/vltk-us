// R2 — loại quái (0 thường, 1 boss, 2 tinh anh, 3 sát thủ) do máy chủ quyết định.
// Client chỉ được khai loại đặc biệt khi máy chủ có nguồn sinh quái tương ứng:
//   - bản quái riêng (private farm legacy, encounter.kind do máy chủ ghi),
//   - boss nhiệm vụ Sát thủ (stBoss),
//   - bãi thuyền Phong Lăng Độ (pld),
//   - bản quái chung do máy chủ bật (srv.vt.c === 1 + zone trong danh sách bật).
// Ngoài các nguồn đó, bãi công khai ép kind = 0: không hệ số boss/tinh anh, không bảng rơi tinh anh.
export const LOAI_QUAI = Object.freeze({ THUONG: 0, BOSS: 1, TINH_ANH: 2, SAT_THU: 3 });

export function loaiQuaiMayChu(kindKhai, nguon = {}) {
  const k = Number(kindKhai) | 0;
  if (k === LOAI_QUAI.THUONG || k < 0 || k > LOAI_QUAI.SAT_THU) return LOAI_QUAI.THUONG;
  if (nguon.privateEncounter) return k;                      // encounter.kind đã do máy chủ ghi đè
  if (nguon.satThu) return k === LOAI_QUAI.SAT_THU || k === LOAI_QUAI.BOSS ? k : LOAI_QUAI.THUONG;
  if (nguon.thuyen) return k === LOAI_QUAI.BOSS || k === LOAI_QUAI.TINH_ANH ? k : LOAI_QUAI.THUONG;
  if (nguon.quaiChung) return k === LOAI_QUAI.BOSS || k === LOAI_QUAI.TINH_ANH ? k : LOAI_QUAI.THUONG;
  return LOAI_QUAI.THUONG;
}
