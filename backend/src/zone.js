// Bãi/phòng hợp lệ cho /api/ws — sinh từ assets/data/maplist.json + phòng ải/đấu trường + Phong Lăng Độ + 0.
// Sinh lại: node tools/sinh-zone-hop-le.mjs (khi thêm bản đồ mới).
import Z from "./zone-hop-le.json";
import VD from "./viem-de.json";
import TK from "./tong-kim.json";
import PH from "./phong-hoa.json";

export const ZONE_RIENG = new Set([VD.bai, TK.bai, PH.bai].map(Number));
export const zoneNhanVat = h => Number(h?.viTri?.z ?? h?.srv?.vt?.z ?? 0);

const CO = new Set((Z.zone || []).map(Number));
export const hopLeZone = (z) => CO.has(Number(z) | 0);
export const SO_ZONE = CO.size;
