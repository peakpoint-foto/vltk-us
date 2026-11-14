# WIP — kiểm giao diện composite, chưa chạy

Trạng thái: **WIP / NOT GREEN / chưa có lần chạy browser cho thay đổi này**. Lưu để chốt đợt ngân sách đã được người dùng duyệt qua chat điều phối; không mở thêm việc và không đánh dấu toàn goal complete. Không deploy thêm. Các kết quả đã chốt ở commit882202c vẫn là bằng chứng của lần kiểm trước, không gán cho WIP.

## Bản lưu phục hồi riêng

- Nhánh riêng: `codex/wip-tk-composite-browser-20261114`.
- WIP commit: **`5c38a1973722ec28605a2091951990802156a2e2`**.
- Base: `882202c9a540d38d6169603439df1957b85682ca`.
- Commit này chỉ thêm thay đổi vào `backend/test/tk-pvp-browser.py`; không sửa mã sản phẩm, không phải một candidate deploy. Không nhập cả nhánh hoặc range chứa các commit luồng khác.
- SHA256 file WIP: `633615bc23de1aea9a8ed8d0be0085de446bea1849a806a6f5b279c135c184c7`.
- `snapshot.json` ghi tree/blob/base/ref. Bản file đầy đủ và patch Git được lưu cùng thư mục này. Nhánh/index làm việc hiện hữu không bị đổi khi tạo snapshot riêng.

File trong worktree WEB VERSION vẫn giữ WIP này, không reset hoặc hoàn tác. Nếu tiếp tục ngay trên worktree đó, kiểm hash trước và không áp patch lần hai. Nếu khôi phục từ bản sạch, nhận đúng commit WIP hoặc patch sau khi kiểm base/file. Giữ nguyên hunk Main và nội dung đang sửa của các luồng khác.

## Đã chuẩn bị gì

Driver thêm `--mobile` (Chromium emulation390×844/cảm ứng, không phải điện thoại thật), `--output`, `--expected-sources`; ghi viewport/layout và kiểm canvas có kích thước dương/nằm trong viewport. Luồng real WS normal/lethal/replay/lostACK/reload hiện hữu được giữ nguyên. Review Python đã phát hiện canvas0×0 có thể lọt kiểm bounds; đã thêm width/height>0 trong bản WIP cuối, **chưa chạy browser để kiểm thay đổi này**.

Đã lấy source hash từ đúng tree composite `d2f4c4069a975ddd8e9f791b0f4909a50fcb7f2b` (base final620eb97+9patch): Main `ba6635b966d4611e1a0061ddbb0e817b9b03ace05a7768907fabbfd6905a5d0d`. Bốn module còn lại và Main nằm trong `expected-sources.json`. Đã đối chiếu byte source export với tree bằng Git; chưa có kết quả UI của tree này.

## Assets bị dừng giữa chừng — không được dùng làm nghiệm thu

Đã bắt đầu chép **chỉ file assets còn thiếu**, giữ file đã có trong export bằng `/XC /XN /XO`. Nguồn là asset store local ngoài Git tại `E:/ALL JX/NEWEST/WEB VERSION/assets`; đích là `E:/ALL JX/NEWEST/.audit-release/tk-integration-620eb97-d2f4c406/assets`.

Khi nhận yêu cầu chốt/dừng, đã dừng đúng Robocopy PID28280, start14/11/2026 23:52:07, executable `C:/Windows/system32/Robocopy.exe`. Wrapper shell cũ chỉ kiểm exit>=8 nên sau cưỡng bức dừng có in dòng “Filled missing asset-store files”; **dòng đó không phải bằng chứng copy hoàn tất**. Không có tổng kết thành công, không xác minh checksum. Log đầu vào giữ tại `assets-copy-interrupted.log`.

Export có thể chứa file assets đang chép dở. Đã đặt `ASSET-FILL-INTERRUPTED.txt` trong root export. Không tiếp tục chế độ bỏ qua mọi file đã có rồi coi assets hợp lệ; có thể bỏ sót file dở. Không xóa hay ghi đè nguồn. Khi resume, dùng export mới từ tree đã ghim và bộ asset store được kiểm đủ, hoặc đối chiếu checksum đầy đủ trước tái sử dụng. Bằng chứng native trước đó không cần media và không bị thay đổi thành bằng chứng browser.

## Bước tiếp theo khi người dùng cho tiếp tục

1. Đọc hand-off tổng và trạng thái final mới nhất. Staging vẫn do final phụ trách. Không mặc định base620eb97 còn là candidate cuối.
2. Khôi phục driver WIP nếu cần, review delta canvas cuối. Tạo export sạch theo chuỗi explicit đã ghi trong KIEM-GHEP-GROUP2-TREN-FINAL-620EB97.md, chuẩn bị asset store đầy đủ có kiểm hash; không dùng export bị dừng ở trên để nhận GREEN.
3. Chạy fixture local `AUDIT_REVIVE_FIXTURE=tk-pvp`; kiểm Worker hash đúng candidate, chạy driver desktop với expected-sources và output riêng. Stop/dispose fixture rồi tạo fixture mới cho mobile emulation; không dùng lại trạng thái nhân vật đã bị đánh/hồi sinh của lượt trước.
4. Hai lượt phải kiểm source hash, HP/death/score/cursor, replay, lostACK/reload và layout; chụp ảnh game thật cùng build. Nếu lỗi, giữ WIP/RED và xử lý nguyên nhân; chưa có ảnh mới trong lần dừng này.
5. Sau khi có đủ bằng chứng mới, commit checkpoint riêng và bổ sung hand-off. Không suy từ UI thành fullcombat/edge/tải100 hoặc đủ phát hành.

Lần dừng này chưa khởi động fixture/browser mới. Robocopy đã được dừng; không để test mới chạy nền. Không chạy lại suite đã đạt để kết luận WIP đạt. Goal tổng chưa hoàn tất và được tạm dừng theo phương án bàn giao để tiếp tục sau đã duyệt.
