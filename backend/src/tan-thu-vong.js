// VÒNG SÁNG TÂN THỦ (tin 44, 02/11; quyết định 17/11/2026): dưới cấp 100 — hồi 50 sinh lực + 50 nội lực mỗi giây, tốc chạy +30 %.
// Có tác dụng MỌI NƠI trừ nơi PK / chiến trường: bản đồ loại "Battlefield" của maplist (Tống Kim 380, bãi ghi danh 325, các chiến trường khác)
// và Phong Hỏa. Client (World.tanThuCong) đọc luat.tanThu và bỏ qua các bản đồ trong `khongO`; máy chủ (nhip.js) cho phép mức hồi này
// vượt trần hồi chung GH.hp.hoiToiDa để không bị coi là hồi ảo. Tốc chạy +30 % nằm trong dung sai di chuyển GH.diChuyen (600 px/s × 2).
export const TAN_THU = { capDuoi: 100, hoiSinhLuc: 50, hoiNoiLuc: 50, tocChay: 30,
  khongO: [44, 323, 324, 325, 326, 327, 328, 329, 330, 331, 344, 345, 346, 347, 348, 349, 350, 351, 352, 353, 354, 355, 357, 358, 359, 360, 361, 362, 363, 364, 365, 366, 367, 368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386, 580, 605, 606, 607, 863, 868, 869, 870, 876, 877, 878, 879, 880, 881, 883, 884, 885, 898, 899, 900, 902, 903, 904] };
export const vongTanThuBat = (hero, zone) => Number.isInteger(Number(zone)) && Number(zone) > 0 && (Number(hero && hero.lvl) || 1) < TAN_THU.capDuoi && !TAN_THU.khongO.includes(Number(zone));
