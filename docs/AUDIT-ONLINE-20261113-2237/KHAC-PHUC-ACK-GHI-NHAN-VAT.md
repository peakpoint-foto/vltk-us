# F21 — xác nhận ghi nhân vật theo đúng request

Ngày 14/11/2026, nhánh audit/sn-mcv-combat-budget. Tiếp nối F20 3fa4f96. Phase không deploy remote; staging vẫn thuộc luồng kia. Mục tiêu toàn audit/tải100/không gian giữ nguyên.

## Lỗi đã tái hiện

character-write-batch dùng callback resolve/reject chia sẻ giữa request và một flush timer. Không sửa chỉ vì giống helper online: đã thêm native component gọi đúng helper sản phẩm với D1 thật. RED1164217:40request lạnh, tám UID33–40 trả503/character-write-batch-timeout. Unit Node cũ vẫn xanh. Đây là lỗi xác nhận thực tế, không phải chỉ số throughput hoặc suy đoán từ source.

## Thay đổi và hợp đồng

Hàng đợi chỉ chia sẻ statement và trạng thái ready/writing/done/failed cùng lỗi. Commit không gọi resolve/reject của request khác. Mỗi caller có poll5ms và ACK deadline30s của chính nó; callback timer của caller đọc trạng thái, hoàn tất Promise và dọn timer.

SQL giữ nguyên WHERE user_id/slot/ver/id và ver=ver+1. Zero changes vẫn XungDot cho đúng job; một job CAS cũ không làm mất thành công của job độc lập. Batch success:false khiến mọi job bị từ chối; ACK metadata hỏng là kết quả chưa biết cho đúng job. Rejection falsy không được nhận thành success.

Giữ tối đa16job và512KiB UTF-8/lô. Payload vượt512KiB chạy một mình, không trộn với job khác. Không có request context thì ghi riêng và await trực tiếp. Chỉ branch ghi nhân vật độc lập đi vào helper; receipt/kho và lô có guard vẫn theo transaction nguyên tử cũ.

Commit task được giữ bằng waitUntil riêng ngoài Promise ACK. ACK timeout là kết quả chưa biết, không phải hủy/replay write. Nếu job vẫn chờ, timer chuyển lô sang D1 trước khi báo timeout; job đã writing không được submit lại. Commit có thể hoàn tất sau khi caller nhận lỗi, nên caller phải đọc lại/CAS như hợp đồng cũ; không tự cho rằng chưa ghi hoặc bù thêm EXP.

## Kiểm chứng

- character-write-batch.mjs đạt: gộp lô, CAS từng job, stale/independent success,16job, UTF-8 byte cap, oversize tách riêng, fallback, lỗi batch, lost ACK, trigger changes>1, timeout có thể commit muộn, ACK hỏng và falsy rejection.
- Coverage đúng helper bản cuối: line100%, branch95,65%, function100% qua Node test coverage, ngưỡng line80% đã kiểm bằng exit0.
- character-write-deadline.mjs dùng30giây wall-clock thật. Khi ACK hết hạn, commit cũ vẫn đang được giữ; retry mới thắng CAS, sau mở gate UPDATE cũ thực sự hoàn tất với changes0 và không ghi đè giá trị mới. Không fake timer hoặc chỉ kiểm giá trị cuối mà bỏ qua commit cũ.
- room-reward-atomic14, PUT/CAS vị trí8 đạt. Native committed presence3 và inventory12 đạt, gồm claim/ground/drink rollback, competing pulses, kho/mật khẩu và các giao dịch độc lập. Không dùng unit helper thay thế bằng chứng nguyên tử của luồng thưởng.
- Review code/JS/SQL xác nhận CAS, version increment, byte cap và transaction separation giữ nguyên; đã bổ sung kiểm commit cũ thực sự chạy xong theo góp ý review test.

## Native lạnh và hủy body phản hồi

character-write-runtime.mjs dùng entry test riêng với helper sản phẩm và declared users/characters/trigger schema. Bốn nhóm đạt:

1. 40 caller lạnh đều nhận đúng UID/ACK, D1 có đúng value và ver1 của từng nhân vật.
2. CAS cũ trả409 cho đúng job; job độc lập vẫn200 và được lưu.
3. Inject lỗi D1 khiến cả lô16rollback/ver0; gỡ lỗi, retry16đều đạt/ver1.
4. 40 write được nhận rồi giữ sau cổng D1 test. Gọi qua HTTP TCP thật ở mf.ready/port0; đọc chunk đầu rồi client abort body. Worker quan sát cancelled40/bodyCancels40/signalAborts0. Trước mở cổng, không có giá trị mục tiêu nào được ghi; sau mở cổng, cả40đều lưu. Đây chứng minh **response-body cancellation sau khi nhận write**, không phải hủy inbound body trước validation hoặc request.signal abort.

Probe stream dùng identity encoding/no-transform để quan sát chunk không bị đệm nén, có guard10s; giữ timer phát chunk cho tới khi body bị hủy. Không dùng đường dispatchFetch.body.cancel làm chứng cứ nếu Worker chưa quan sát event. Không bỏ qua counter cancellation hoặc mở cổng sớm để test xanh. Entry/probe chỉ dành native local, không deploy.

Component bundle SHA256 `617975673b2e57407aa740d31041c28fd937bed245a5843b87b80c3ab76cbd8d`. Bundle sản phẩm dùng native presence SHA256 `9d104b822257342e9cf89a45fb698dfd7384e42008b391fd3d5fc1351cb9a009`. Native đã dispose/exit0. Log cuối E:/ALL JX/NEWEST/.audit-release/tmp/f21-character-native-final.log.

## Tải vẫn chưa đạt

Report `presence-load-696223e2-4ff3-4e99-9413-24abf16bb051.json` status FAILED:11vòng/64.315,49ms, onlineCount100. Pulse1100mẫu p95=4.754,18ms; WS1100mẫu p95=2.417,69ms. Bundle instrumentation SHA256 `1b08173a4c05356fea71448f83255929d23a9b35d906b6ad516fe413bcda8cb8`. finally/dispose hoàn tất, exit1 do chưa đủ60vòng/1Hz.

Không quy mọi chênh lệch với F20 chỉ cho sửa này khi máy có công việc/native test song song. Không dùng11vòng hoặc việc đã sửa native ACK để đóng capacity. Cần tiếp tục đo read/transaction/queue ở room; profile trước chỉ ra đọc phong_tt và ground mỗi nhịp vẫn đáng kiểm. Các giả thuyết tiếp theo phải có RED/đo trước sửa.

## Hand-off và rollback

Luồng staging lấy character-write-batch.js cùng các sửa F15–F20 đã hợp nhất. Giữ hunk NPC/revive/UI của luồng kia. Bản kiểm xuất từ Git index vào E:/ALL JX/NEWEST/.audit-release/combat-2825d01; tên thư mục lịch sử không phải commit cuối. Không deploy character-write-entry.mjs hoặc entry profile/inspector.

Kiểm đúng version edge sau khi dựng artifact: cold burst không chia hết16, từng UID nhận đúng xác nhận, stale CAS không rollback job độc lập, lỗi D1/ack bị mất không nhân thưởng, client đóng response sau nhận write vẫn kiểm được trạng thái cuối bằng readback. Giữ reader actorView v2 và schema0017 tương thích; F21 không đổi codec hoặc schema. Native local không thay bằng chứng edge/artifact cuối.

Rollback riêng helper không cần đổi dữ liệu, nhưng quay về phiên bản cũ sẽ mở lại lỗi native ACK đã tái hiện. Không xóa receipt/fence hoặc hoàn tác toàn nhánh; giữ CAS và transaction guard kể cả khi phải tắt gom lô bằng đường ghi riêng có await.

Lệnh local theo tooling F15: `node --import ./backend/test/register.mjs backend/test/character-write-batch.mjs`; tương tự character-write-deadline.mjs (30giây thật); native `node backend/test/character-write-runtime.mjs`. Các gate public transition/bootstrap/legacy/cổng, AI/vị trí quái/chiêu/tầm đánh, tải/cost/outage/retention và phát hành vẫn mở. Goal tiếp tục active.
