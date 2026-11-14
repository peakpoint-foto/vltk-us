# E09 B20 — ghép budget và skill EXP trên cùng draft

Baselinef1a6954. REDe48ea6d xác nhận JS0/16 do chưa có composer/Steps; RED53c9b92 pin lỗi thay operation.state và registry trong khi chờ (18PASS/2FAIL trước fix). Phase này ghép hai thành phần đã xác minh, không thêm handler public, writer, protocol send, migration, activation hoặc deploy. E09 và goal tổng thể vẫn OPEN.

## Vấn đề và thay đổi

B18 nativeSkill120ExpFlow và B19 nativeSkillExpFlow mỗi hàm tự clone input. Nếu lồng trực tiếp, bộ đếm ngày nằm ở clone ngoài còn cấp/EXP nằm ở clone trong; tiếp tục generator ngoài có thể bỏ mất cập nhật trong hoặc làm caller lưu riêng hai phần. B20 tách phần mutation thành nativeSkill120ExpSteps/nativeSkillExpSteps để composer dùng một owned clone duy nhất. Hai Flow API cũ vẫn clone, validate và trả kết quả như trước; Steps chỉ được dùng khi caller sở hữu độc quyền draft chưa commit.

backend/src/pve-native-skill-award.js có hai entrypoints:

- nativeSkillAwardFlow: clone input một lần, chạy wrapper budget, tiếp nhận skillExp operation nội bộ rồi chạy inner skill Steps trên chính draft đó. Các operation còn lại được forward đúng thứ tự native. Khi hoàn tất trả một clone tách biệt của toàn state cùng accepted và skillChanged.
- evaluateNativeSkillAward: async dispatcher cho flow trên. Chốt các own data-function handlers một lần lúc bắt đầu, await từng handler, trả ACK tương ứng và chỉ trả final result nếu mọi bước hoàn tất. Không có default no-op và không tìm handler qua prototype/getter. Không thực hiện DB write, delivery hoặc durable receipt.

Clone cuối bảo vệ kết quả khỏi các reference mà callback giữ lại. Exception/missing handler/bad resolver/identity failure/budget exhaustion không trả một kết quả thành công; clone bị bỏ, input của caller giữ nguyên cả task counter, skill, money và bag fields. Đây là isolation của evaluation; không chứng minh rollback DB hoặc thu hồi side effect đã gửi ra ngoài. Handler phải chỉ sửa supplied draft và chuẩn bị dữ liệu, không gửi tiền/vật phẩm/packet hoặc commit riêng trong khi evaluation đang chạy.

## Hợp đồng callback

Operation header gồm kind, source arguments, state và operationId dạng UUID:sequence riêng cho mỗi evaluation. Caller manual phải resume bằng own data fields operationId khớp, handled=true và value nếu cần. ACK thiếu/sai/stale/cross-flow/accessor/unknown own field bị chặn. Không được thay operation.state hoặc sửa header/arguments; comparator kiểm lại sau callback trước khi nhận ACK. Callback sửa trực tiếp nội dung state được phép trong giới hạn identity/type guards của B18/B19.

| Operation | Reply value / trách nhiệm |
| --- | --- |
| resolveSkill | {skillId,level,definition}, matching ID/level; explicit null chỉ khi native InstanceSkill thất bại |
| findPartner | {index} từ owned partner controller |
| updateSkillAddition / castPassiveSkill / removeSkillState | Thực hiện đúng effect body trên cùng draft; không thay state object |
| skillLevelScript | Thực hiện script/entry/args được source flow chọn, cùng draft và context |
| skillTaskSync / skillSync / skillLevelNotice | Chuẩn bị packet/canonical notification để delivery sau commit; exact bodies/format còn cần adapter |

Composer xử lý riêng skillExp dispatch, không cho đăng ký handler bên ngoài thay thế bước này. Handler registry chỉ nhận các tên ở bảng trên; thiếu encountered handler thì lỗi. Numeric operation budget mặc định128, config1..4096 từ owned caller. Budget này và ACK chỉ là hợp đồng dispatch nội bộ; chúng không chống request replay/reconnect và không thay action sequence/death receipt persisted.

accepted giữ nghĩa native wrapper đi tới cuối; skillChanged giữ nghĩa native inner đã đi nhánh level notice. Cả hai khác với applied/no-op. Ngày reset rồi cap0 có accepted=false nhưng state counter/day đã đổi. Skill chưa học vẫn có thể tiêu daily budget theo native wrapper; EXP đổi trong cùng percent bucket có skillChanged=false và không notice. Không được discard state chỉ vì một trong hai boolfalse.

## Nguồn chuẩn và hồi quy

Không thay công thức hoặc disassembly evidence. Reuse B18 source/typed loader proof native-secondary-exp-evidence.json SHAb6ad013357d08e0148b97bb4d84bf99e976699b514d0bb3d29ade24aa82902a5 và B19 native-skill-exp-evidence.json SHAae2d3d70d6fa0a953cee3a2632a7fb0bc12c63f6d2d9c1c34599f3933df45703. Các extractor được chạy lại trong Python guards và cùng cho hash cũ; native engine SHA0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900 chỉ đọc, không chạy.

- JS20/20: positive cap+level progression, một live draft qua async callbacks, native order/skillPoints refresh, capfalse/day reset, unlearned/negative/zero paths, missing handlers, bad reply, last callback NPC change, ACK scope/shape/accessors, fixed registry, changed operation header/state, final reference detachment và mutable Steps identity.
- Failure injection tại toàn bộ8callback boundaries của positive flow, gồm mutation thử tiền/bag/counter/skill trước lỗi; caller nguyên vẹn tại cả8điểm. Đây là fixture isolation, chưa là production money/item transaction proof.
- 540combinations độc lập gồm daily0/80/100, oldEXP0/90/100, delta-1/0/1/50/1000, same/new day, cap0/100/-1 và learned/unlearned; đối chiếu kết quả whole-draft với integer expectations, assets không đổi, caller nguyên vẹn.
- B18 Python4/169,133cases và B19 Python3/22,500cases đạt sau refactor; tổng7tests/191,633oraclecases. Hành vi clone APIs cũ còn đúng theo source oracles.
- JS reviewer tự chạy20composition+B18 11+B19 15, thêm16,000award oracle cases độc lập, duyệt sau sửa operation ownership. Reviewer độc lập thứ hai chạy7Python tests và20composition checks, duyệt latest registry/header/accessor fix. Không finding còn lại trong scope evaluator nội bộ.
- Hồi quy B19skill15/secondary11/team12/level13/directEXP8/selfEXP11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và admission Worker/D1/DO runtime25 đạt. Cộng B20:188JS/runtime checks. New dispatcher20được chạy lại sau ownership fix; numeric helpers không đổi. Không có route/UI mới; browser gameplay gate vẫn mở.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit nhận195EXP+118lượng; zone319/template588/level200 không tái hiện. Probe exit0 xác nhận lỗ hổng còn tồn tại, không chứng nhận đã sửa. Logs current-b20-*.

## Hand-off

Điểm tích hợp tương lai nhận owned hero/actor/CID/map/team/generation snapshot, gọi evaluator với đầy đủ handler bodies chuẩn, rồi commit tất cả reward/assets/task changes và single-use actor death receipt trong một atomic operation có revision checks; delivery/outbox chỉ sau commit. Không lưu riêng daily budget, skill hoặc money/item callbacks giữa chừng. Steps mutation không được gọi trên live committed state hoặc dữ liệu từ client.

Hiện callback bodies cho owned definition/InstanceSkill, addition/passive/state/script/partner protocol vẫn thiếu. Partner AddCurExp/LevelUp/x87 và full AddSelfExp/DirectAddExp/LevelUp orchestration cũng cần tiếp tục. Chưa có durable action/death receipt writer, full native world/skill/resource/range/LOS/AI/death/revive/loot và client reconciliation/positive gameplay. Giữ legacy kill path chưa migrate hoàn toàn là issue OPEN; không tuyên bố đã chặn fake kill bằng evaluator này. Goal active, preview tắt; chưa deploy production.
