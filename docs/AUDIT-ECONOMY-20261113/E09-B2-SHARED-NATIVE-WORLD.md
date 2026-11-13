# E09/B2 — world NPC native dùng chung, admission riêng theo CID

Nhánh `audit/online-economy-replay`, baseline `88d456a`, checkpoint RED `37e7211`. Phase này chuyển preview sang world dùng chung, giữ cờ mặc định tắt. Không sửa server1, không chạy game native, không deploy. **E09 vẫn OPEN**; chưa có action/death/reward authority hoặc chuyển client gameplay.

## Thay đổi và bảo toàn tài sản

`PVE_WORLDS` là Durable Object riêng theo `field-${zone}`, tách khỏi Phong và những lệnh sinh/xóa QC cũ. Registry dùng lại transaction/rollback/reload của `qc-storage.js`. Actor giữ định danh world epoch + native spawn key + life; tọa độ native, level/series và HP được tạo trên server. Admission không nhận actor, HP hoặc khai báo kill từ client.

Hai CID ở cùng bãi nhận cùng actor và HP. D1 chỉ giữ membership theo CID/visit và tham chiếu world/source; không lưu đàn quái hay HP riêng trong JSON nhân vật. Quay lại bãi chỉ đổi membership epoch, không làm hồi máu hoặc đổi actor của world. Đổi CID trong lúc chờ world cũng bị chặn, kể cả admission không cần ghi lại membership. CAS retry giữ thay đổi tài sản đồng thời thay vì ghi đè.

World phải lưu thành công trước khi trả snapshot; D1 membership + visit cũng phải cùng batch thành công. Lỗi D1 có thể để lại world chung đã khởi tạo độc lập nhưng không tạo membership hoặc cấp bất kỳ tài sản nào. Storage trả lỗi mơ hồ sẽ được nạp lại trước lần thử tiếp theo. Mất actor, HP hỏng, projection hỏng hoặc source drift đều bị từ chối, không tự sinh lại. Preview v1 cũ giữ nguyên để đối soát, không tự xóa/chuyển dữ liệu.

Loader chỉ đọc asset cố định trong catalog, giới hạn4MiB, đúng byte/hash/count. Có deadline15giây cho fetch/body, abort/cancel và xóa cache lỗi để phục hồi. Tối đa4 entry; pending cùng bãi được dùng chung, chỉ entry hoàn tất mới bị eviction. Đủ4 pending thì từ chối tải thêm. Không nhúng toàn bộ NPC của37bãi vào Worker bundle.

## Bổ sung chuẩn server1

Compiler đọc `[List]` trong `settings/maplist.ini`, giữ hash đầu vào và bằng chứng ELF `KSubWorld::LoadMap`, `GetNpcRandLevel`, `GetNpcRandSeries`. Chỉ record kind0 nhận override khi cờ tương ứng bật. Defaults đã đối chiếu: hai cờ0,5trọng số series20, auto-level bounds1; level chọn inclusive; series chọn tích lũy, tổng<=1 về0. Map19 auto-level25, series giữ byte native; không random đồng đều5hệ.

Review phát hiện map342 có đường dẫn web `江南区\\西山群岛` khác native `江南区\\西山屿`. Đã sửa chọn đường dẫn archive theo native maplist, giữ projection web riêng. Trích lại có748region/748NPC,53trong viewport. Tổng hiện tại **37bãi/24.504bản ghi**, thay cho số23.756/36bãi tìm được ở B1; ghi chép B1 là lịch sử. Có fixture compiler với hai đường dẫn khác nhau, đã thấy RED trước sửa rồi GREEN.

Map19 vẫn828NPC (284mẫu11/544mẫu12),68trong crop web. Không bỏ/dời record ngoài crop. Kind dùng trường record, không đồng nhất máy móc với template kind. HP thiếu hoặc chính sách chưa hỗ trợ sẽ từ chối mở world, không dùng công thức ước lượng dự phòng.

## Kiểm chứng

- Python parser/compiler20/20; full corpus compile rồi `--check` khớp từng byte; backend builder `--check` đạt;37source binding/hash được kiểm.
- Shared-world16/16: nguồn sai/quá lớn/thiếu, fetch/body treo và phục hồi, giới hạn pending,828placement, cùng actor/HP, reload, storage lỗi/mơ hồ, thiếu actor, HP/projection/source hỏng, membership và private-state rejection.
- Strict API19/19: hai CID, concurrency, tài sản không đổi, reentry, legacy state, CID thay lúc đọc/chờ DO, CAS asset retry, alias vị trí, lịch sử visit, schema/migration tương đương.
- Worker/auth/D1/DO cục bộ14/14: hai session thật, cùng actor và HP đã giảm, dừng/tạo workerd mới trên cùng đĩa, D1 trigger lỗi ở character/visit insert/visit update, protected PUT, default-off, CID cascade/replacement. HP được giảm bằng subclass chỉ tồn tại trong test bundle; production không có route debug hoặc TEST_MODE bypass.
- Restart thực phát hiện thứ tự list KV khác thứ tự insert. Đã sửa snapshot sắp actor theo ID ổn định; test đảo thứ tự KV và runtime restart giữ nguyên snapshot. Không đổi ID/HP để che sai khác.
- Hồi quy: activity16, NPC35, drink replay12, shared combat budget8, QC authority6, QC combat9, room reward budget15 đều PASS. Các log `current-b2-*` và `current-shared-*` giữ kết quả, không cộng các lượt lặp thành ca mới.
- Python reviewer duyệt sau sửa342; JS reviewer duyệt sau sửa projection, loader deadline và giới hạn pending. `git diff --check` đạt.

## Gate tiếp theo bắt buộc

Preview chưa có attack sequence/server clock, AI/path/range/resource checks, death/corpse/respawn, gold policy, dynamic/script spawn, full native geometry/region activation hoặc economy receipt producer. Actor hiện life1, HP chỉ đọc qua API. Test fixture giảm HP không chứng minh combat hợp lệ. Có302record kind0 ở5bãi thiếu template trong HP catalog hiện tại (mẫu44/63/539/544/673; bãi2/41/179/224/341); không suy từ37asset hợp lệ thành37world chơi được.

Phải tiếp tục kiểm action/hit/kill bằng trạng thái server, grant EXP/gold/quest/ground nguyên tử, replay/retry/multi-session, chuyển client và loại quyền thưởng legacy. Probe hiện tại vẫn tái hiện **map19/template11/cấp30,0actor/không hit evidence →195EXP+118lượng**. Map319/template588/cấp200 không tái hiện. E09 là chặn phát hành còn mở; B2 không sửa hoặc che kết quả probe này.
