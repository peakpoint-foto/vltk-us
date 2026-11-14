# E09 B21 — EXP và lên cấp đồng hành theo server1

Baseline GREEN trước phase: `1256b4a` (E62). Goal không đổi: ưu tiên chống nhân bản/mất tiền/vật phẩm, lấy server1 làm chuẩn, chưa deploy production. B21 hoàn thành một dependency của chuỗi thưởng EXP; **E09 vẫn OPEN**. Không thêm route, writer, migration, packet delivery hoặc kích hoạt preview/combat.

## Kết quả và giới hạn

`backend/src/pve-native-partner-exp.js` triển khai tra EXP cấp, kháng theo ngũ hành, khởi tạo tỷ lệ hồi sinh lực, và hai generator `nativePartnerLevelUpFlow` / `nativePartnerExpFlow`. Chúng chỉ xử lý bản sao riêng, yield các bước callback theo native rồi trả bản sao kết quả. Không được ghi kết quả vào DB riêng từng callback hoặc gửi thưởng/packet trong khi generator còn chạy.

Hàm mới trong `pve-native-exp.js` tính cộng hai binary32, nhân int32 với binary32 và chia int32 cho binary32 bằng phân số BigInt chính xác dưới cấu hình x87 được cung cấp. Các hàm EXP cũ không đổi. Catalog `native-partner-exp.json` chứa đúng 100 ngưỡng EXP, năm bảng kháng và tử/mẫu hồi sinh lực từ server1; không tự xây curve cân bằng.

Đây chưa phải dispatcher production. Callback bodies cho reset chỉ số, state effects, tìm đồng hành, script lên cấp, broadcast/observer và packet vẫn phải được triển khai trên context sở hữu hợp lệ trước tích hợp. Các event là yêu cầu chuẩn bị thay đổi, không phải chứng cứ đã thực hiện effect thật. Manual runner chịu trách nhiệm thực hiện đầy đủ từng operation; generator không có ACK/durable receipt và không được dùng làm public reward API.

## Khác biệt native phải giữ

- `AddCurExp` dùng signed int32, gồm wrap khi cộng/trừ. NPC không tồn tại thì bỏ qua. Cấp >99 chỉ bỏ qua delta dương; zero/âm vẫn được xử lý. Nonstack chỉ gọi lên cấp một lần rồi đồng bộ EXP hiện tại; LevelUp đã xoá EXP dư. Stack giữ remainder cục bộ qua các lần LevelUp, đọc lại threshold sống, cuối cùng mới ghi remainder.
- Ở cấp100, LevelUp là no-op nhưng vòng stack bên ngoài vẫn trừ threshold. Không rút gọn thành clamp cấp hoặc tự bảo toàn EXP theo công thức khác. Ngưỡng cấp99 và100 đều194495000; cấp không thuộc1..100 trả-1.
- Mỗi lần tăng thuộc tính, x87 cộng hai trường float32 rồi FST lưu float32, nhưng FISTP tiếp theo lấy giá trị còn trong thanh ghi. Ví dụ PC64:16777216+1 lưu16777216 nhưng chuyển nguyên thành16777217. Làm tròn float32 trước FISTP là sai.
- Thứ tự tăng là life/strength/hit/defence/speed/luck. Luck sync18 dùng kết quả live; currentLuck/sync34 đọc lại luck đã lưu sau callback18. Physical damage giữ type, thay values thành `[trunc(strength/5)+1,0,same]` với wrap32. Các sync int16 lấy low16; EXP/life int32 lấy uint32 bits.
- Kháng thứ tự physics/cold/light/fire/poison; bảng nguồn dùng tên cột `LIGHTING`. Gán base và currentYin, không tự gán Yan. Sau reset/recalc mới refill life bằng maxYin/Yan. Không hồi đầy trước callbacks.
- Có owner và FindPartner>=0 mới gọi script, truyền index+1 wrap32 và level sống. Script bỏ NPC vẫn broadcast rồi bỏ observer. Observer chỉ chạy khi NPC còn tồn tại và observerLock==0, event16/level/extra0.
- Tỷ lệ hồi sinh lực được load bằng200/10000 rồi FST float32. Cấu hình x87 khi load có thể khác lúc đánh; `nativePartnerRestoreRate(table, initializationControlWord)` tách riêng, state truyền restoreRate đã lưu và combat controlWord. Không giả định runtime dùng0x37f.

## Hợp đồng dữ liệu và cô lập

State phải là graph dữ liệu plain object/array/null, các native fields có own data descriptors và đúng int32/binary32. Identity partner/NPC/owner và controlWord được chốt, kiểm lại sau mỗi callback; chỉ cho phép NPC trở thành null ở các bước native có thể dismiss. Root/owner/NPC thay thế giữa chừng bị chặn dù trùng ID. Các scalar hợp lệ có thể đổi theo callback và được đọc đúng thứ tự native.

Scan graph có WeakSet để xử lý cycle, giới hạn100000trường, chặn accessors và exotic prototypes trước clone/validation. Quan trọng hơn, bản sao cuối được kiểm typed fields và identity scalar với snapshot gốc sau clone: Proxy tự gỡ khi clone vẫn không thể trả thành công ID/CW khác. Đây là guard nội bộ, không phải cơ chế sandbox cho JavaScript thù địch; handlers phải là code tin cậy và không gây side effect ngoài draft.

Input được clone trước thay đổi; lỗi ở callback, dữ liệu, identity hoặc budget làm evaluation thất bại và bỏ draft. Final output detach khỏi reference callback giữ. Kiểm thử tiêm lỗi tại cả14biên callback của positive EXP flow, gồm thử sửa gold/bag trước throw; caller nguyên vẹn. Điều này chứng minh isolation của evaluator, chưa chứng minh rollback DB hoặc thu hồi packet đã gửi.

`maxLevelCalls` mặc định256, config1..4096; vượt budget abort cả draft, không trả phần thưởng từng phần. Đây là giới hạn tài nguyên cho threshold/loop chưa hỗ trợ, không thay curve/native cap.

Math inputs hữu hạn, đúng binary32; controlWord phải có masked exceptions và PC24/53/64, RCnearest-even/down/up/zero. Stored output có thể infinity khi native FST overflow; FISTP int32 ngoài khoảng trả integer-indefinite -2147483648. Nếu arithmetic kế tiếp cần đầu vào nonfinite, helper báo unsupported, không tự invent fallback. Float state validator nhận IEEE binary32, nhưng không phải mọi NaN/Infinity arithmetic được hỗ trợ. Không kích hoạt engine với domain chưa phủ.

## Nguồn và khả năng tái lập

Nguồn chỉ đọc: `E:/ALL JX/NEWEST/server clone/server1`. Không thực thi ELF/game. Engine `jx_linux_y` SHA256:

`0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`.

Extractor `tools/audit/native_pve_partner_exp.py` pin function bytes và DWARF layouts/scalar types; bao gồm AddCurExp0x817b200, LevelUp0x817ac90, GetLevelExp0x817d270, năm resistance getters, loaders/parser và hai SendSimpleInfo functions. Pin script/level/resist/general files và literal divisor10000. Hash và parse cùng một blob, rehash cả ELF và bốn file trước trả artifact; validate cả hai output paths nằm trong worktree và khác nhau trước ghi.

- Evidence SHA256: `74ffa4b579cf347f936bbfe47eb3608bc5e398a2e2449f82e1bec150d444e7a1`.
- Catalog SHA256: `b4b6b0177ed5507ff9eb77ae91d662da19e94201edfd555d7eb9333eef90fd3e`.
- `level_exp.txt`: `b64944e1ab565cb9a6a99ef1623b2ff1d49ae2d846d50608c523977d86ef1b05`.
- `resist.txt`: `20cf84e495aa1b00e6de1c68b6aeb84c287684dc630e662278eefefdde6c3a77`.
- `partner_setting.ini`: `f679f459b85a14eda7436ace3bdceb48bdf6b950c2eb0cace1242df6bf125bc7`.
- `partner_levelup_server.lua`: `d45179a5e578064b335497bfa5add33cd4b2cdb547d2305db36c6562c54138d5`.

Script thật có thay kỹ năng/appearance theo cấp30/60/80 và feature period1/60/100. B21 chỉ stage lời gọi script, chưa port nội dung đó.

## Kiểm chứng

RED hợp lệ `c8bde7b`: thiếu module/catalog. `c52e32e` trước đó lỗi syntax fixture nên không tính business RED. `6097059` thêm typed callback/source output guards. Accessor/Proxy regressions được chạy thất bại trên implementation cũ trước fix; không lấy syntax/import error làm chứng cứ cho fix này.

- JS partner20/20: native stat/event order, live luck/maxlife/level, owner/find/script dismissal/observer lock, nonstack/stack/maxlevel/overflow, budget, caller isolation/detachment, scalar typing, identity/getter/Proxy.
- Python4/4 mới:18000independent Fraction + IEEE32 bit-lattice cases qua12PC/RC profiles,600complete flow cases đối chiếu toàn final state/events/callcount, source catalog/evidence exact-match, TOCTOU guard, invalid second output không ghi đè first. Numeric cases có signed zero/subnormal/extreme/overflow; float outputs so bằng uint32 bits.
- Hồi quy JS/runtime tổng208checks: partner20, skill-award20, skill15, secondary11, team12, level13, direct8, self11, EXP8, distribution8, contribution8, resources7, damage8, resistance5, hit4, action14, owner11 và workerd/D1/DO admission25. Runtime25 kiểm admission/restart; không phải positive combat/reward test.
- Python self5/36000, secondary4/169133, skill3/22500 đạt; cộng partner4/18600 thành16tests/246233oraclecases. Các nguồn/hash cũ vẫn khớp sau thêm helper.
- Review JS độc lập duyệt latest detached identity fix; reviewer trước đó đối chiếu thêm60000BigInt math cases. Review Python độc lập chạy18000+600và duyệt oracle; reviewer không chạy native extraction ở lượt cuối, root đã chạy source `--check` và source guards thành công.
- Môi trường giới hạn mới ban đầu từ chối đọc server1 ở source tests. Chạy lại bằng quyền đọc được duyệt: toàn source tests đạt; không sửa nguồn/permissions/server. Log cuối `current-b21-*` ghi kết quả thực sự, không coi lỗi quyền là green.

Chạy lại từ root worktree:

```powershell
node --import ./backend/test/register.mjs backend/test/pve-native-partner-exp.mjs
python backend/test/native-pve-partner-exp.py
python tools/audit/native_pve_partner_exp.py --server 'E:/ALL JX/NEWEST/server clone/server1' --check
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

Source tests cần quyền đọc server1/ELF; không thay bằng artifact-only khi kiểm native provenance. JS oracle bridge chỉ là test adapter, không production entrypoint.

## Bàn giao tiếp

E09 probe vẫn OPEN: zone19/template11/hero30 không spawned actor/hit evidence vẫn nhận195EXP+118lượng; zone319/template588/hero200 không tái hiện. Exit0 của probe là xác nhận trạng thái lỗi, không phải đạt chống fake kill. Không tuyên bố online hoàn hảo hoặc đóng E09.

Tiếp theo cần ghép full AddSelfExp/partner/skill/DirectAddExp/LevelUp trên cùng owned draft, có đầy đủ callback definitions/effects/scripts/runtime settings và explicit ACK dispatcher; tránh các Flow tự clone làm rơi cập nhật như B20 đã chỉ ra. Sau đó nối nguồn death từ committed HP vào một atomic action/death receipt cùng EXP/money/item/task changes và CID/map/team/generation/revision guards. Callback chuẩn bị effects/outbox, delivery chỉ sau commit.

Các gate còn nguyên trong full plan: attack/skill/resource/range/LOS/AI/world/lifecycle/death/revive authority, full drop/loot/quest/room/boss integration, client canonical reconciliation và browser positive gameplay/reconnect/lost ACK/replay tests. Không bỏ legacy reward path hoặc bật preview trước khi full positive path chứng minh được. Không production deploy trong phase này; goal active.
