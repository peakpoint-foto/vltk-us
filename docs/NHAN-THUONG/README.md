# Số đỏ Nhận thưởng (`ntc`) + báo mốc giờ online (`onlBao`) — 17/11/2026

Hai trường nhịp client đã đọc (`main.js capNhatThuong`, `applyServer`) mà Worker trước đó không gửi.

- `ntc`: mỗi nhịp `/api/nhip` trả danh sách mã phần thưởng **đang chờ nhận** (đếm từ trạng thái máy chủ giữ, không đổi luật nhận):
  `dn` đăng nhập 42 ngày (bảng `thuong_dn`, hôm nay chưa nhận, chưa đủ 42 ngày) · `cap` có mốc thăng cấp đã đủ cấp mà chưa nhận (`srv.tc`) · `onl` online nhận thưởng (cấp ≥ 150, < 6 lần/ngày, tích luỹ ≥ 1 giờ) · `pd` phúc duyên (≥ 2 giờ hợp lệ). Công tắc tính năng tắt (`thuong-dn`, `thuong-cap`, `thuong-online`, `phuc-duyen`) thì phần đó không đếm.
- `onlBao`: một dòng tin khi tích luỹ online trong ngày **bước qua mốc 1 giờ** ở nhịp này (đủ cấp, còn lượt); không lặp ở nhịp sau.
- Code: `backend/src/thuong-cho.js`, móc ở `api/nhip.js`. Test: `backend/test/ntc-onl.mjs` (7).
- Ghi chú: `dn` dùng ngày UTC như `api/thuongdn.js` (các luật khác dùng ngày VN) — giữ nguyên để khớp route nhận.
