# Nhóm A — vòng sáng tân thủ + tăng ích tổ đội (17/11/2026)

## Vòng sáng tân thủ (tin 44; Q&A 17/11)
- Dưới **cấp 100**: hồi **50 sinh lực + 50 nội lực/giây**, tốc chạy **+30 %** (luat.tanThu — client `World.tanThuCong`).
- **Mọi nơi trừ PK / chiến trường**: `luat.tanThu.khongO` = mọi bản đồ loại `Battlefield` của `maplist.json` (gồm Tống Kim 380, bãi ghi danh 325) + Phong Hỏa 580. Client còn bỏ vòng khi đang trong trận Tống Kim (`world.tk`). 38 bãi luyện công, thành, thôn đều có vòng.
- Máy chủ: `nhip.js` cộng 50 vào mức hồi cho phép (cùng Túi hồi 30) để không báo "hồi ảo". Tốc chạy +30 % nằm trong dung sai di chuyển `GH.diChuyen` (600 px/s × 2) nên không đổi.
- Nội lực hồi do client/`private-mana` — Worker chưa kẹp hồi nội lực nên không cần nới.

## Tăng ích tổ đội (tin 58–59, 85; Q&A 17/11)
- **Chỉ ở bản quái chung của bãi luyện công** (nhịp `s.c = 1`, bãi chính/phụ). Từ 2 người cùng đội đang online cùng bãi: mỗi người **+5 % tốc chạy và tốc đánh** (tối đa 8 người = +40 %), **+2 sinh lực/nội lực mỗi giây mỗi người**, **kinh nghiệm +5 % mỗi mốc 2/4/6/8 người**.
- Máy chủ (`tang-ich-doi.js`, `nhip.js`): đếm thành viên cùng đội có dòng `online` trong 3 phút ở cùng bãi (đệm 20 s); nhân EXP; nới trần hồi (n × 2); **trần sát thương theo tốc đánh** = `1 + (chiso.atkSpd + tăng ích tốc)/100` (trần +100 %) nhân vào `donMoiGiay` của ngân sách và sổ đòn; loại mẫu đo của ủy thác khi có tăng ích.
- Giới hạn: máy chủ chưa kiểm hai người cùng ở **một phòng** quái chung (chỉ cùng bãi + cùng đội + bản chung của chính mình). Ủy thác không tính tăng ích.
- `noiCong`, `thieuCap`: giữ tắt (chưa có số gốc).

Test: `backend/test/nhom-a.mjs` (7).
