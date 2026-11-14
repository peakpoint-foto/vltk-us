# E09 B18 — EXP lãnh đạo và wrapper kỹ năng120

Baseline8ebd522. RED1c9b0d7: JS0/11 và Python3errors thiếu module/catalog/extractor. REDa5b5148 pin lại setting cap signed32 trước khi đổi phép đọc. Module mới chưa nối handler, chưa ghi/cấp EXP, không activation/deploy. E09 và goal tổng thể còn OPEN.

## Nguồn chuẩn và parser

Chỉ đọc server1/jx_linux_y SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900; không chạy engine. tools/audit/native_pve_secondary_exp.py pin10functions bằng symbol/address/size/SHA và full instructions/PLT targets:

- AddLeadExp0x80c33f0/194bytes/SHAaca1b4cc14f20f324381b6ce974874a1f77fa0011264344b623af2efd6e35248.
- GetLevel0x80db830/85bytes/SHA5335426493475218490257cc8865a4bab4503ec18e65b3828f0abdd4cb19273c.
- GetLevelExp0x80db8e0/27bytes; GetMemNumFromLevel0x80db8c0/30bytes; KTeamLeadExp::Init0x80dc4b0/189bytes.
- Add120SkillExp0x80c6240/453bytes/SHAd1cce73226978cd7e4c71c28cbe679d4e03b03e77d59dc58d1e3e57f10e52147.
- KTabFile::GetInteger0x8221e90/121bytes; KPlayerTask::GetSaveVal0x80e3a80/84bytes và SetSaveVal0x80e3f50/185bytes.
- KSkillList::AddSkillExp0x80fdd60/1503bytes được pin làm callback body cần port tiếp, chưa triển khai trong phase này.

DWARF: KPlayer.m_dwLeadExp+0x25c80/m_dwLeadLevel+0x25c84 unsigned4bytes/encoding7. KSkillManager.m_dwMaxExpPerDay+0x3f5ac0 thực tế signed4bytes/encoding5 dù tên dw; native so sánh counter với bit pattern của cap theo unsigned rồi so remaining theo signed. KServerTime.m_dwServerStartTime+4 unsigned4/m_nTimeDelta+8 signed4. ELF32 và signed long4 được kiểm.

level_lead_exp.txt1979bytes/100rows/5columns, SHAdfeda1e33b8923a3f828ccef75a359b6ff7a9b1280f625fb25cc7c980c6b6e95. Init đọc cột2 threshold default0 và cột3 memberCount default1; không dùng cột4/5 cho các getter này. GetInteger gọi __strtol_internal(base10,group0), bỏ errno và lưu EAX. Theo [GNU C Library — Parsing of Integers](https://sourceware.org/glibc/manual/latest/html_node/Parsing-of-Integers.html), overflow signed long trả giới hạn phù hợp dấu. Vì long32, bốn threshold rows97..100 trong file2223088500/2697829800/3321291100/4139977600 được nạp2147483647. Không lấy nguyên decimal trong file hay wrap chúng thành DWORD. Đây là mô hình theo hợp đồng GNU libc; chưa quan sát thư viện runtime native đang nạp.

Generated backend/src/data/native-lead-exp.json SHA256f8202adb18e2f1416e0978887fa5ffff8246dd87bd1f10b415736981fcda2ae0. Evidence native-secondary-exp-evidence.json SHAb6ad013357d08e0148b97bb4d84bf99e976699b514d0bb3d29ade24aa82902a5. Generate/check khớp; input engine/table kiểm trước/sau; output/catalog phải khác nhau và trong worktree.

## Hành vi đã triển khai

backend/src/pve-native-secondary-exp.js cung cấp getter lãnh đạo, cloned AddLeadExp flow, day arithmetic và cloned Add120SkillExp wrapper. Caller phải xử lý đủ các operation yield trên draft rồi hoàn tất transaction; không gửi packet hoặc cấp tài sản trước commit. accepted=true chỉ nghĩa wrapper đi tới cuối, không chứng nhận skill callback đã cấp EXP.

EXP lãnh đạo là cumulative unsigned32. Level>99, action10/21 hoặc delta<=0 thì không đổi/sync. Nhánh hợp lệ cộng wrap32, so unsigned với threshold hiện tại, rồi GetLevel nếu cần; không trừ threshold/reset EXP như player LevelUp. Level0 có threshold0; invalid threshold getter trả0/member getter trả1. GetLevel(exp0) trả1; hint currentLevel>99 với exp>0 trả100; nếu hint còn phù hợp thì giữ/chuyển1, nếu không quét100threshold theo unsigned. Hint có thể giữ level dù EXP nhỏ hơn ngưỡng dưới; không thay bằng binary search thuần. Sync opcode0x7f/5bytes chỉ mang EXP. Native last-four saturated rows làm giá trị>=2147483647 đi tới level100.

Wrapper120: delta0 return trước mọi task read; NPCindex phải0<index<ownedMaxNpc; task2463 skillId phải1..1999. Đọc task2465lastDay và2464dailyExp theo unsigned32. serverStart0 cho day0; nếu khác0, day=floor(wrapUint32(time_t32+timeDelta32)/86400), tương đương unsigned MUL0xc22e4507 rồi shift48 trong source. Không dùng timezone của browser hoặc ngày Việt Nam tự gán.

Khác day thì set2465=today và2464=0 trước kiểm cap. Với delta dương, daily>=unsignedBits(capSigned32) return0; ngược lại remaining=wrapInt32(capBits-daily), so delta signed để clamp và cập nhật counter wrap32. Vì thế cap setting-1/counter1/delta1 cho effectiveDelta-2 và counter4294967295 theo source; không được nhầm field declaration hoặc im lặng chuyển cap âm thành0. Giá trị cấu hình thật/loader chưa được xác minh; owned adapter phải áp chính sách cấu hình hợp lệ trước activation.

Delta âm bỏ qua positive-budget check/update, nhưng vẫn reset ngày nếu cần, sync task2464 rồi chuyển delta âm vào callback. Hết cap sau reset có thể accepted=false/events rỗng mà state ngày/counter đã đổi; transaction không được bỏ mutation chỉ vì không có award. SetSaveVal(native) xoá map entry khi value0; adapter lưu task sau này phải giữ đúng nghĩa getter0/absent và semantics xoá, chưa có task-map writer trong module này.

Order: task writes → SyncTaskValueToClient(2464) → AddSkillExp với captured skillId/effective delta. KMagicAttrib type0x49/data(skillId,delta,0), percentage arg0. Thay đổi skillId sau sync không đổi skill đã capture. NPCidentity bị thay hoặc unsigned state hỏng sau callback thì fail/discard clone. Debug logger không được mô hình thành grant. Inner skill FindSame/level/definition/threshold/IncreaseLevel/script/protocol và partner skill branches còn cần port; wrapper không thay các bước đó.

## Kiểm chứng

- JS11/11: table saturation/getter/hint/unsigned wrap, cap/actions/nonpositive, time32 wrap, positive remaining budget, negative path, reset-with-no-award, guards, signed cap/unsigned compare, captured callback values và malformed/replaced NPC/failure isolation.
- Python4/4: ten pins/parser/clock/typed fields, deterministic output guard/check/readonly/cleanup;10,000lead cases,10,000daily skill cases;149,133clock cases bao phủ trước/tại/sau mọi quotient boundary của uint32/86400. Source magic multiply/shift so độc lập với floor division và JS actual clock. Tổng169,133oraclecases; subprocess timeout30s.
- Python reviewer tự chạy4tests/169,133cases và duyệt không finding. JS reviewer tự chạy11tests và200,000BigInt oracle cases độc lập, duyệt source order/signedness/identity; không finding còn lại trong phạm vi chưa tích hợp.
- Hồi quy team12/level13/directEXP8/selfEXP11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và admission Worker/D1/DO runtime25 đạt; cộng B18:153JS/runtime checks. Chưa có route/UI mới nên không thêm browser case cho helpers chưa tích hợp; full positive gameplay browser gate vẫn mở.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit nhận195EXP+118lượng; zone319/template588/level200 không tái hiện. Probe exit0 là tái hiện lỗ hổng còn tồn tại. Logs current-b18-*.

## Hand-off và phần tiếp theo

Partner AddCurExp0x817b200/130bytes và LevelUp0x817ac90/1388bytes đã đọc offline. AddCurExp là signed32, bStack giữ remainder ở local qua LevelUp callbacks; nonstack gọi tối đa1lần và dùng EXP do callback để lại. Max-level gate chặn delta dương nhưng không chặn0/âm. Partner LevelUp chứa nhiều x87 float32 store/FISTP, stat/skill/observer/script effects; chưa port hoặc chứng nhận các bước đó.

Tiếp tục inner SkillListAddSkillExp/IncreaseLevel và partner, rồi compose toàn bộ AddSelfExp/DirectAddExp/LevelUp/lead/team với ownership và callback refresh thật. Clock/settings/skill definitions, signed64 serialization/all EXP writers, shared actor action/death receipt/atomic rewards và client migration còn mở. Actor/skill/resource/range/LOS/AI/death/revive/native loot/full-game positive và forged/replay tests vẫn là gate trước khi tắt legacy kill path. Goal active, preview tắt; chưa deploy production.
