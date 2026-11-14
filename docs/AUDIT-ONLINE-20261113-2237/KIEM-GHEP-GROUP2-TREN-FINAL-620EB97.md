# Kiểm ghép nhóm 2 trên bản final đã ghim

Ngày 14/11/2026. Đây là kiểm chứng bổ sung sau hand-off, không mở thêm tính năng hoặc thay quyền deploy. Goal tổng vẫn active.

## Kết quả và ranh giới

**9/9 patch áp sạch, 15/15 bộ focused và 4/4 bộ native/QA exit0** trên bản sao riêng của commit final `620eb97a4b53c7d531db9f73e5ea92085bb3a0f5`. Chưa nhập vào nhánh final đang làm việc; chưa deploy, kiểm giao diện trên tree ghép, edge hoặc tải100. Bằng chứng này giúp final nhận chuỗi đã bàn giao; không thay thế nghiệm thu toàn game.

Quan sát lúc bắt đầu: final đang trên commit620eb97 và có nhiều thay đổi/xung đột đang xử lý. Không dùng worktree đó để áp patch hoặc chạy test, không thay index/branch của final. Main trong worktree WEB VERSION vẫn giữ hunk ngoại lai chưa commit; cũng không nhập hunk đó vào chuỗi TK.

## Nguồn và artifact

| Thành phần | Định danh đầy đủ |
|---|---|
| Base final bất biến | `620eb97a4b53c7d531db9f73e5ea92085bb3a0f5` |
| Patch TK PvP cuối chuỗi | `2b4f07c7605a66a79bad0014a807eb1ca7eac04f` |
| Tree sau áp đủ chuỗi | `d2f4c4069a975ddd8e9f791b0f4909a50fcb7f2b` |
| Worker bundle native | `aef54413e10bca31d0130a8c4507574b5c79317729be76f5c8bd3e48f08f2678` |
| Export dùng chạy test | `E:/ALL JX/NEWEST/.audit-release/tk-integration-620eb97-d2f4c406` |

Chuỗi đúng thứ tự: 017c08e → af509a9 → b5d1c4c → f8fbb07 → 694a76c → 21d56ba → 88cbd0c → 54b50a4 → 2b4f07c. Full SHA của cả9 lưu trong [integration.json](evidence-tk-integration-620eb97/integration.json) và [hand-off gốc](FINAL-HANDOFF-GROUP2-TK-PVP.md). Không nhập cả range hoặc parent RED của luồng nội dung.

Tool đọc base vào `GIT_INDEX_FILE` UUID riêng, áp từng diff của đúng SHA bằng `git apply --cached --3way --whitespace=nowarn`, dừng khi lỗi và chỉ `write-tree` khi đủ9 bước thành công. Không checkout/commit/update branch. Hash index hiện hữu trước/sau trùng nhau. Helper đã được review và sửa exit code: không đủ bước, lỗi apply hoặc thiếu tree đều exit1. Report lần kiểm thật có đủ9 status0, không conflict, tree như bảng trên.

Sau đó `checkout-index --all --prefix=...` từ index riêng ra export, không chạy Git từ export vì thư mục cha thuộc repo khác. Không copy file WIP của final hoặc portal/CMS từ worktree chính. 3-way áp sạch chỉ chứng minh ghép văn bản; kiểm runtime bên dưới mới bổ sung bằng chứng hành vi.

## Kiểm thử

15 bộ focused: activity-entry, activity-entry-client, activity-orphan, tk-pvp-durable, tk-pvp-client, tk-score-schema, tk-actor, tk-actor-client, tongkim-hit-admission, tongkim, tk-revive, tk-revive-client, revive-client, socket-combat-snapshot, ws-security. Từng command, exit code0, thời gian và log được ghi trong [focused-results.json](evidence-tk-integration-620eb97/focused-results.json). Sau lượt chạy đầu đã thu lại exit/timing có cấu trúc để ảnh báo cáo đọc dữ liệu trực tiếp, không suy trạng thái PASS chỉ từ nội dung log.

| Native suite | Nhóm PASS | Thời gian đo |
|---|---:|---:|
| activity-travel-runtime | 7 | 10.844s |
| tongkim-runtime | 10 | 7.769s |
| revive-runtime | 9 | 13.182s |
| staging-access-runtime | 4 | 9.714s |

Command trong export, với AUDIT_TOOL_MODULES/TEMP/TMP theo hand-off gốc:

```powershell
node --import ./backend/test/register.mjs backend/test/<suite>.mjs
```

Ba native gameplay kiểm HTTP/auth/D1/WS thật, rollback/receipt và real Worker restart. Activity suite bao gồm orphan VA/VD; TK/revive bao gồm persistent PvP lethal/death/rank/cursor và replay readonly. Hai log có dòng BUNDLE đều cùng hash aef54413 trên bảng. Lỗi trigger rollback cố ý được giữ trong log và được test kiểm dữ liệu không đổi.

Native QA của final cũng đạt sau khi ghép: outsider bị chặn HTTP gồm đường E09, `/api/ws` và `/ws` không cho giả danh hoặc vượt allowlist; thay allowlist có hiệu lực với socket đang mở; tài khoản QA vẫn login/tạo nhân vật/pulse/WS/đọc Sơ nhập được. **Điều này chứng minh hàng rào staging vẫn hoạt động local, không chứng minh lỗi thưởng E09 trên luồng gameplay cũ đã được sửa.**

Tên `activity-orphan-runtime.mjs` không tồn tại, đã được ghi `MISSING` trong manifest lượt native và không tính là suite chạy/đạt. Ca orphan/restart thực tế nằm trong `activity-travel-runtime.mjs`, có PASS riêng trong log. Không tạo fixture/test rỗng để che tên thiếu.

## Ảnh và review

[Ảnh bảng đo trên tree ghép](evidence-tk-integration-620eb97/integration-620eb97-aef54413.png) được render từ JSON exit/timing và logs nói trên. Đó là bảng kiểm chứng backend local, không phải ảnh game/staging. [verification.json](evidence-tk-integration-620eb97/verification.json) và HTML nguồn được lưu cùng ảnh. Renderer đòi đúng4 suite native, đủ15 focused đều exit0, đủ9 patch và một Worker hash nhất quán.

Ảnh game thật normal/lethal/lostACK/reload của checkpoint nguồn vẫn ở `evidence-tk-pvp/`, Main18c71c9e/Worker7eb92951. Không gắn lại ảnh nguồn đó cho composite Worker aef54413. Chưa chạy actual Main browser trên tree ghép này.

Review JS xác nhận index riêng/thứ tự dependency/ràng buộc thất bại và ranh giới chứng minh. Review Python riêng kiểm renderer đọc bằng chứng và nhãn ảnh. Các runtimes đã exit0 và dispose; không deploy hay giữ server local phục vụ sau lượt kiểm.

## Việc final cần làm và gate còn mở

Final nhận các patch explicit trên nền phù hợp, xử lý phần WIP của mình độc lập rồi build/hash và kiểm lại candidate thực tế. Nếu base đã tiến khác620eb97, không mặc định composite này còn tương đương. Migration0020 phải đi trước writer mới; client/Worker cùng thế hệ; giữ receipt/epoch/cursor đã lưu. Hướng dẫn dữ liệu/rollback và giới hạn combat nằm trong hand-off gốc.

Chưa thay đổi trạng thái còn mở: bot/NPC/DoT/heal, server cast/MP/cooldown/crit/status/range và AI; signed TK entry/exit/traps; payout/outbox/retention; public raw zone guard; tải100 mục tiêu60vòng1Hz, Assets/cache/edge/restore/vận hành. Không coi kết quả ghép này là hoàn thành các mục đó hoặc full goal. Chưa có bằng chứng phát hành cho cộng đồng100–200 người.
