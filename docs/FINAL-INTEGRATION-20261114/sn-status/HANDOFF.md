# Săn Nhím status contract — bàn giao bản sửa

Ngày14/11/2026. Repo/worktree coordinator-sn-projection/WEB VERSION, branch codex/sn-status-projection-20261114. Source baseline b473bdd0a18f1336b603174106e2190c41009c32, đang được ghi nhận trên staging versionfb9e3fdb. Bản sửa dưới đây mới kiểm local; chỉ session final tích hợp/deploy bản chung.

## Phạm vi

Client SanNhim.ve đã đọc s.con/s.so; projection SAN_NHIM.bao chưa gửi hai field nên ảnh staging hiển thị undefined/undefined. Server nay chiếu so từ số actor của chính đợt, con từ actor chưa bị bắt và HP>0, dùng cùng array cho ds. Captured/dead actor vẫn nằm trong tổng và snapshot. dem/toiDa/ngay/quotaDangDoiSoat vẫn là quota riêng của tài khoản/ngày.

Chỉ đổi backend/src/phong/san-nhim.js (3insertions/2deletions) và thêm testcontract. Không đổi client, rate/công thức/award/receipt/admission, schema, flags hoặc dữ liệu đã lưu. Không xóa actor/ledger/history và không bật privateV2.

## Commit theo thứ tự

1. RED 2121866e304f9548b801a9205721ae9d6517e46c: actual server producer + actual client renderer,1PASS/4FAIL; có literal còn undefined/undefined con.
2. GREEN 155e4a2a4025f9112569248bd0421e2b48f795c1: cùng test5PASS/0FAIL.
3. Commit docs chứa file bàn giao và logs/ảnh này không thay source đã review; SHA sẽ có trong handoff của chat điều phối.

## Kiểm chứng và review

- Baseline trước sửa: sannhim7ca, sn-admission9ca đều đạt.
- Focused5ca: count wave/captured/dead, empty ended wave, bảo toàn actor/receipt/quota/version, real renderer không undefined/NaN và tách1/4wave khỏi2/3daily, đổi con cuối giữtotal.
- Sau sửa4suite sannhim/sn-admission/sn-quota/sn-storage đều exit0. Logs trong thư mục này; không cộng thành kiểm toàn game.
- General code-reviewer: APPROVE/no findings trong phạm vi protocol/state/nonmutation; tự chạy focused5PASS.
- TypeScript/JavaScript reviewer: APPROVE/no actionable JS findings; focused5PASS và diff-check đạt. Review read-only, không sửa source.
- Không có kiểm edge của bản sửa này tại thời điểm bàn giao. Ảnh dưới là lỗi trước sửa trên b473, không là ảnh GREEN.

![Trước sửa trên staging b473](before-staging-b473bdd.png)

## Chạy lại trên candidate tích hợp

```powershell
node --import ./backend/test/register.mjs backend/test/sn-status-contract.mjs
node --import ./backend/test/register.mjs backend/test/sannhim.mjs
node --import ./backend/test/register.mjs backend/test/sn-admission.mjs
node --import ./backend/test/register.mjs backend/test/sn-quota.mjs
node --import ./backend/test/register.mjs backend/test/sn-storage.mjs
git -c core.whitespace=cr-at-eol diff --check
```

## Tích hợp và deploy

Nhận cả RED test và GREEN fix để giữ test. Nếu SAN_NHIM.bao trên candidate đã đổi, so semantic rồi kiểm lại; không ghi đè cả file từ branch này. Không có migration/flag mới. Static assets/client không đổi, có thể dùng payload static đã pin sau kiểm delta source; Worker build từ candidate cuối. Session final giữ QAallowlist và quyền staging duy nhất.

Edge acceptance: QA vào city37, lấy snapshot thật; so/con là số hữu hạn,0<=con<=so,so bằng ds.length. Banner desktop/mobile không undefined/NaN; daily dem/toiDa vẫn theo quota thực. Chụp game thật sau assets tải xong, ghi commit/version/hash, không reset actor/quota hoặc ép bắt nhím để tạo ảnh. Partial/empty/captured cases có focusedcontract, chưa suy từ một cảnh edge.

Rollback source là revert GREEN sau đối chiếu conflict, giữ test/ledger/receipts/dữ liệu; rollback này sẽ khôi phục lỗi hiển thị cũ, không cần hay được phép xóa dữ liệu để rollback.

E09/F26, server combat authority đầy đủ, hai realm, A/B/C toàn diện và tải100–200 vẫn mở. Fix hai field không chứng nhận public/production hoặc toàn game.
