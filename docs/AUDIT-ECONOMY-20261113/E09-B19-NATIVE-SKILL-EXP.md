# E09 B19 — inner skill EXP và thứ tự tăng cấp

Baseline67567ec. REDb4f04b6 xác nhận JS0/12/Python3errors thiếu module/extractor. Các RED bổ sung3917727/b462b18/5472675 pin Cast arguments, owner index và definition level giữ qua callback. Phase bổ sung draft nội bộ, chưa handler/activation/persistence/grant/deploy. E09 và goal đầy đủ vẫn OPEN.

## Nguồn chuẩn

Chỉ đọc server1/jx_linux_y SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900; không chạy engine. tools/audit/native_pve_skill_exp.py pin10functions và full disassembly/PLT targets:

| Hàm | Địa chỉ | Bytes | SHA256 |
| --- | --- | --- | --- |
| AddSkillExp | 0x80fdd60 | 1503 | ff913c0628df95228b8086ecafdd466e1341dbe7d97868849ac20b0f62d87f9b |
| GetIndexSkillExpPercent | 0x80fdc80 | 211 | 56621c347c993dfcc1db21fc02b8c409e3c418221ec6c4d0d8f3f193eb01c4cd |
| IncreaseLevel | 0x80fcf20 | 604 | bc4f705435b599acf22509c29c0933a67bd506a2c6d09b4d9f37d6a38ed4ec5c |
| FindSame | 0x80fc430 | 52 | 318834a9bde95ba2365a4ab34336bc6438248fa3ef4d6c559d22ef384173b629 |
| GetAllSkillCurInc | 0x80fc580 | 43 | 61220f08d3a9a8ed01b8f100ebf22d65ca1cd005766c9d5ee2b5250aa9665a2b |
| UpdateAdditionData | 0x80fccc0 | 607 | c755c23206837f6161d86255fe187cb37cf062e6c57c5e998ee5452e85e0b03f |

Các concrete getters IsExpSkill/GetSkillStyle/GetSkillLevelUpScriptId/GetCanCastLevel cũng được pin. DWARF xác nhận ISkill virtual slots9/4/21/23 tương ứng; KSkill kế thừa SSkillTableData tại+4, next EXP unsigned32 tại+0x118. Style/expflag/required-level/scriptID ở base table+0x24/+0x40/+0x68/+0x108; required-level unsigned16/scriptIDunsigned32/expflag signed32. KSkillList.m_Skills+8 có80tagNpcSkill48bytes; FindSame chỉ quét1..79. SkillId+0/baseSkillLevel+4/currentLevel+0x18/EXP+0x20 đều signed32.

Global max lấy TSkillInfo284bytes,m_dwMaxLevel unsigned32+8 trong KSkillManager.m_SkillInfo; không lấy tagNpcSkill.SkillMaxLevel. `maximumLevels` trong API là map global metadata đã resolve theo skillId. GetAllSkillCurInc đọc linked list và lấy entry skillId0 đầu tiên, không cộng tất cả entry; `allSkillIncrease` là owned resolved value của bước này, chưa có linked-list writer/loader.

Source percentage arithmetic gọi __divdi3; literal entry OnLevelUp và partner format dd được pin. DWARF Cast params: this,nLauncher,nParam1,nParam2,nWaitTime,eLauncherType,bForce. Passive call có args(npcIndex,-1,npcIndex,0,0,1); không gán nhầm param1/param2 thành tọa độ X/Y.

Evidence native-skill-exp-evidence.json SHA256ae2d3d70d6fa0a953cee3a2632a7fb0bc12c63f6d2d9c1c34599f3933df45703; generate/check khớp, engine hash trước/sau/output-scope/stale-check/temp cleanup đạt.

## Hành vi đã triển khai

backend/src/pve-native-skill-exp.js có exact numeric helpers, nativeSkillExpFlow và nativeIncreaseSkillLevelFlow trên clone. Mỗi resolveSkill operation phải nhận reply đúng skillId/level và definition object hoặc null rõ ràng. Undefined/mismatched reply không được coi là thiếu skill để bỏ qua. Caller phải lấy definition/cache/InstanceSkill từ nguồn owned, thực hiện đầy đủ effect/script/query/network operations và đi đến done trước commit. Emit operation không chứng nhận body đã chạy hoặc EXP đã được cấp.

AddSkillExp gate NPCindex, skillId1..1999, FindSame1..79, base level1..63 và IsExpSkill. Player owner hoặc partner player owner phải được adapter resolve theo native GetPlayerIdx/partner ownership; module dùng nullable owner đã resolve, chỉ cho native player ID1..1199. Owner/NPC kind/index/slot list/target SkillId phải ổn định qua callback. Không nhận những snapshot/definition này từ request client.

Percentage mode khác0: delta=low32(trunc(signed64(unsignedThreshold*int32Amount)/10000)); không imul32 trung gian. Raw mode giữ delta int32. EXP cộng wrap32; result âm với delta không âm đi thẳng cap threshold và yêu cầu tăng cấp; result âm với delta âm thành0 rồi so signed threshold. Threshold là DWORD nhưng source nhánh này so theo signed32; high-bit threshold được giữ đúng bit pattern, không tự sửa domain. Reached threshold set EXP=threshold rồi IncreaseLevel(index,1) trừ khi flags&0x1. Không lặp tăng nhiều cấp hoặc giữ phần dư trong cùng một call.

IncreaseLevel cộng base/current32 và reset EXP0; entering base0 cộng global increase, leaving base về0 trừ global increase trước khi cộng delta. Current0 resolve definition level1, current ngoài0..63 hoặc ID sai trả false sau các writes đã diễn ra. Không tự rollback chỉ vì bool false. Style mask0x400f (0,1,2,3,14) yêu cầu UpdateAdditionData(index,oldCurrent,newCurrent); đọc lại style sau callback. Style3/current>0/NPClevel>=requiredLevel gọi passive Cast; current<=0 gỡ state skill. Passive Cast giữ definition pointer/level đã resolve trước UpdateAdditionData, dù live currentLevel sau callback đổi; review đã bổ sung regression cho khác biệt này.

AddSkillExp giữ original definition, old base/percent trước mutation; callback script dùng original script ID, entry OnLevelUp và current base+1 theo source. Partner tìm current partner index sau IncreaseLevel, index âm bỏ script, index>=0 truyền index+1 và format dd. Owner null vẫn có thể đổi EXP/level/effects nhưng không sync/script/notice player và trả false.

Sau script, đọc lại current base và percent. Percent1024scale/uint16, không phải0..100; signed EXP<=0 tại gate trả0, >=unsigned threshold trả1024, còn lại signed64 EXP*1024/threshold rồi low16. Sync khi base đổi hoặc ((oldPercent^newPercent)&0xfff8)!=0, tức bucket8; low bucket changes có thể cập nhật EXP mà không packet. Player sync lấy skillPoints hiện hành; partner packet/query details do callback adapter xử lý. Sau sync đọc lại base để quyết định level notice. Native bool/result `changed` chỉ có nghĩa đã đi nhánh notice cấp, không có nghĩa applied/no-op. Returnfalse, không sync hoặc IncreaseLevel.okfalse đều không chứng minh draft không đổi.

UpdateAdditionData, passive Cast/RemoveState body, dynamic skill instantiation/Lua, exact player/partner packet and notice formatting/script execution chưa triển khai bởi module. Các operation này vẫn bắt buộc, không được thay bằng no-op khi activation. Unit test callbacks chỉ là fixture để kiểm control flow, không phải positive gameplay.

## Kiểm chứng

- JS15/15: signed overflow/underflow/high-bit threshold, exact64delta/1024percent, sync buckets, base/max/flag gates, slot79, single-level/no remainder, global increase, partial-write false return, passive args/gate/removal, live style/script/percent/skillPoints, retained definition level, partner/no-owner, typed resolver and owner/NPC/slot identity guards.
- Python3/3: ten pins/inheritance/virtuals/typed layouts/args/literals, readonly/check/output/cleanup;20,000independent signed-word arithmetic cases và2,500full skill-flow cases, subprocess timeout30s. Tổng22,500oraclecases. Python reviewer chạy lại và duyệt không finding trong scope chưa tích hợp.
- JS reviewer tự chạy15tests và310,000BigInt/full-flow oracle cases độc lập, duyệt không finding còn lại. Finding retained definition level đã có RED5472675 trước fix; captured definition level được dùng cho Cast, live currentLevel vẫn đọc để chọn cast/remove.
- Hồi quy secondary11/team12/level13/directEXP8/selfEXP11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và admission Worker/D1/DO runtime25 đạt. Cộng B19:168JS/runtime checks. New unit/Python được chạy lại sau sửa definition capture. Không có route/UI mới; full-game browser positive gate vẫn mở.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit vẫn195EXP+118lượng; zone319/template588/level200 không tái hiện. Probe exit0 chỉ tái hiện lỗ hổng còn tồn tại. Logs current-b19-*.

## Hand-off

Tiếp tục owned skill definition/manager loader, UpdateAdditionData/passive/stat/script bodies và partner AddCurExp/LevelUp (float32/x87) rồi compose AddSelfExp→skill→partner→DirectAddExp/LevelUp với đúng state refresh. Phải preserve state mutations ngay cả khi native boolfalse, nhưng chỉ commit sau khi tất cả callback và ownership/generation/revision checks thành công. Chưa có atomic writer cho reward+actor death receipt, runtime setting/FPU observation hoặc client migration/EXP serialization đầy đủ. Actor/skill/resource/range/LOS/AI/death/revive/loot và positive/forged/replay/restart/multi-tab gameplay vẫn cần hoàn tất trước khi tắt legacy kill reward path. Goal active, preview tắt; chưa deploy production.
