// Túi hồi tân thủ (ms:5131 — server1 item/tanthudan.lua "Tân Thủ Đan", số hồi do chủ dự án chốt 17/11/2026):
// luôn bật khi nằm trong túi, chỉ khi cấp < capDuoi; hồi sinh lực + nội lực mỗi giây, KHÔNG tiêu hao.
// Client (World.tuiHoiBat) tự cộng hồi theo luat.tuiHoi; máy chủ (nhip.js) cho phép mức hồi này vượt trần hồi chung
// GH.hp.hoiToiDa để không bị coi là "hồi ảo" (hp-ao).
export const TUI_HOI = { khoa: 'ms:5131', capDuoi: 60, hoiSinhLuc: 30, hoiNoiLuc: 30 };
export const coTuiHoi = (hero) => (Number(hero && hero.lvl) || 1) < TUI_HOI.capDuoi && (Array.isArray(hero && hero.bag) ? hero.bag : []).some((b) => b && b.k === TUI_HOI.khoa && Number(b.n) > 0);
// sinh lực được phép hồi thêm mỗi giây (ngoài trần chung) — hiện chỉ Túi hồi
export const hoiThemMoiGiay = (hero) => (coTuiHoi(hero) ? TUI_HOI.hoiSinhLuc : 0);
