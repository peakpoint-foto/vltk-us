// Túi hồi tân thủ (ms:5131 — server1 item/tanthudan.lua "Tân Thủ Đan", số hồi do chủ dự án chốt 17/11/2026):
// luôn bật khi nằm trong túi, chỉ khi cấp < capDuoi; hồi sinh lực + nội lực mỗi giây, KHÔNG tiêu hao.
// Client (World.tuiHoiBat) tự cộng hồi theo luat.tuiHoi; máy chủ (nhip.js) cho phép mức hồi này vượt trần hồi chung
// GH.hp.hoiToiDa để không bị coi là "hồi ảo" (hp-ao).
import { TAN_THU, vongTanThuBat } from './tan-thu-vong.js';
export const TUI_HOI = { khoa: 'ms:5131', capDuoi: 60, hoiSinhLuc: 30, hoiNoiLuc: 30 };
export const coTuiHoi = (hero) => (Number(hero && hero.lvl) || 1) < TUI_HOI.capDuoi && (Array.isArray(hero && hero.bag) ? hero.bag : []).some((b) => b && b.k === TUI_HOI.khoa && Number(b.n) > 0);
// sinh lực được phép hồi thêm mỗi giây (ngoài trần chung): Túi hồi + vòng sáng tân thủ (ctx.zone: nơi đang đứng, trừ PK / chiến trường)
// + tăng ích tổ đội (ctx.tangIchHoi: n × 2, chỉ bản quái chung — tang-ich-doi.js)
export const hoiThemMoiGiay = (hero, ctx = {}) => (coTuiHoi(hero) ? TUI_HOI.hoiSinhLuc : 0) + (vongTanThuBat(hero, ctx.zone) ? TAN_THU.hoiSinhLuc : 0) + Math.max(0, Number(ctx.tangIchHoi) || 0);
