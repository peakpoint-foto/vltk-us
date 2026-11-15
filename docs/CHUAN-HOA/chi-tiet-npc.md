# Chi tiết mảng 7 — NPC và đối thoại

Sinh bởi `tools/chuan-hoa/npc.mjs` ngày 2026-11-13. Đối chiếu endpoint, menu, toạ độ, NPC câm: xem `docs/DOI-CHIEU-NOI-DUNG.md` (`tools/doi-chieu.mjs`, chạy lại ngày 2026-11-13: P0 0 · P1 0 · P2 25 · P3 15 — không đổi).

## 1. Dòng thoại (so 100% 86 script trong `npcdialog.json`)

Tệp script có ở máy chủ: 86/86. Dòng thoại/lựa chọn (≥ 6 ký tự) tìm thấy nguyên văn trong script máy chủ (đổi TCVN3 → Unicode): **103/456 (22.6%)**.

| Script | Kết quả | Ví dụ dòng không thấy |
|---|---|---|
| \script\两湖区\巴陵县\npc\巴陵县_长江码头船夫对话.lua | 0/2 dòng có trong script máy chủ | Thuyền phu: Bến sông mênh mông sóng nước, thuyền ta đưa đón  · Kết thúc đối thoại |
| \script\两湖区\巴陵县\npc\巴陵县武师.lua | 0/10 dòng có trong script máy chủ | <#><link=image[0,13]:\spr\npcres\passerby\passerby097\passer · Ta đang làm nhiệm vụ Sơ nhập, đến tìm người xin giúp đỡ! |
| \script\两湖区\巴陵县\npc\巴陵县_铁匠对话.lua | 1/14 dòng có trong script máy chủ | Giao dịch · Vật phẩm đúc |
| \script\两湖区\巴陵县\npc\巴陵县_路人10商人对话.lua | 1/14 dòng có trong script máy chủ | Ta có 1 rương thần kỳ, không những giữ được nhiều vật mà còn · Để ta xem thử  |
| \script\global\seasonnpc.lua | 7/11 dòng có trong script máy chủ |  Vị nàyCông tử xem ra đã bôn ba giang hồ được một thời gian  · Ta muốn biết khảo nghiệm của ngươi nói có nội dung ra sao |
| \script\global\路人_礼官.lua | 2/12 dòng có trong script máy chủ | <link=image[0,13]:\spr\npcres\passerby\passerby181\passerby1 · Tìm hiểu hoạt động 'Huy hoàng' |
| \script\两湖区\巴陵县\npc\巴陵县_药店老板对话.lua | 4/5 dòng có trong script máy chủ | Lúc bị thương nhớ uống thuốc, phòng bệnh hơn chữa bệnh. |
| \script\两湖区\巴陵县\npc\巴陵县_驿站车夫对话.lua | 1/8 dòng có trong script máy chủ | Những nơi đã đi qua · Những thành thị đã đi qua |
| \script\中原北区\汴京\汴京\npc\汴京_码头船夫1对话.lua | 0/2 dòng có trong script máy chủ | Thuyền phu: Bến sông mênh mông sóng nước, thuyền ta đưa đón  · Kết thúc đối thoại |
| \script\中原北区\汴京\汴京\npc\汴京_码头船夫2对话.lua | 0/2 dòng có trong script máy chủ | Thuyền phu: Bến sông mênh mông sóng nước, thuyền ta đưa đón  · Kết thúc đối thoại |
| \script\中原北区\汴京\汴京\npc\汴京_码头船夫3对话.lua | 0/2 dòng có trong script máy chủ | Thuyền phu: Bến sông mênh mông sóng nước, thuyền ta đưa đón  · Kết thúc đối thoại |
| \script\中原北区\汴京\汴京\npc\汴京_驿站车夫对话.lua | 1/10 dòng có trong script máy chủ | Những nơi đã đi qua · Những thành thị đã đi qua |
| \script\中原北区\汴京\汴京\npc\汴京_驿站驿官对话.lua | 0/203 dòng có trong script máy chủ | Đã lâu ta không màng đến chuyện trên giang hồ, thời cuộc lúc · Ta muốn vì triều đình góp chút sức lực. |
| \script\global\算命先生.lua | 3/4 dòng có trong script máy chủ | lại một người không có tiền nữa, làm phí mất nửa ngày trời |
| \script\中原北区\汴京\汴京\npc\职能_衙役.lua | 0/9 dòng có trong script máy chủ | Quốc có quốc pháp. Gia có gia quy!  Người hai tay dính đầy m · Ta đến đầu thú  |
| \script\中原北区\汴京\汴京\npc\汴京_铁匠1对话.lua | 1/16 dòng có trong script máy chủ | Giao dịch · Vật phẩm đúc |
| \script\中原北区\汴京\汴京\npc\职能_药贩子.lua | 0/1 dòng có trong script máy chủ | <#>ở đây toàn kỳ trân dị bảo, khách quan cứ lựa chọn thoải m |
| \script\中原北区\汴京\汴京\npc\汴京_铁匠2对话.lua | 1/16 dòng có trong script máy chủ | Giao dịch · Vật phẩm đúc |
| \script\Global\seasonnpc.lua | 7/11 dòng có trong script máy chủ |  Vị nàyCông tử xem ra đã bôn ba giang hồ được một thời gian  · Ta muốn biết khảo nghiệm của ngươi nói có nội dung ra sao |
| \script\中原北区\汴京\汴京\npc\汴京_杂货店老板对话.lua | 1/3 dòng có trong script máy chủ | Giao dịch · Không giao dịch |
| \script\中原北区\汴京\汴京\npc\汴京_赌场老板对话.lua | 0/7 dòng có trong script máy chủ | Xin Chào! Ta Mở Sòng Bạc Đã Nhiều Năm Rồi, Không Biết
Có Bao · Ta Muốn Chơi Bầu Cua |
| \script\中原北区\汴京\汴京\npc\汴京_乞丐.lua | 4/5 dòng có trong script máy chủ | Cho ngươi 100ngân lượng. |
| \script\中原北区\汴京\汴京\npc\汴京_城门卫兵3对话.lua | 0/1 dòng có trong script máy chủ | <#> Vệ binh Thành môn<#>: Thành đô Hoa lệ Lâm An này sớm muộ |
| \script\中原北区\汴京\汴京\npc\汴京_城门卫兵1对话.lua | 0/1 dòng có trong script máy chủ | <#> Vệ binh Thành môn<#>: ngươi mắt lắm la lắm loét! Có pahỉ |
| \script\中原北区\汴京\汴京\npc\汴京_城门卫兵2对话.lua | 0/1 dòng có trong script máy chủ | <#> Vệ binh Thành môn<#>: Thương ty có lệnh! Phát hiện gian  |
| \script\global\路人_武林盟传人.lua | 0/5 dòng có trong script máy chủ | Võ Lâm Truyền Nhân: Thời thế loạn lạc, chư vị nên giữ đạo ch · Ta muốn hỏi về phúc duyên |
| \script\global\特殊用地\宋金报名点\npc\jin_signup.lua | 0/5 dòng có trong script máy chủ | Mộ Binh Quan: Đội quân của ta vẫn chưa xuất phát! Hãy tạm ng · Chiến trường cần cấp bao nhiêu? |
| \script\global\特殊用地\宋金报名点\npc\song_signup.lua | 0/5 dòng có trong script máy chủ | Mộ Binh Quan: Đội quân của ta vẫn chưa xuất phát! Hãy tạm ng · Chiến trường cần cấp bao nhiêu? |
| \script\global\特殊用地\宋金报名点\npc\jin_shop.lua | 1/2 dòng có trong script máy chủ | Kết thúc |
| \script\global\特殊用地\宋金报名点\npc\song_shop.lua | 1/2 dòng có trong script máy chủ | Kết thúc |

## 2. NPC theo bản đồ (`mapnpcs.json`)

`mapnpcs.json` ghi nguồn `máy chủ jxser_8.1_vinh trong 1ClickVMFull (.vmdk, chỉ đọc)` (bản máy chủ khác với `server clone`). NPC: 143; có script: 143; script tồn tại trong `server clone\server1`: **142/143 (99.3%)**.

| Bản đồ | Tên | NPC | Script không có ở máy chủ |
|---|---|---|---|
| 37 | Biện Kinh | Chủ tiền trang | s1:tien-trang |

**Chưa kiểm chứng:** toạ độ NPC của bản máy chủ hiện tại (nằm trong `maps.pak` — không giải nén được, xem mảng 4).
