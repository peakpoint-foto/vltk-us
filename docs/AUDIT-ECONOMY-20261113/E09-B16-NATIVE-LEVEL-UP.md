# E09 B16 — dữ liệu tăng cấp và thứ tự callback

Baseline21139cc. RED47fd74f xác nhận JS0/11 và Python3errors vì chưa có module/catalog/extractor. Các checkpoint bổ sung6884d57/2d62aa8/10f4ed5 giữ regression cho sparse arrays, native sentinel chuyển sinh6 và byte chuyển sinh sau callback. Phase này chưa nối handler, chưa ghi/cấp EXP và chưa deploy. E09 cùng goal đầy đủ còn OPEN.

## Nguồn chuẩn và dữ liệu đã nạp

Chỉ đọc server1/jx_linux_y SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900, không chạy engine. tools/audit/native_pve_level_up.py pin16hàm bằng symbol/address/size/SHA: LevelUp, hai GetLevelExp, Init, ba getter resource growth, ba resource mutation, năm resistance getter và SyncLevelUp. Full disassembly/call targets nằm trong native-level-up-evidence.json. DWARF pin attribute/skill/renascence fields, NPC camp/sex/resource, NPCSet stamina-sit rate và KLevelAdd layout.

- LevelUp0x80c8f30/1540bytes, SHA1643d2068029ae91566a674effbb32b82a2c8aa5a4083332ab53d44cebfae1b6.
- GetLevelExp(int,int)0x80db390/121bytes, SHA3fcce9cfcd97def9520de76d927cd0b2f7c747f85758c02222791a4d9fa26997.
- Init0x80dc570/1184bytes, SHAc5ce6c9dd8f50f5b2a2d54c76c0056ce7df10f2174ba34a169c821a8ff2a5fd0.
- settings/npc/player/level_exp.txt:9601bytes/SHA4d670657d7d7f895a3be9271b5b34b50f3bf7d6902824c96416f7f87ed064504,200rows/13columns.
- settings/npc/player/level_add.txt:450bytes/SHA0e95a38c1534eb86bf86aa5bedf4763ece3406b8f6311250ab0568f10c6cd01c,5elements/16columns.

Generated backend/src/data/native-level-up.json SHA256f35a7aa8b22f8c03aeb31bc2bb3345d85ae580b79343a5a5b156736014971639. Evidence SHA25605453bf3cf17bb2db714c9ee4e4fc7867d53a7ea6db79a5311b10afc032d3828. Generate/check deterministic; engine và hai table hashes được kiểm trước/sau extraction; output/catalog phải khác nhau và trong worktree.

Init đọc theo row position2..201. Base EXP cột2 default2000000000, ngoài1..2000000000 đưa về default; cột3 default0 chỉ cap trên2000000000. Cột4..8 clamp0..2000000000 rồi nhân10000 bằng signed64; các cột9..13 không được loader dùng. Getter count0 trả base+column3*10000; count1..5 trả base+extra tương ứng, wrap64. Không dùng tổng EXP tích luỹ hoặc nhân thêm10000 vào base.

Getter chỉ nhận level1..200/count0..5. Source0x80db3b9 cmp ecx,5 và jg đi sentinel; count6/7/255 trả signed64 có bit pattern0x00000000ffffffff, tức4294967295, không phải-1 và không đọc vượt bảng. Test cùng oracle bao phủ các giá trị này. Không suy diễn hỗ trợ10lần chuyển sinh từ số cột trong file.

## Luồng draft đã triển khai

backend/src/pve-native-level-up.js dùng BigInt EXP và signed32 cho điểm/chỉ số. nativeLevelUpFlow là generator trên clone, giữ input nguyên vẹn. Caller tương lai phải thực hiện đầy đủ từng operation được yield, chờ kết quả, tiếp tục đến done rồi mới được commit/deliver. Dừng giữa chừng hoặc callback lỗi phải bỏ draft; module chưa cung cấp transaction runner hay chứng nhận đã thực thi callback.

1. Luôn xoá EXP trước gate. bUp khác0 tăng đúng1level nếu level<=199; bUp0 hạ đúng1level nếu level>1. Cap/floor return vẫn giữ EXP0, không có callback. Không giữ dư EXP hoặc lặp tăng nhiều cấp từ một delta.
2. Tra ngưỡng level mới; attribute±5/skill±1 bằng signed32. Life/stamina/mana base cộng/trừ growth theo element; sex0 dùng male, mọi giá trị khác0 dùng female. Element unsigned ngoài0..4 growth0. Reset current life/mana max pairs về base mới; stamina max về base mới. Sit regen=max(1,trunc(imul(rate,staminaMax)/1000)).
3. Tính năm resistance theo thứ tự FIRE,COLD,POISON,LIGHT,PHYS (khác thứ tự enum combat). Negative coefficient chỉ tăng đến effective level120, positive coefficient dùng actual level. Multiply wrap32 rồi trunc/100. Nếu đã chuyển sinh, áp floor do global setting sở hữu; element/level ngoài domain trả0 trước floor. Copy resistance baseline và current maximum từ base maximum.
4. Giữ camp hiện tại → yield updateCurrentData(1) → yield setPhysicalDamage → restore camp → refill life=max(two rebuilt maxima), stamina=currentStaminaMax, mana=max(two rebuilt maxima).
5. Yield syncLevel, đọc lại teamEnabled rồi yield teamLevel nếu bật; đọc lại tongEnabled rồi yield tongLevel nếu bật; nếu original bUp khác0 yield levelScript với current level, path \\script\\global\\server_playerlevelup.lua/entry main; đọc lại byte chuyển sinh rồi yield passiveTransLife nếu khác0.

Mỗi callback thấy live draft và bước sau đọc lại các field nguồn tương ứng. Các packet/observer/team-member loop/tong interface, derived-stat rebuild, Lua và passive skill bodies chưa port; đây là các operation bắt buộc của adapter tiếp theo. Kịch bản level-up native có liên hệ kỹ năng/trạng thái/nhiệm vụ, không được bỏ qua hoặc thay bằng cộng điểm đơn thuần khi kích hoạt game.

staminaSitRate nguồn KNpcSet+0x14cc/address0x88a0b4c và rebirthResistanceFloor đọc global0x82bb468 được truyền rõ trong owned state, không gán hằng số đoán. Chưa xác minh loader/giá trị runtime của hai setting nên vẫn là integration gate. Shared actor/CID/epoch/context phải được giữ qua mọi callback trước commit; clone không thay thế authority hoặc receipt.

## Kiểm chứng và review

- JS13/13: catalog hashes, source rows/units/sentinel, cap/floor, bUp không phải count, down-level, point/base wrap, resistance, camp/refill/order, mutable callbacks, sparse/invalid arrays, byte reread và abort/throw giữ caller.
- Python3/3:16pins/field/path/table mappings, before/after inputs, output guards/check/cleanup,6,000full-draft independent Python integer/word cases. Oracle dùng subprocess timeout30s.
- Review đã sửa nhầm đọc cmp ecx,5 ở spec ban đầu; test được sửa theo opcode thật và capture RED trước fix. Sparse arrays phải đi qua Array.from validator để không thành NaN. Byte rebirth được kiểm lại sau callback, từ chối256/-1 thay vì để draft sai domain. Fixture sit-regen tại extrema được sửa từ1 thành2147483 theo phép nhân wrap thực; floor1 có test riêng. Python reviewer duyệt sau timeout/sentinel fixes. JS reviewer tự chạy13tests và11,827BigInt/full-draft oracle cases, duyệt sau hai sửa sentinel/byte; không finding còn lại trong phạm vi draft generator.
- Hồi quy DirectEXP8/selfEXP11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và admission Worker/D1/DO runtime25 đạt. Cộng với B16:130JS/runtime checks; Python3/6,000oraclecases. Không có route/UI mới, không dùng các test này thay full-game browser gate.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit nhận195EXP+118lượng; zone319/template588/level200 không tái hiện. Logs current-b16-*; probe exit0 không nghĩa là lỗi đã sửa.

## Hand-off

Tiếp tục executor cho AddSelfExp/DirectAddExp/LevelUp với đủ callback và context refresh, team AddExp/leader shares, partner và120skill EXP. Migrate owned stats/settings/tables, signed64 serialization và toàn bộ EXP writers cùng client. Sau đó nối actor/action/death receipt và atomic rewards, kiểm forged kill/replay/restart/multi-tab đồng thời positive full combat/loot/pickup/quests. Không đóng E09 hoặc tắt legacy kill path trước khi positive gameplay đầy đủ và native parity được chứng minh. Giữ preview tắt, goal active; chưa deploy production.
