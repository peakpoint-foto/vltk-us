# E09 B17 — chia EXP tổ đội và tọa độ nguồn

Baseline5688f37; REDdc06684: JS0/11 và Python3errors vì thiếu implementation/extractor. REDc888434 bổ sung lỗi thay collection ở callback cuối. Phase thêm module nội bộ chưa kích hoạt, không handler, không ghi/cấp EXP và không deploy. E09 cùng goal tổng thể vẫn OPEN.

## Nguồn chuẩn

Chỉ đọc server1/jx_linux_y SHA2560d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900, không chạy engine. tools/audit/native_pve_team_exp.py dùng source reader B16 để kiểm lại16hàm/bảng đã pin, rồi pin bổ sung4hàm:

| Hàm | Địa chỉ | Bytes | SHA256 |
| --- | --- | --- | --- |
| KPlayer::AddExp | 0x80c9ba0 | 1538 | fcddeba038cd019873be127a11d8f89f69847b99a2f1299c8b91f71c908f4bdd |
| KSubWorld::Map2Mps | 0x8108550 | 137 | e77543eedc028ca924d89d6eaa44cbeffe6e2bd0f712bd28364243505896d54d |
| KLevelAdd::GetLeadExpShare | 0x80db580 | 25 | 5f8742352f053ac2d9bb188b341008cbcaf8fa1e57cbf52493b4f4b85838c22b |
| KTeam::Release | 0x80e4720 | 64 | dacd562de3316edbfe23ad9f4293617b37d46a7d754618647e81b2d2752d7045 |

DWARF/call evidence xác nhận AddExp args this,nExp,nTarLevel,nAttacker; attacker ở đây là player index. KTeam captain+0x8/member-array+0xc/memberCount+0x28; member trống-1. KNpc subworld+0x1170/region+0x1174/mapX+0x13dc/mapY+0x13e0/offX+0x13e8/offY+0x13ec; level+0x20/series+0x28. KSubWorld region-array+0x14/count+0x20/cellWidth+0x24/cellHeight+0x28; KRegion originX+0x98/originY+0x9c.

Evidence native-team-exp-evidence.json SHA256e185bfbbe9fd7e13e5b3e1682f698a6707e87e411f2129ae4e9db3f82c6312f1. B16 evidence/catalog hashes được ràng buộc05453bf3...d3828/f35a7aa8...71639; leadExpShare lấy đúng series row trong level_add.txt (bản này cả5row đều25), không phải chỉ số kỹ năng lãnh đạo hoặc level_lead_exp.txt. Sqrt scale native float32 tại0x824fc08 có bytes0000c842, giá trị100.0. Generate/check khớp; kiểm lại engine và hai table inputs sau extraction, output giới hạn worktree.

## Hành vi module

backend/src/pve-native-team-exp.js cung cấp Map2Mps/distance/factor/member-share/lead-share và nativeTeamExpFlow. Flow clone toàn snapshot, yêu cầu caller thực thi đầy đủ từng callback và tiếp tục đến done trước khi commit. Callback phải chỉ sửa draft; chưa có executor/transaction runner thực hiện bên trong AddSelfExp/AddLeadExp. Trả event không chứng nhận đã cấp EXP.

- Map2Mps: nếu regionIndex âm hoặc>=native regionCount thì trả0,0. Nếu hợp lệ: x=wrap32(imul(mapX,cellWidth)+regionOriginX+(offX>>10)), y tương tự; offset là fixed1024, shift signed, mọi tổng/product giữ native32bits.
- Khoảng cách eligibility tính từ NPC của receiver, cùng subworld, squared distance signed32<=1048576. Ngưỡng này khác CalcExp1048575 và khác loot solo. Native phép nhân tràn có thể cho khoảng cách âm và vẫn qua cmp; helper giữ hành vi nguồn. Adapter authority phải xác minh map/region/source positions và domain geometry trước khi gọi, không dùng helper làm chứng nhận range cho request.
- EXP âm không callback; solo và eligibleCount1 gọi AddSelfExp trên chính receiver, bao gồm raw0. Không tự đổi receiver thành sole eligible player.
- Trước callback: captain rồi7slot member, thu8flags và signed32sumLevels. Nếu captain eligible và native memberCount0 thì không duyệt member; sau mỗi member eligible dừng khi count>=memberCount+1. Ineligible slots vẫn duyệt tiếp tới7. count<=0/count>8/sum<=0/sum<receiverLevel thì dừng không thưởng.
- count>1: floor(100sqrt(count)) cho1..8 là100,141,173,200,223,244,264,282; kết quả nguyên giống nhau trên12PC/RC profiles được hỗ trợ với exception masks của numeric model. Runtime FPU vẫn là gate chung, không suy ra control word hiện hành từ bảng này.
- Non-attacker: ratio=min(60,trunc(imul(currentLevel,factor)/capturedSum)); amount=max(1,trunc(imul(raw,ratio)/100)). Attacker: max(1,trunc(imul(raw,100+capturedCount)/100)). Không áp cap60 vào attacker, không dùng float không tràn. Vì minimum1, team raw0 với nhiều eligible member vẫn tạo callback amount1; solo raw0 vẫn chuyển0. Đây là source behavior, inner AddSelfExp gate riêng.
- Nếu captain flagged: đọc current captain/current level → AddSelfExp; sau callback đọc lại receiver series/level → leadEXP; đọc current captain lần nữa để gọi AddLeadExp. Lead numerator=wrap32(wrap32(wrap32((capturedSum-currentReceiverLevel)*raw)*(100+15count))*seriesShare), denominator=wrap32(sum*10000), signed division; không floor1 cho lead, có thể0/âm. Denominator0 hoặc native idiv overflow thì throw/discard, không bỏ qua hay reset âm thầm.
- Sau lead callback, các member flags/sum/count vẫn giữ từ bước collection, nhưng teamId/memberId/current level đọc lại cho từng slot sau mọi callback. Không tính sẵn một batch rồi cấp lần lượt với state cũ. Captain đổi chỗ hợp lệ có thể làm cùng một player nhận nhiều lời gọi ở hai vị trí; cần giữ thứ tự callback, không gộp số trước khi áp native level/state effects. Chống replay bằng receipt/death authority riêng, không dùng dedup playerId thay thế source semantics.

Snapshot giới hạn27player/3team/3subworld, ID/array shape/member-1/unique team membership được kiểm. Collection identity/order/row IDs phải ổn định trước/sau mọi callback, kể cả solo/final callback; thiếu/replaced profile hoặc current member bị xoá thì dừng draft lỗi. Scalar cấp/series và thay đổi role trong những profile đã snapshot có thể được đọc lại như nguồn. Giới hạn/schema là hợp đồng owned adapter; không nhận các snapshot này từ client.

## Kiểm chứng

- JS12/12: source grid/region/offset arithmetic, invalid region, signed wrap/radius, negative/zero, captain/self/lead/member order, full1..8factors, capped/noncapped shares/traps, sole receiver, absent captain, memberCount early termination, current captain/series/level/member reads, final collection replacement và failure isolation.
- Python3/3: source/function/constant/layout/args pins; output guards/check/readonly/temp cleanup;4,500dynamic full-flow cases có callback đổi level và signed32 extrema;10,000Map2Mps cases, subprocess timeout30s. Tổng14,500oraclecases. Case trap trả lỗi rõ, không coi là reward hợp lệ.
- Python reviewer tự chạy3tests/14,500cases và tái tạo evidence, duyệt không finding trong scope chưa kích hoạt. JS reviewer tự chạy12tests và240,008BigInt oracle cases độc lập, duyệt source ordering/geometry/identity guards; không finding còn lại.
- Hồi quy LevelUp13/DirectEXP8/selfEXP11/EXP8/distribution8/contribution8/resources7/damage8/resistance5/hit4/action14/owner11 và admission Worker/D1/DO runtime25 đều đạt. Cộng B17:142JS/runtime checks. Không có route/UI mới, chưa thay full-game browser positive gate.
- E09 probe vẫn OPEN: zone19/template11/level30 không actor/hit vẫn195EXP+118lượng; zone319/template588/level200 không tái hiện. Probe exit0 chỉ tái hiện issue còn tồn tại. Logs current-b17-*.

## Hand-off

Tiếp tục AddLeadExp/120skill/partner mutation, AddSelfExp→DirectAddExp→LevelUp cùng đủ callback bodies và live context. Generator chưa chứng minh joined CID/team revision/actor generation/map epoch hoặc persistence atomicity. Executor phải snapshot đúng owned profiles/source geometry, giữ ownership qua callbacks, hoàn tất toàn bộ draft rồi commit reward+death receipt trong một lần, retry không cấp lại. Các setting/runtime FPU/signed64 serialization/all EXP writers và client migration vẫn mở. Skill/resource/range/LOS/AI/death/revive/native loot cùng positive gameplay và forged/replay tests đầy đủ là điều kiện trước khi tắt legacy kill path. Giữ goal active, preview tắt; chưa deploy production.
