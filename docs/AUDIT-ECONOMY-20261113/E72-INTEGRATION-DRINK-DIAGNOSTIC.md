# Chẩn đoán ca thuốc đầy máu trong hồi quy của bản tích hợp

14/11/2026. Đây là **phân tích kiểm thử cục bộ**, không phải phase sửa game mới, không sửa source ứng viên và không chứng nhận candidate GREEN. Giữ checkpoint code game economy `fc7d92dcc0a8df0201855737e745f831da343293`.

## Vấn đề được phân loại

Đợt hồi quy của coordinator có lỗi trong `chuanhoa.mjs`: “uống thuốc khi máu đầy: không vượt máu tối đa, vẫn trừ chai”, nhận count0 thay vì1. Ca trước đó thử hồi sinh theo cách legacy báo HP/về thành đã thất bại và giữ nhân vật chết. Ca thuốc tiếp tục dùng cùng nhân vật/database, chỉ thêm chai vào túi, rồi báo HP100 bằng packet client. Packet đó không chứng minh máy chủ đã hồi sinh nhân vật.

Đã chạy hai bản sao có chèn quan sát, giữ nguyên mọi assertion của ca thuốc. Mỗi subprocess dùng database in-memory riêng từ chính fixture gốc. Chỉ bản đối chứng thứ hai khởi tạo dữ liệu chuẩn phía fixture thành sống/đầy HP tính bởi `tinhChiso` trước khi chạy ca thuốc; không đổi quy tắc API hay source runtime.

| Quan sát | Bản sao gốc | Đối chứng khởi tạo riêng |
|---|---|---|
| Trước khởi tạo riêng | dead=true, HP0, MP11 | dead=true, HP0, MP11 |
| Tiền điều kiện được sửa trong fixture | Không | Sống/đầy HP chuẩn |
| Assertion ca thuốc, giữ nguyên | FAIL | PASS |
| Sau ca thuốc | dead=true, HP0 | dead=false, HP284 |
| Số chai UID5555 còn lại | 1 | 0 |
| Exit của toàn bộ chuanhoa | **1** | **1** |

Kết luận có bằng chứng: failure của riêng ca thuốc này bị nhiễm trạng thái chết từ ca hồi sinh trước. Guard không tiêu thuốc cho người đã chết giữ nguyên chai. Khi đáp ứng tiền điều kiện “đang sống, đầy máu” của chính ca kiểm tra, đường uống thuốc hiện tại vẫn trừ một chai và giữ HP tối đa theo những assertion cũ.

**Không kết luận toàn bộ chuanhoa đã đạt, hồi sinh đã được xác minh bởi thí nghiệm này, hoặc mọi lỗi khác đều là fixture.** Không xác nhận cơ chế thuốc/timed effect đã cân bằng hoàn toàn như native. E09 vẫn OPEN; không deploy.

## Source và môi trường được quan sát

Candidate được đọc: `C:\Users\Admin\.codex\worktrees\jx1-final-integration\WEB VERSION`, Git HEAD **620eb97a4b53c7d531db9f73e5ea92085bb3a0f5**, kèm trạng thái WIP đang tồn tại. HEAD không thay thế định danh nội dung WIP.

Đọc/hashing256 file `.js`/`.json` trong backend và fixture trước/sau thí nghiệm cho kết quả giống nhau. Digest backend:

`d7b9fd6215a5d084eaf94607d982abb2738ef47fe52f849f9b86aa82fa4aa3d1`.

| File | SHA256 lúc kiểm |
|---|---|
| backend/src/drink.js | 8061f6054a6fa29d48c2f251c7dd95351821f4d6c08cfa8e65ab79b2eb90f2ad |
| backend/src/api/nhip.js | 7310b5038ab683e93348e9033e102b57ea7ab6d4c8854e22cf7951b05218a7b5 |
| backend/src/chiso.js | d04ca959425d4a20bfd4277da39988e6fce50620262aa74063fb6e48cf19fa64 |
| backend/test/chuanhoa.mjs | 87dccb8d2d48c4f0aae3816b2c2eaa554296d260d7643190744c8dc5be2b8f3c |

Hash trước/sau là kiểm tra biến động trong khoảng thí nghiệm, không phải khóa source của session final. Kết quả thuộc nội dung được ghim ở trên; nếu final thay source phải kiểm lại phần liên quan.

Lệnh chạy từ worktree economy:

```powershell
node tools/audit/diagnose-chuanhoa-drink.mjs 'C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION'
```

Tool ghi JSON kết quả vào `E72-CHUANHOA-DIAGNOSTIC.json`. Exit0 của tool nghĩa là đã quan sát được mẫu chẩn đoán dự kiến; trường `fullSuiteExit:1` cho cả hai subprocess vẫn được giữ. Runtime thiếu/fixture đổi/candidate đổi hash hoặc không thấy đầy đủ quan sát phải fail, không thành skip PASS.

Tool chỉ đọc candidate, tạo bản sao tạm độc quyền `wx` trong backend/test của worktree economy, rồi xóa đúng file đã tạo. Không tạo/sửa file ở worktree của coordinator. Lần chuẩn hóa tool đầu tiên gặp lỗi định dạng đường dẫn Windows cho `--import`; đã sửa sang file URL rồi chạy lại thành công. Không dùng lỗi khởi chạy đó làm bằng chứng về game.

Review JS/fixture độc lập: không có finding cần sửa; review xác nhận phạm vi suy luận và cách giữ exit1 của bộ đầy đủ. Syntax/whitespace check PASS. Không cộng hai thí nghiệm này vào tổng suite GREEN của E72 hoặc candidate.

## Hướng xử lý cho sole owner bản tích hợp

1. Tách trạng thái/database hoặc seed rõ tiền điều kiện của từng ca trong `chuanhoa`; ca tên “đầy máu” phải thật sự là nhân vật sống/đầy HP phía máy chủ. Giữ assertion HP không vượt trần và chai được trừ đúng1.
2. Audit lại ca hồi sinh legacy theo hợp đồng revive ký hiện hành. Tách negative case “packet HP/về thành không tự hồi sinh” và positive case qua endpoint hợp lệ; không dựa vào ca sau để ngầm xóa chết.
3. Chạy lại các ca thuốc/hồi sinh và các failure còn lại trên chính candidate sau thay đổi. Không đổi source để cho nhân vật chết uống thuốc chỉ nhằm làm regression xanh.
4. Những failure về khởi tạo HP/vị trí, bãi0, source spawn và gate map319 chưa được phân loại bằng thí nghiệm này. Giữ riêng với E09 và kết quả127/136 mà coordinator đã báo.

![Bảng phân tích từ dữ liệu thí nghiệm thật, không phải gameplay hoặc staging](E72-CHUANHOA-DIAGNOSTIC.png)

JSON gốc: [E72-CHUANHOA-DIAGNOSTIC.json](E72-CHUANHOA-DIAGNOSTIC.json). Không có thay đổi code game đi kèm kết luận này.
