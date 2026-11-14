# Bàn giao JX1 web — chốt staging QA ngày14/11/2026

**Đã deploy và kiểm chứng hotfix QA. Chưa hoàn tất bản tích hợp cả5nguồn hoặc nghiệm thu phát hành công khai.** Bộ tài liệu này chốt mốc thực tế theo ngân sách còn lại; lưu cả việc chưa xong để tiếp tục local/cloud mà không phân tích lại từ đầu.

Game đang chạy: [JX1 staging QA](https://vltk-web-staging.khoa-vnd92.workers.dev/play/). Tài khoản ngoài danh sách QA vẫn bị chặn ở gameplay. Không có production deploy trong đợt này.

## Đọc theo thứ tự

1. [Báo cáo tổng hợp sau deploy](01-BAO-CAO-DEPLOY.md): nguồn/version/deployment, tính năng đã lên, bằng chứng, schema/media, cách quay lui, bản ghép WIP và bàn giao5nguồn.
2. [Các bước tiếp theo](02-CAC-BUOC-TIEP-THEO.md): ưu tiên E09/combat/resource, tích hợp, A/B/C, hai realm, gameplay thật rồi tải/soak/phục hồi; điều kiện nghiệm thu mỗi phần.
3. [Hướng dẫn chi tiết code trên cloud](03-HUONG-DAN-CODE-CLOUD.md): private remote, media, nguồn phụ thuộc, tạo môi trường, công cụ/test, lệnh mẫu để bắt đầu, hàng đợi deploy và chuyển WIP hiện tại.
4. [Manifest release thực tế](RELEASE-MANIFEST.json) và [manifest5session](04-SESSION-MANIFEST.json): fullSHA, đường dẫn, Worker version, các pin code/docs. SHA được ghi để đối chiếu; file này không chứa toàn bộ code của các SHA đó.
5. `source-handoffs/`: bản sao tài liệu chốt của từng nguồn. Đọc dependency cụ thể trước khi nhập.
6. `evidence/`: snapshot/log kiểm chứng đã chọn, gồm probe E09 trên currentWIP và đối chiếu A/C. `images/`: ảnh game nguyên bản và hình phân tích kiểm kê.

## Ba trạng thái phải phân biệt

| Mục | Trạng thái đã xác minh |
|---|---|
| Staging đang chạy | Source80d4680d9a5bfe63304f9c5ff77a35d4fc527763; Worker bac65ffc-7bed-42ab-a611-218db147a7b0; deploy16:19:59UTC ngày14/11 |
| Main tích hợp | HEAD620eb97; merge aa240 còn WIP; hồi quy rộng127/136đạt,9lỗi,3tên test chưa có; chưa deploy |
| Các checkpoint mới của5nguồn | Đã có code/docs commit riêng theo manifest; các pin mới đó chưa được đưa toàn bộ lên staging |

E09 trên đường legacy vẫn tái hiện: khôngactor/hit mà nhận195EXP+118ngân lượng. Bản staging chưa đủ phát hành công khai. Các giới hạn khác gồm HUD420/430 của source mới, tích hợp resource/cast, hai realm, A/B/C đầy đủ, tải100–200 và soak. Không đổi định nghĩa “hoàn tất” để chốt ngân sách.

## Ảnh kiểm kê và game thật

Hình dưới là phân tích từ manifest/log; không phải ảnh gameplay:

![Kiểm kê bàn giao](images/kiem-ke-ban-giao-20261114.png)

Game thật trên hotfix QA80d4680: banner6/6, timer và hômnay0/3 ở desktop. Mobile hiện đúng6/6 nhưng phần cuối banner còn bị cắt:

![Staging desktop](images/phase-1-80d4680-staging-sn-desktop.png)
![Staging mobile](images/phase-1-80d4680-staging-sn-mobile.png)

Ảnh không tự chứng minh combat/reward/load. JSON ghi19pulse là nhiều quan sát của cùng một cảnh, không phải19kịch bản độc lập.

## Lưu mã và tiếp tục sau

Mã nguồn nằm trong các worktree/Git đã nêu ở manifest. Bộ ZIP tài liệu không chứa toàn bộ source, baseline media2,34GB, dữ liệu nhân vật, credential hoặc fullSQL. Bản phục hồi WIP lớn nằm riêng tại `E:/ALL JX/NEWEST/.audit-release/final-20261114/`: GROUP3-WIP.patch, GROUP3-WIP-FILES.zip, GROUP3-WIP-MANIFEST.json. Kiểm hash và hướng dẫn trước khi phục hồi ở worktree riêng.

Cloud hiện khả thi nhưng chưa thiết lập cho JX1: tài khoản chỉ thấy Default environment không gắn repo; repo final chưa có remote ở lần kiểm kê. Cần đưa đúng commit/source dependencies và media vào nơi cloud truy cập được, rồi chạy fresh-clone checks. Tài liệu03 có hướng dẫn cả trường hợp muốn tiếp tục phần WIP; chuyển sang cloud không tự chuyển năm chat/local paths.

Khi tiếp tục: chọn một mục trong tài liệu02, đọc bàn giao liên quan, báo branch/fullSHA, sửa đúng phạm vi, review/test, lưuảnh/log/commit sau phase. Chỉ một task deploy staging. Chốt phiên bằng cập nhật tài liệu để giảm token cho lượt sau.


Tài liệu release/cloud của session final đã commit tại c5010fc3abd867aa7ccc526b05101c99daefaaf8 trên nhánh hotfix; sau source80d4680 chỉ có thay đổi docs/evidence. Bản sao báo cáo được cập nhật từ commit này. `operations/rollback-closed.toml` là cấu hình đóng QA đã chuẩn bị, chưa triển khai và còn đường dẫn local: đọc runbook/kiểm đường dẫn trước khi dùng, không chạy nguyên trên cloud.


[Điểm tạm dừng và WIP phát sinh sau checkpoint](05-DIEM-DUNG-VA-WIP.md): đọc trước khi tiếp tục để không nhầm RED/fixture mới với code đã nghiệm thu.
