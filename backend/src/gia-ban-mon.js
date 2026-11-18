// Giá bán một món cho NPC — một nguồn duy nhất cho api/do.js (act "ban") và ủy thác (uy-thac.js: túi đầy thì bán).
// Giá bán native đã đối chiếu dùng giá riêng; món còn lại giữ cấu hình hiện có.
import { GIA_BAN_NGUON } from "./gia-ban-nguon.js";
import GIA from "./gia-mon.json";
import { GH } from "./gioihan.js";
export const giaBanMon = (k) => {
  if (Object.hasOwn(GIA_BAN_NGUON, k)) return GIA_BAN_NGUON[k];
  const pc = Number((GIA.gia || {})[String(k)]) || 0;
  return pc > 0 ? Math.max(1, Math.round(pc * GH.ban.heSo)) : GH.ban.macDinh;
};
