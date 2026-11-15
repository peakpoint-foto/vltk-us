# Chi tiết mảng 8–11 — Nhiệm vụ, hoạt động, bản đồ, kinh tế

Sinh bởi `tools/chuan-hoa/tinh-nang.mjs` ngày 2026-11-11.

## 1. Điểm hồi sinh (mảng 10 — so 100% `revivepos.ini` ↔ `revive.json`)

Khớp **239/239 (100.0%)**; web có điểm PC không có: 3.



## 2. Tồn kho tính năng (độ phủ: có = 1, một phần = 0,5)

- Mảng 8: 2/8 = **25.0%**
- Mảng 9: 9/14 = **64.3%**
- Mảng 10: 2/3 = **66.7%**
- Mảng 11: 2.5/7 = **35.7%**
- `timertask.txt` của PC có 114 bộ hẹn giờ (hoạt động theo giờ); web dùng bảng `lich_hd` do quản trị sửa.

| Mảng | Hệ thống PC | Nguồn PC | Web | Trạng thái | Mức với mục tiêu cấp 90 | Ghi chú |
|---|---|---|---|---|---|---|
| 8 | Nhiệm vụ Dã Tẩu (tasklink) | settings\task\tasklink_*.txt | api/da-tau + da-tau.json | có | cao | phần thưởng EXP/đồ đã có; chuỗi việc rút gọn |
| 8 | Nhiệm vụ tân thủ (newbie/Sơ nhập) | script\task\newbie | — | chưa | trung bình | thoại Sơ nhập có trong npcdialog nhưng không có tiến trình nhiệm vụ |
| 8 | Nhiệm vụ chính tuyến (newtask) | settings\task\newtask, script\task\newtask | — | chưa | trung bình |  |
| 8 | Nhiệm vụ hằng ngày (dailytask) | settings\task\dailytask | lich-hd (lịch) | một phần | trung bình | chỉ có bảng lịch |
| 8 | Nhiệm vụ kỹ năng 90/120/150 | script\task\lv120skill, 150skilltask | Tự luyện / sách (tu-lam, skills books) | một phần | thấp (sau 90) | web mở chiêu theo mốc cấp, không có chuỗi nhiệm vụ |
| 8 | Trùng sinh (metempsychosis) | script\task\metempsychosis | — | chưa | thấp |  |
| 8 | Nhiệm vụ Sát thủ (killer) | settings\killer.ini, script\task\killmonster | sat-thu.json (client) — api/sat-thu 501 | chưa (501) | trung bình | HANDOFF §11.3 |
| 8 | Đồng hành (partner) | settings\task\partner, settings\partner | — | chưa | thấp |  |
| 9 | Tống Kim (battles) | script\battles\*, settings\battles | api/tong-kim + phong/tongkim.js | có (bản web) | cao | lệch có chủ đích: bot máy chủ, điểm theo thời gian; điểm PC POINT_TK=200/lần hạ, 6 bậc quân hàm (battlehead.lua) — chưa so từng hằng số |
| 9 | Viêm Đế/Bảo tàng (yandibaozang) | script\missions\yandibaozang | api/viem-de + phong/viemde.js | có (bản web) | trung bình | lệch có chủ đích: phòng tổ đội; yêu cầu cấp 95 > mốc 90 |
| 9 | Vượt ải (challengeoftime) | script\missions\challengeoftime | api/vuot-ai | có | cao | máu trùm Vượt ải đã sinh lại theo PC (mảng 4, B16 11/11/2026) |
| 9 | Phong Hỏa Liên Thành (sevencity) | script\missions\sevencity | api/phong-hoa | có | trung bình |  |
| 9 | Võ Lâm Minh Chủ (leaguematch/bonusvlmc) | script\missions\leaguematch | api/minh-chu | có | thấp |  |
| 9 | Phú quý / Thần tài (lottery) | script\missions\lottery | api/phu-quy | có | thấp |  |
| 9 | Rương Thần Bí (baoruongthanbi) | script\baoruongthanbi | api/ruong-tb | có | trung bình | thưởng EXP 1%/rương + 5–15k vàng (web tự đặt) |
| 9 | Tẩy tủy (clearskill) | script\missions\clearskill | api/tay-tuy | có | thấp |  |
| 9 | Luyện kỹ năng (exptree) | script\missions\exptree | luyen-ky-nang.json + do.js | có | trung bình |  |
| 9 | Phong Lăng Độ (fengling_ferry) | script\missions\fengling_ferry | phong-lang-do.json — api/pld 501 | chưa (501) | thấp |  |
| 9 | Công thành / Bang chiến (citywar, tongwar) | script\missions\citywar_*, tongwar | — | chưa | thấp | cần bang hội |
| 9 | Thiên Trì mật cảnh, Thuyền rồng, Đại đồ sát… | script\missions\tianchimijing, dragonboat, datusha… | — | chưa | thấp | sự kiện |
| 9 | Hoạt động độ (huoyuedu) | script\huoyuedu | — | chưa | thấp |  |
| 9 | Thưởng online (bonus_onlinetime) | script\bonus_onlinetime | api/thuong-online 501 | chưa (501) | trung bình | PC: CFG_OnlineNhanThuong |
| 10 | Xa phu / trạm xe (station, stationprice) | settings\station*.txt | main.js xaPhuFn | có (miễn phí, mọi thành) | cao | PC script PrePay tắt → miễn phí như PC |
| 10 | Bến thuyền (wharf) | settings\wharf*.txt | bãi thuyền 337–339 | một phần | thấp |  |
| 10 | Lưới vật cản bản đồ | maps.pak (*.jmo) | assets/web/map | một phần | trung bình | HANDOFF §11.4: 10 bản đồ dựng nguyên tử thiếu lưới |
| 11 | Thuế sạp (taxrates.ini) | CommonRate=10%, cấp tối thiểu 10 | api/cho.js | chưa | trung bình | web bày sạp không thu thuế; ngữ nghĩa CommonRate (ai chịu, tính lúc nào) nằm trong engine — chưa làm, chờ chủ dự án quyết |
| 11 | Bán đồ cho NPC | giá theo settings\item\*.txt | api/do.js giaBan = giá PC × GH.ban.heSo | một phần | trung bình | giá gốc theo PC; tỉ lệ bán lại của engine PC nằm trong jx_linux_y nên GH.ban.heSo là web chọn — không kiểm được |
| 11 | Tiền rơi từ quái | droprate MoneyRate/MoneyScale | api/nhip.js GH.roi (4%/lượt × cấp × 50) | một phần | trung bình | có; hệ số chia lượt tiền/đồ là web chọn (engine không có trong script) — không kiểm được |
| 11 | Giao dịch, chợ trời, tổ đội, chat | engine | api/giao-dich, cho, doi, chat | có | trung bình |  |
| 11 | Bang hội (tong) | settings\tong, script\missions\tong | — | chưa | thấp |  |
| 11 | Danh hiệu (playertitle.txt — 394 dòng) | settings\playertitle.txt, ranksetting.txt | — | chưa | thấp |  |
| 11 | Sửa đồ / độ bền | engine + itemvaluescript | client (doBen) — máy chủ web không trừ độ bền | một phần | thấp |  |
