# tools/giai-ma-map

Công cụ đọc dữ liệu game gốc (Python 3, cần numpy + Pillow chỉ cho `spr.py`). Tất cả chỉ ĐỌC, không sửa tệp game.

| Tệp | Việc |
|---|---|
| `ucl.py` | giải nén UCL NRV2B (kiểu nén của pak) |
| `pak.py` | đọc `*.pak` (server và client): `Pak(path).read("\\maps\\...")`; hàm `fid()` = mã băm tên tệp |
| `gamefs.py` | gộp mọi pak trong `Client_VLTK/data` (biến môi trường `JX_CLIENT_DATA` để đổi chỗ) |
| `spr.py` | đọc `.spr` -> khung RGBA (numpy) |
| `quet-npc-server.py` | trích NPC có script từ `region_s.dat` trong `server1/pak/maps.pak` |
| `trich-npc-lua.py` | trích NPC do Lua sinh từ `script/global/autoexec.lua` -> JSON |
| `region_c.py` | phân tích `*_region_c.dat`: lưới, bảng sprite, vật thể |
| `dung-ban-do-tam.py` | dựng bản đồ tạm theo định dạng `full/<id>/` (nền gần đúng + vật thể đúng chỗ, không có lưới vật cản) |
| `doc-region-c.py` | in cấu trúc một `*_region_c.dat` của client |

Định dạng và phần chưa giải: xem `docs/SPEC-TONG-HOP-VLTK.md` mục G. Chạy ví dụ:

    python3 trich-npc-lua.py "E:/ALL JX/NEWEST/server clone/server1/script" npc-lua.json
    python3 doc-region-c.py "\\maps\\两湖区\\巴陵县\\v_099\\097_region_c.dat"
