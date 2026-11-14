# F26 — hồi sinh/health trước guard, đang làm

Sau4aa58ce. Giữ toàn goal và các gate, không deploy. Source hiện có nhánh nhip nhận ngay HPdương khi srv.chet/HPcũ0, clear state rồi bỏ dead; client deathBox tự gotoZone và World mặc định đầy máu khi không có cur sống. Đây là lỗ hồi sinh, không chỉ sai landing.

## Phạm vi cần hoàn tất

1. RED rawsamezone dead→hp100/inventedrevive flags; dươngHP không được tự heal/clear dead hoặc buff. Chết mới có deathID server; legacy dead có token ổn định. Đây dùng health/death đã theo dõi trong D1, chưa là bằng chứng nguyên nhân sát thương đã hoàn toàn server-authoritative; AI/combat/alive-source vẫn scope goal kế tiếp.
2. Hồi sinh dùng sharedregisteredstream/seq/CID/epoch +deathtoken, nonce/replay/lostACK/restart như public/ferry. Server chọn điểm đi được và HP/MP từ stats/config; alive không được gọi để heal. DeathA không dùng được sau DeathB. Health/dead/penalty/item/position/credit/receipt và clear state cùng transaction, không trừ lần hai.
3. Public: town/landing từ catalog, giữ lựa chọn thành hợp lệ hiện có, không nhận tọa độ hay %máu. RatioWeb hiện REVIVE_HP0.1 là TẠM theo client, không phải tỷ lệ đã chứng minh từ engine PC. Phải ghi rõ nguồn/rule khi đưa sang server. PHsamezone lấy điểm hồi sinh từ PH_DATA và kiểm đúng membership/run. Ferrydeath transport không được tự heal; nối đường hồi sinh phù hợp sau server xác nhận.
4. VA/VD death/exit và item hành nhân phải đối chiếu consumer/server thật; không coi nhãn client có hn là server đã cài. TK hiện client hẹn8giây và tự teleport/fullHP, room server có death/respawn state riêng: cần nối bằng generation/death proof, không tự cấp grant từ lời client. Giữ CAS/run/owner/reward consistency. Không tắt hay bỏ các đường hợp lệ để làm guard xanh.
5. Main/World dựng từ HP/landing đã commit, không biến corpse thành fullHP khi reload/đổi world, không bắn death penalty lại vì vừa dựng corpse. Chờ death pulse được server nhận rồi mới chuẩn bị intent; lỗi/unknown giữ packet và replay; hồi đúng trạng thái trước khi resume gameplay. Prediction vẫn giữ khi hợp lệ, chỉnh theo canonical.
6. Thao tác clearNpcLuck đang có ở worktree thuộc luồng NPC cần giữ hành vi: chuyển việc clear vào transaction hồi sinh hợp lệ; không clear từ HPforged. Nếu cần dùng export hiện có làm dependency thì ghi rõ tích hợp, không bỏ hành vi hoặc kéo theo luckyIcon UI chưa liên quan.
7. Sau đủ mọi luồng revive/private/login/caller: chặn raw nhip zonechange trước source/loot, actualclient/multiaccount/restart/rollback/profile100/Assets-edge và hand-off toàn phase. Headerđích và toàn AI/range/skill/operational goal không thu hẹp theo phần public dễ kiểm.

## Bằng chứng cần tiếp tục lấy

Read contract hiện tại: publicdeathBox→localgoto; PH→localgoto samezone; ferry→signedchet chỉ transport; VA/VD→APIchet có serverTransfer nhưng chưa heal; TK.hoiSinh→fullHP+localteleport và room tick tự resetchet sau8s. Phải kiểm binding messages thực và trạng thái room đang chạy, không suy từ code tham chiếu.
