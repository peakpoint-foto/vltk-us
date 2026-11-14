# F22 — bỏ lượt đọc Phong Hỏa ở phòng thường

Ngày 14/11/2026, nhánh `audit/sn-mcv-combat-budget`, tiếp nối F21 `4e78759`. RED `c590b9b`. Không deploy remote; staging thuộc luồng kia theo quyết định của người dùng. Goal tổng vẫn active.

## Lỗi và thay đổi

`Phong.fetch` từng gọi `PHONG_HOA.nap` trước mọi route ngoài projection hiện diện. `nap` chỉ bỏ qua khi đã có trận trong bộ nhớ; không có dòng `phong_tt` thì mỗi nhịp/chat/online lại SELECT. Strict test tái hiện sáu request phòng thường gây sáu SELECT thay vì không có.

Bỏ lời gọi chung. Nhịp HTTP chỉ nạp khi body.zone là bãi trong dữ liệu server `phong-hoa.json` (580), trước khi xử lý sát thương dự phòng. WS chỉ nạp khi roomZone đúng bãi này, sau xác thực phiên/lease và trước chấp nhận socket. Dùng lại roomZone khi tạo sock. Các message PH vốn có kiểm bãi giữ nguyên.

Không cache kết quả rỗng: một nhịp PH chưa thấy dòng vẫn được đọc lại ở nhịp sau. Trận đã có trong bộ nhớ vẫn không bị snapshot D1 cũ đè. Không sửa serializer, SQL lưu trận, combat, thưởng, actor fence hoặc migration.

## Bằng chứng

| Kiểm tra | Kết quả |
| --- | --- |
| Strict schema `phonghoa-load.mjs` | Phòng319/chat/online/roi không đọc PH kể cả đã có snapshot; HTTP580 khôi phục Map quân/người; giữ HP đang chạy; retry sau dòng vắng; handshake bị từ chối không đọc |
| Native `phonghoa-load-runtime.mjs` | HTTP580 và WS580 xác thực khôi phục Map; HTTP tiếp không đè trận; object mới đọc bản D1 mới; WS319 và WS580 bị từ chối không đọc PH |
| PH engine cũ `phonghoa.mjs` | 10 nhóm đạt; dùng d1shim tự bù schema nên chỉ là hồi quy logic, không thay bằng chứng strict/native |
| Native `presence-commit-runtime.mjs` | 3 nhóm đạt: projection canonical sau commit, lỗi D1 không đổi vị trí/claim, retry nhận EXP một lần |
| Review code/JS | Không còn phát hiện cần sửa; cả hai reviewer tự chạy strict test, native fixture được họ đọc tĩnh |

Native component SHA256 `cd87d7ffbe93a928909e25eb0885324b2ca15c52a2104c5dc38d2fed2cd9bb70`. Native presence production bundle SHA256 `15d918eb85e292b3fe5372847fdba0b3f41209e4fc5f229518354d069b72adfb`. Các bài native cuối chạy từ checkout-index của index Git, không chứa chỉnh sửa đang làm của luồng khác trong nhip/npc-luck/main. Component cũng chạy trực tiếp workspace trước đó và đạt cùng hash.

Native cold restore ở đây dùng object mới, không phải thử diệt process rồi khôi phục cùng object ID. WS kiểm đường handshake và trạng thái đã nạp, không khẳng định toàn bộ PH combat an toàn. Fixture `/__cookie`, `/__state` và direct routing chỉ có trong entry test, không nằm entry sản phẩm.

## Profile100 vẫn FAILED

Raw report: `presence-load-40a2418a-c75d-404c-8bbe-f2d1e0e6d71f.json`, instrumentation bundle SHA256 `3ea25399ec6b1f012bd947b795935bfbf7ef1f50c7c30d595a6bc138f15ce2df`.

100 người, 10 vòng trong 67.018,09 ms; 1.000 pulse và 1.000 WS state; pulse p95 5.587,77 ms, WS p95 2.862,24 ms. Đủ100 row online sau vòng đầu. Room SQL không còn query chứa phong_tt. Truy vấn ground_items1000lần có tổng thời gian đo142.908ms (cộng các tác vụ chồng nhau, không phải elapsed), cao nhất trong nhóm room SQL.

Harness vẫn yêu cầu60vòng/1Hz và kết thúc exit1 sau dispose. Không coi bỏ SELECT là đạt tải hoặc cải thiện throughput so F21; máy cục bộ có các bài native khác chạy trong cùng đợt, số đo giữa phase không phải benchmark cô lập. Đây chứng minh truy vấn PH đã biến mất và gate vẫn chưa đạt. Final lease cleanup riêng chưa được kiểm bởi nhánh thành công của harness vì assert cadence đã thất bại; không gán finalLeaseCount0 cho report này.

## Chạy lại và bàn giao triển khai

Tại root WEB VERSION hoặc bản export index:

```powershell
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:TEMP='E:/ALL JX/NEWEST/.audit-release/tmp'
$env:TMP=$env:TEMP
node --import ./backend/test/register.mjs backend/test/phonghoa-load.mjs
node backend/test/phonghoa-load-runtime.mjs
node --import ./backend/test/register.mjs backend/test/phonghoa.mjs
node backend/test/presence-commit-runtime.mjs
$env:PROFILE_LOAD='100'
node --import ./backend/test/register.mjs backend/test/presence-load-runtime.mjs
Remove-Item Env:PROFILE_LOAD
```

`phonghoa.mjs` và d1shim là fixture cũ bị ignore, đã được copy riêng sang export để chạy hồi quy; component/strict/native test mới đều theo Git. Không thêm fixture cũ vào gói sản phẩm. Không chạy đồng thời các bài native nếu cần so throughput.

Luồng staging nhận commit F22 cùng các điều kiện cutover của F15–F21. Chỉ deploy entry sản phẩm, không fixture/profile entry. Phase này không cần migration/secret/format mới. Kiểm staging: phòng319 không đọc phong_tt; PH580 lạnh khôi phục quân/người trước message; PH sống không reset bởi pulse; lỗi phiên bị từ chối; kiểm lại pulse/thưởng và tải trên đúng artifact cuối. F22 local không thay edge verification.

Rollback riêng F22: khôi phục lời gọi nap chung và bỏ hai lời gọi có điều kiện/import mới; trạng thái D1 không đổi, chi phí đọc thừa quay lại. Rollback toàn release vẫn phải tuân reader/writer actorView/receipt đã bàn giao, không xóa fence/receipt hoặc lùi reader không tương thích.

## Tiếp nối goal

Đo đường đọc ground_items và hàng đợi trước khi chọn cache/coalescing; cần giữ độ tươi snapshot, hạn dùng, quyền nhặt và transaction nhân vật/vật phẩm. Không giảm actor fence hay bỏ ACK để chạy nhanh. Chuyển bãi công khai/bootstrap/legacy/cổng, AI server, dự đoán rồi reconcile, tầm đánh/kỹ năng/alive, PH/VD/TK và các gate tải/edge còn mở như tài liệu tổng.
