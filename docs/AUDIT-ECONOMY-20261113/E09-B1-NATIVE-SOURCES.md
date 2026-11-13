# E09/B1 — nguồn world và NPC đặt sẵn của server1

Nhánh `audit/online-economy-replay`, baseline `ccb5d52`, checkpoint test `23f751e`. Đây là phase bằng chứng/dữ liệu cho world chung; chưa thay gameplay, chưa đóng E09, không deploy hoặc chạy server native.

## Phát hiện làm thay đổi hướng triển khai

Đàn16 con ngẫu nhiên gắn từng nhân vật ở preview A không phải dữ liệu đặt quái native. `maps.pak` của server1 chứa828 bản ghi NPC ở Kiếm Các Tây Nam19:284 mẫu11,544 mẫu12; chỉ68 nằm trong viewport web hiện tại (17/51). Cần tách quyền sở hữu actor của world khỏi admission/session của từng CID. Không dùng việc vào lại nhân vật để sinh lại một đàn riêng rồi coi là chuẩn server1.

Lớp `qc-storage.js` hiện tại đã lưu actor/queue thưởng bền trước khi phát ra ngoài. Các test QC/SN/MCV/shared-budget hiện có đã chạy đạt trong phase này; đây là nền cần đánh giá/tái sử dụng khi nối world native. Những nhận xét RAM-only trong báo cáo lịch sử không đại diện cho mọi code path hiện tại.

## Bằng chứng engine đọc trực tiếp, offline

ELF `jx_linux_y`: SHA256 `0d819ed0b8f96a7e471ce1ef6d05a4513d7b2a31145abced76443105d230d900`, x86 32-bit little-endian. Compiler từ chối binary khác profile này; không thực thi hoặc attach game server.

`assets/data/pve-native/engine.json` lưu disassembly, hash từng hàm, target call/jump và các offset DWARF:

- `KRegion::LoadServerNpc` tại0x080f91e0 đọc header12 byte, mỗi record60 byte, rồi script theo độ dài u16 tại+58. Record không có script vẫn là NPC; dò chuỗi `\\script\\` làm mất quái thường. Offset section của `_region_s.dat` tính từ sau bảng52 byte.
- `KSubWorld::Activate` gọi `KNpc::Activate` tại0x0810bba0; lệnh trước đó lấy NPC theo index từ global `Npc`, stride0x1924, khớp DWARF kích thước KNpc6436.
- DWARF `KNpc.m_SubWorldIndex` tại0x1170; loader region gọi global `NpcSet::Add(worldIndex, record, ...)`. Đây là cơ sở cho mô hình NPC thuộc subworld, không phải một đàn mới theo CID. Chưa suy rộng thành đã chứng minh tất cả quy tắc instance/region unload.
- `KNpc.m_ReviveFrame` tại0x1804; `DoRevive` có nhánh chép trường này vào bộ đếm frame tổng tại0x21c, tối thiểu1. `WaitForFrame` tăng counter0x220 theo từng lần gọi; `OnRevive` kiểm counter rồi nhảy tới `Revive`.

Hai mẫu11/12 của case19 có Kind0, ReviveFrame85 trong `settings/npcs.txt`. Giữ đơn vị frame; chưa đổi ra giây hoặc tuyên bố deadline hồi sinh đầy đủ trước khi kiểm clock, corpse/remove và region activation. Ô ReviveFrame trống ở dữ liệu khác được giữ `null`, không đoán giá trị mặc định. Tên native giữ byte hex để tránh gán sai mã tiếng Việt.

## Catalog và tính toàn vẹn

Đã trích37 vùng field có dữ liệu hình học/profile trong nguồn web:23.756 bản ghi NPC từ archive. Đây là số bản ghi đặt sẵn đã đọc, chưa bao gồm NPC sinh bằng script/override và không phải tổng mọi NPC đang sống của server.

- 36 vùng có region native được tìm thấy. Vùng342 không có region khớp trong archive theo mapping hiện tại, được đánh dấu `missing-native-regions`;0 record ở đây không chứng minh world trống.
- Mỗi zone asset giữ tọa độ native đầy đủ, level/series/record_kind thô, script,60 byte record, header section/NPC chưa rõ nghĩa, hash từng region, template Kind/ReviveFrame và phép chiếu viewport. Không bỏ record ngoài viewport hoặc tự dời vị trí cho vừa lưới web.
- Manifest giữ hash map/profile, archive, npcs.txt và ELF. PAK hash `d703f53cdac559a970b7b8d9274baf786983aa95729ab769a77a7ecd8474f563`. Native input được đọc, hash lại và xác nhận không đổi.
- Reader kiểm header/index/payload, trùng ID, khoảng chồng lấn, giới hạn giải nén, số record/script và EOF. Không nhận output NRV2B thiếu end marker hoặc sai kích thước. Header chưa hiểu được giữ nguyên byte; không gán ý nghĩa theo phỏng đoán.
- Backend catalog chỉ thêm `nativeSpawns` gồm đường dẫn cố định, hash, kích thước, count và trạng thái nguồn. Compiler kiểm nguồn/hình dạng/count/hash asset trước khi ghi. Dữ liệu23.756 NPC nằm ở asset theo vùng, không nhúng toàn bộ vào bundle Worker. Tổng zone JSON11.501.944 byte, lớn nhất1.036.519 byte.

## Kiểm chứng

Lệnh từ worktree:

```
python backend/test/native-pve-catalog.py
python tools/audit/native_pve_catalog.py --server-dir "E:/ALL JX/NEWEST/server clone/server1" --check
node tools/build-pve-catalog.mjs --check
node --import ./backend/test/register.mjs backend/test/pve-native-binding.mjs
```

- Python17/17: raw/NRV2B/PAK, record có/không script, offset/header, malformed/truncated/overlap, binary chưa audit và giá trị chưa biết. Mẫu nén thật270 byte được giải độc lập thành2234 byte, hash chuẩn và2 NPC; có back-reference, không phải chỉ thử decoder lỗi.
- Full corpus compile và `--check` đạt, tái tạo đúng byte;37 backend refs khớp asset và engine evidence.
- Hồi quy admission19/19, Worker/D1 restart12/12, QC authority/combat, SN/MCV storage và shared combat budget đạt.
- Python reviewer tìm ra thiếu test nén thành công, thiếu bounds payload, whole-file hashing, chưa ghim ELF và thiếu header evidence. Đã thêm RED tương ứng/sửa; reviewer chạy17/17 và duyệt source. JS reviewer chạy --check,37 refs,19 admission và không tìm thấy finding actionable.
- Toolchain kiểm tại chỗ: Python3.12.10, Capstone5.0.7, pyelftools0.33. Đây là parser/disassembler; không chạy game binary. Không sửa server1.

## Gate tiếp theo vẫn mở

Nối nguồn này với actor state chung theo world/instance, admission riêng theo CID, giữ HP/lifecycle khi người chơi ra/vào; kiểm clock/respawn/corpse/level/series/gold và native region loading; xử lý nguồn thiếu342, loose-file/PAK override và NPC động. Sau đó mới admit action có sequence, tính HP/death trên server, phát thưởng/quest/ground nguyên tử và chuyển client.

E09 vẫn OPEN: probe cuối phase đường legacy map19/template11/cấp30 không actor/hit vẫn nhận195EXP+118lượng. Catalog nguồn không chặn exploit đó. Không coi các test xanh của parser/admission là chứng nhận online/combat/economy hoàn chỉnh.
