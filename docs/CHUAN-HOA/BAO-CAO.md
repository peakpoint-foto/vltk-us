# Báo cáo đo và chuẩn hoá client web theo máy chủ PC

Ngày 11/11/2026. Nguồn chuẩn: `server clone\server1` (gói Ver3.3 thử nghiệm). Mọi số liệu do công cụ trong `tools\chuan-hoa\` sinh ra (chạy lại: `node tools/chuan-hoa/tat-ca.mjs`). Bảng đối chiếu đầy đủ: `chi-tiet-*.md` cùng thư mục; số tóm tắt: `tom-tat.json`.

Công cụ chính là trình chạy Lua nhỏ (`tools/chuan-hoa/lua.mjs`, không cài gói). Nó chạy thẳng `script\npclevelscript\*.lua`, `script\skill\*.lua` và `faction_def.lua` của máy chủ, nên chỉ số quái và chiêu được so với giá trị máy chủ tính ra thật, không phải bản chép tay.

## 1. Bảng điểm

Điểm = độ phủ × độ chính xác. Cột P0–P3 là số lệch **còn lại** sau khi sửa.

| # | Mảng | Cỡ mẫu / cách so | Phủ | Chính xác | Điểm (trước → sau) | P0 | P1 | P2 | P3 | Đạt ngưỡng? |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Chiến đấu & chỉ số | 100% `level_add`, 10 `newplayerini`, `BaseValue`; 25 ca hệ × cấp × vũ khí | 100% | 100% (173/173) | 100% → 100% | 0 | 0 | 1 | 0 | Đạt phần dữ liệu. Công thức engine chưa kiểm chứng |
| 2 | Kỹ năng & môn phái | 100% 301 chiêu × cột tĩnh + dữ liệu từng cấp (chạy LvlSetScript); mốc chiêu 10 phái | 100% | 99,7% (7.404 phép so) | 87,1% → **99,7%** | 0 | 0 | 1 | 0 | Đạt (còn 4 dòng trùng tên của chiêu 712) |
| 3 | Kinh nghiệm & cấp | 100% 200 cấp + phạt chết | 100% | 100% | 100% → 100% | 0 | 0 | 1 | 0 | Đạt (nhịp EXP/quái là lệch có chủ đích) |
| 4 | Quái & bộ sinh quái | 100% 339 mẫu × 5 hệ × 200 cấp (4,38 triệu phép so) | 100% mẫu; vị trí sinh: chưa đo | Bãi luyện **100%** (78 mẫu, trước 95,5%); mọi mẫu **83,0%** (trước 82,2%) | 95,5% → **100%** (bãi luyện) | 0 | 0 | 2 | 0 | Đạt cho bãi luyện + trùm/sự kiện |
| 5 | Rơi đồ | 100% 42 bãi × quái × món ms/qk; mô phỏng 100.000 con × 10 mức cấp | 100% | 100% | 0,7% → **100%** | 0 | 0 | 0 | 0 | Đạt (506/506 cặp khớp bảng PC) |
| 6 | Vật phẩm & cửa hàng | 100% 721 trang bị, 15 thuốc, 4 cửa hàng (68 hàng PC) | 92,6% | 94,8% trang bị; 100% thuốc | 87,8% (không đổi) | 0 | 1 | 4 | 1 | Chưa |
| 7 | NPC & thoại | 81 script thoại (437 dòng), 143 NPC bản đồ; `doi-chieu.mjs` | 99,3% | 23,1% nguyên văn | 22,9% | 0 | 0 | 2 | 1 | Chưa. Đề nghị đổi ngưỡng, xem §6-E |
| 8 | Nhiệm vụ | tồn kho 8 hệ thống | 25% | — | 25% | 0 | 0 | 3 | 2 | Chưa (mảng phụ) |
| 9 | Hoạt động đặc biệt | tồn kho 14 hoạt động | 64,3% | chưa đo từng hằng số | — | 0 | 0 | 3 | 2 | Chưa đo đủ |
| 10 | Bản đồ & di chuyển | 100% 239 điểm hồi sinh; tồn kho | 66,7% | 100% hồi sinh | 66,7% | 0 | 0 | 1 | 1 | Chưa (lưới vật cản) |
| 11 | Kinh tế & hệ thống phụ | tồn kho 7 mục | 21,4% | — | 21,4% | 0 | 1 | 2 | 1 | Chưa |

**Điểm tổng.** Trung bình 8 mảng lõi (1–7, 9; mảng 4 tính bãi luyện, mảng 9 tính theo phủ): **84,3%** (trước khi sửa ≈ 69,8%). Trung bình cả 11 mảng: **71,6%**. Sau khi áp các quyết định: **0 P0**, còn **1 P1** — kinh tế phụ (mảng 11) — cùng các P2 đã liệt kê ở §5. Mảng 5 (rơi đồ) nay **100%**: 506/506 cặp bãi–quái–món khớp bảng PC, tiền và trang bị rơi theo bảng PC.

## 2. Các lệch nghiêm trọng nhất (có bằng chứng)

1. **P0 — Quái không rơi tiền (ĐÃ SỬA vòng 6, quyết định A).** `backend/src/api/nhip.js` trước đây chỉ tung món ms/qk trong `drops.json` và không cộng `hero.gold`. Nay mỗi lượt Treasure có 4% rơi tiền = cấp quái × 50 × ngẫu nhiên 0,5–1,5 (`GH.roi` trong `gioihan.js`), cộng vào `hero.gold` và ghi `so_nhip.vang` để đo. **Trang bị (Genre 0) cũng đã có (vòng 6b)** — xem mục 11. Máy chủ PC, ví dụ `settings\droprate\npcdroprate90.ini`: `[Main] RandRange=3000000, MoneyRate=4, MoneyScale=50, MagicRate=1`, 57 dòng, trong đó trang bị Genre 0 có tổng RandRate 18.200. Mô phỏng 100.000 con ở Sa Mạc 1 (cấp 90–100, 3 lượt/con): PC ra trang bị ở 1,954% số con — web nay 1,99% (cùng công thức).
2. **P0 — Món rơi không hiện trong túi (đã sửa).** Máy chủ web ghi `k: "srv:<số>"`. `src/game/itemdb.js` chỉ tra được khoá `srv:` qua `window.__p1items`, mà biến này chỉ có ở chế độ máy chủ PC. Nay `backend/src/tui.js` ghi khoá kho đồ của client (`ms:196`, `qk:238`), mỗi món có `u` riêng từ 1.000.000. Client tra món `srv:` cũ theo `ms:` rồi `qk:`.
3. **P1 — Tỉ lệ rơi món ms sai và bỏ qua số lượt Treasure (đã sửa).** Hoa Sơn (bãi 2), mẫu 11: Mật đồ thần bí PC 0,606%/con, web 1,515%; Thần bí đồ chí PC 5,0%, web 3,03%. Đã sinh lại `drops.json` từ `maplist.ini` + `droprate\*.ini` + cột `Treasure`: 316 dòng món, khớp 100% với món mà client có định nghĩa.
4. **P1 — 26 mẫu quái ở bãi cấp 70–180 ít máu và EXP hơn PC 30–47% (đã sửa).** `npcs.txt` dòng 588 (Bôn Lôi, Lâm Du Quan) có `newnpc.lua` với `LifeParam1=18000`, `ExpParam1=1200`; web ghi 12.600 / 840. Lệch tương tự ở Trường Bạch (590–601), Mạc Cao Quật (703–706), Phong Lăng Độ (707–708), Mạc Bắc/Kim Sơn đảo (709–713, EXP PC 6000, web 1 hoặc 1000). Đã sinh lại `mobstats.json` cho 78 mẫu bãi luyện.
5. **P1 — 520 bảng dữ liệu theo cấp của chiêu lệch máy chủ (đã sửa).** Ví dụ: Hàng Long Bất Vũ `physicsenhance_p` cấp 2: PC 68 / web 80. Kim Cang Phục Ma `addskilldamage3`: PC cộng cho chiêu 1056 (150), web cộng cho chiêu 11. Đoạn Hồn Thích `stun_p`: PC 5 khung / web 7. Tầm Tiểu Lý Phi Đao: PC 350 / web 480. `WaitTime` của 14 chiêu 150: PC 2–5 / web 0. Sau khi sinh lại, dữ liệu theo cấp khớp 99,8%; phần còn lại là chiêu 712 có 4 dòng `skill_appendskill` trùng tên, cấu trúc `lv` của web chỉ giữ được 1 dòng.
6. **P1 — MaxLevel chiêu 150 (ĐÃ SỬA vòng 6, quyết định B).** `skills.txt` 1055–1081, 1114: `MaxLevel=20`; web 27 (1110: 26). Nay 33 chiêu đã hạ về 20 theo PC (`ky-nang.mjs --sinh --max-pc`); `rules.hamChieu` tự hạ chiêu nhân vật đang trên 20 và trả lại điểm.
7. **P1 — Chỉ số trùm/quái sự kiện (ĐÃ SỬA một phần vòng 6, quyết định C).** Tiểu boss Vượt ải 1026–1037 và quái Thuyền rồng 1007–1018 nay theo PC (24 mẫu, `quai.mjs --sinh --pham-vi=hoat-dong`): máu Vượt ải 600.000 → 40.000, Thuyền rồng 50.000–80.000 → 12.000–20.000. **Giữ theo web:** Trương Tông Chính (511: PC 20.000.000 / web 2.200.000) và Boss Sát thủ (761…: AR PC 0 / web 500) vì web chơi đơn.
8. **P1 — Bán đồ cho NPC cố định 20 lượng (chưa sửa).** `backend/src/api/do.js` `act=ban`: `hero.gold + 20` cho mọi món. PC định giá theo cột giá của `settings\item\*.txt`; tỉ lệ thu lại nằm trong engine, chưa kiểm chứng.
9. **P2 — EXP cấp thấp chậm hơn PC.** Cấp 1: PC cần 2 quái cùng cấp, web 162. Cấp 10: 128 / 270. Từ khoảng cấp 30 trở lên web nhanh hơn (cấp 90: 16.170 / 1.230).
10. **P2 — Thoại NPC lấy từ bản máy chủ khác.** `mapnpcs.json` ghi nguồn `jxser_8.1_vinh`. Chỉ 101/437 dòng thoại khớp nguyên văn với script và `stringresource.txt` của bản hiện tại. Ví dụ `巴陵县_路人10商人对话.lua`: PC (câu 11256) "Cái rương này được làm từ san hô dưới biển sâu…", web "Ta có 1 rương thần kỳ…".

## 3. Lệch có chủ đích (không sửa về PC)

| Lệch | Mức chênh đo được |
|---|---|
| Nhịp lên cấp: web bỏ EXP của quái, 1 quái = 1/(150 + 12×cấp) thanh EXP (`gioihan.js GH.exp`) | Từ cấp 1 lên 90: PC ≈ 205.991 quái cùng cấp, web 61.410 (nhanh hơn 3,4 lần). Cấp 90: PC 16.170 quái/cấp, web 1.230. Cấp 1–30 web chậm hơn (xem lệch số 9) |
| Chống gian lận `gioihan.js` (ngân sách kill/nhịp, kẹp cấp theo thời gian, giới hạn sát thương phòng) | PC không có |
| Tống Kim: bot máy chủ theo phái, điểm phe tăng theo thời gian (1×→3×) | PC: `POINT_TK=200`/lần hạ, 6 bậc quân hàm (`battlehead.lua` tbRANKNAME), thưởng theo ngưỡng điểm 1000/3000 (`battles_award_head.lua`). Chưa so từng hằng số |
| Viêm Đế theo tổ đội, thưởng theo tiến độ | — |
| Đi xe miễn phí tới mọi thành/bãi đủ cấp | PC `station.lua` cũng tắt PrePay, nên miễn phí giống web |
| Khoảng cách ×0,75 (`rules.js SCALE`) | Chỉ là tỉ lệ hiển thị |

## 4. Đã sửa

| Tệp | Trước → sau | Bằng chứng |
|---|---|---|
| `assets/data/mobstats.json` (sinh bởi `quai.mjs --sinh`, bản cũ `.bak_chuanhoa`) | 26 mẫu bãi luyện theo client → theo `npcs.txt` máy chủ; bãi luyện 95,5% → 100% | `chi-tiet-quai.md`; test `chuanhoa.mjs` (mẫu 588: máu 18.000, EXP 1.200) |
| `backend/src/drops.json` (`roi.mjs --sinh`) | tỉ lệ mỗi lượt, khoá số → tỉ lệ mỗi con (gồm Treasure), khoá `ms:`/`qk:`; phủ 0,7% → 62,5%, chính xác 100% | `chi-tiet-roi.md`; test `chuanhoa.mjs` |
| `backend/src/tui.js` (mới), `api/nhip.js`, `api/ruongtb.js` (bản cũ `.bak_chuanhoa`) | món rơi ghi `srv:<số>` (client không tra được), `u` = mã vật phẩm (dễ trùng) → khoá kho đồ client, `u` riêng | test `chuanhoa.mjs` (4 kiểm tra) |
| `src/game/itemdb.js` (bản cũ `.bak_chuanhoa`) | khoá `srv:` cũ không hiện → tra `ms:`/`qk:` | `node --input-type=module --check`; **cần thử trên trình duyệt** |
| `assets/web/skill/skills.json` (`ky-nang.mjs --sinh --max-pc`) | 520 bảng theo cấp + 45 trường tĩnh (ReqLevel/WaitTime/AttackRadius/IsMelee) theo máy chủ; **33 MaxLevel hạ theo PC** (1055–1081, 1110, 1114: 27/26 → 20); giữ tên | `chi-tiet-ky-nang.md`: 91,4% → **99,7%**; test `chuanhoa.mjs` (1055/1063/1081/1110/1114 = 20) |
| `assets/data/mobstats.json` — lượt 2 (`quai.mjs --sinh --pham-vi=hoat-dong`) | 24 mẫu trùm/sự kiện theo PC: Vượt ải 1026–1037 (máu 600.000 → 40.000), Thuyền rồng 1007–1018 (50–80k → 12–20k); mọi mẫu 82,2% → **83,0%** | `chi-tiet-quai.md`; mẫu lệch 192 → 168 |
| `backend/src/gioihan.js` (`GH.roi`), `api/nhip.js`, `solieu.js`, `schema.js` | **Tiền rơi từ quái** (quyết định A): mỗi lượt Treasure 4% → cấp quái × 50 × ngẫu nhiên 0,5–1,5, cộng `hero.gold`, ghi `so_nhip.vang` (cột thêm tự động bằng ALTER trong `schema.js`) | test `chuanhoa.mjs` ("tiền rơi…": cấp 15 → +375 vàng/nhịp); `roi.mjs` báo `webCoTienTuQuai=1` |
| `backend/src/trangbi.js` (mới), `drops-tb.json`, `tb-index.json`, `tui.js` (`themMonRieng`), `api/nhip.js` | **Trang bị (Genre 0) rơi từ quái** (vòng 6b): tỉ lệ mỗi con theo bảng PC; món chọn theo `do-goc.json`, dòng xanh gieo theo `dong-xanh.json` | test `chuanhoa.mjs` ("trang bị: tỉ lệ khớp bảng PC…", "nhịp: quái rơi trang bị…"); `roi.mjs` báo `webCoTrangBiTuQuai=1` |
| `assets/web/skill/skills.json` (`ky-nang.mjs --sinh`) | **Thêm 10 chiêu "tiến giai" 1220–1229** (faction_def.lua `nJinjieSkillID`): 291 → **301 chiêu**, gắn vào `factions[].books["150"]` của đúng phái (id phái 0…9) | `chi-tiet-ky-nang.md`: khớp 99,7%, phái 100%; production: `books[150]` phái 0 = `1055,1056,1057,1220` |
| `assets/data/thuoc.json`, `src/game/world.js`, `windows.js`, `itemtip.js` | **Potion 16 (Tam Hoa Tán) hồi thể lực**: `st: [50, 20]` = 1000 điểm thể lực như PC (`stamina_v=50`, giới thiệu "hồi 1000 thể lực"); `world.drink` + vòng hồi thêm `potSt`; tooltip hiện "thể lực"; cửa hàng 39 thêm món (15 → 16) | test `chuanhoa.mjs` ("thuoc.json: potion:16…"); production: `potion:16 {"st":[50,20]}` trong `thuoc.json`, `shops[39]` 16 món, `world.js` có `potSt` |
| `backend/src/dangnhap.js`, `api/thuongdn.js` (vòng 6g) | **Thưởng đăng nhập 42 ngày** — ⚠ **số web tự chọn**, không phải PC: `script/event/prize/ui.lua` chỉ là giao thức UI client, `script/global/login.lua` và `settings/` không có bảng thưởng đăng nhập (phần thưởng 42 ngày nằm trong engine, protocol `LoginPrize`). `XU` 20→225 xu, `PHI_TIEP` 5 đổi một chỗ trong `dangnhap.js` | test `thuongdn.mjs` (6 kiểm tra); production: xem/nhận 200, nhận lặp 409 |
| `assets/data/ky-tran-cac.json` (`mon-thieu.mjs --sinh`), `backend/src/drops.json` (`roi.mjs --sinh`) | **16 mã món trước đây client chưa có định nghĩa** (ms:147–154, ms:197/198/392/1499/5118–5126, qk:417 Tiền Đồng): thêm tên + giới thiệu + icon (giải .spr bằng `src/jx/spr.js`, tạm dùng icon có sẵn khi client thiếu .spr); `drops.json` 316 → **506 dòng món** | `roi.mjs`: **khớp 100%, thieuWeb 0** (trước 62,5% / 190); test `chuanhoa.mjs` ("16 mã món…"); production: 20 kill ở Hoa Sơn rơi `ms:392` ×5 |
| `assets/data/do-goc.json` (`do-goc.mjs --sinh`) | **Yêu cầu + sát thương trang bị theo tệp PC**: 89 món sửa `req` (Thân pháp/Sức mạnh/Cấp), 10 món sửa `dmg`, 10 món sửa `arPct` (Triền thủ 61: Thân pháp 25, sát thương 1–1, −30% AR; ngựa cấp 10 thay vì 20–25) | test `chuanhoa.mjs` ("do-goc.json: yêu cầu + sát thương…"); production `/assets/data/do-goc.json` khớp |
| `assets/data/npcdialog.json` (`npc-cam.mjs --sinh`) | **5 NPC câm nay có hội thoại**: Võ Lâm Truyền Nhân (Biện Kinh) + Kim/Tống Mộ binh quan + Kim/Tống Quân Nhu quan (điểm báo danh Tống Kim); lời lấy từ `路人_武林盟传人.lua`, `battlejoin.lua`, `jin/song_shop.lua` | test `chuanhoa.mjs` ("npcdialog.json: 5 NPC…"); production: 81 → **86** script, cả 5 trả node `say` |
| `assets/data/monsters.json` (`quai.mjs --sinh`) | **Võ công quái + tầm nhìn** theo `npcs.txt`: 22 mẫu đổi `sk` (Skill1..4), 338 mẫu có `nhin` = VisionRadius; mẫu còn lại giữ bản client vì mã chiêu chưa có trong `skills.json`/`skill-icons.json` | test `chuanhoa.mjs` ("monsters.json: võ công quái…": 588 = 153×4, 1026 = 339/302/353/355); production `/assets/data/monsters.json` khớp |
| `backend/src/gia-mon.json` (mới), `api/do.js`, `gioihan.js` (`GH.ban`), `assets/data/do-goc.json` | **Bán đồ cho NPC** (vòng 6c): 20 lượng cố định → giá PC (`settings/item/004` cột giá) × 25%; vá 100 món vũ khí có `price = 0` trong `do-goc.json` (giá = PC/2) | test `chuanhoa.mjs` ("bán đồ cho NPC…"); production: bán `meleeweapon:1` (PC 100) → **+25 lượng** |

## 5. Còn lại, xếp ưu tiên

| Ưu tiên | Việc | Công sức |
|---|---|---|
| P2 | Cửa hàng ngựa 46: web bày 50 con, PC (script `襄阳_马贩子对话.lua`) chỉ gọi `Sale(46)` — **danh sách nằm trong engine, không có trong dữ liệu settings** (`settings/shop` chỉ có `type.txt` 91 byte; 1/7219 script nhắc shop 46) nên "cắt 40 con thừa" chưa kiểm chứng được | M |
| — | **Potion 21/22 (giải độc): không khả thi** — client không có trạng thái trúng độc (`poisonUntil\|poisoned\|biDoc\|giaiDoc` = **0** chỗ trong `src/game/*.js`), `thuoc.json` chỉ hỗ trợ `hp`/`mp`/`st`; các thuộc tính còn lại của 2 món (`poisondamagereduce_v`, `energy_v`, `anti_lightingres_p`) là thuộc tính trang bị, không phải hiệu ứng dùng được. Muốn có phải làm cả hệ trạng thái độc (máy chủ + client) | L |
| P2 | Thoại NPC theo bản máy chủ hiện tại (script + `stringresource.txt`) | L |
| P2 | Nhiệm vụ tân thủ / chính tuyến; thuế sạp 10%; thưởng online; Sát thủ, Phong Lăng Độ (501) | L |
| P3 | Tên 10 trang bị; tên 12 chiêu phụ (con đạn) — phần "giá = 0 cho vũ khí" đã vá bằng `gia-mon.mjs --sua-goc` | S |

## 6. Quyết định (đã chốt 11/11/2026)

- **A. Tiền/trang bị rơi từ quái — làm CẢ HAI ngay (chốt lại 11/11/2026).** Tiền: `GH.roi = { tiLe: 0.04, heSo: 50, bien: 0.5 }` (mỗi lượt 4% → cấp quái × 50 × ngẫu nhiên 0,5–1,5 lượng), ghi `so_nhip.vang`. Trang bị: xem mục 11. Vẫn nên đo một tuần rồi chỉnh hệ số:
  ```powershell
  cd backend
  npx wrangler d1 execute vltk-web --remote --command "SELECT ngay, COUNT(*) nhip, SUM(kill) kill, ROUND(SUM(vang)) vang, ROUND(SUM(vang)/NULLIF(SUM(kill),0)) vang_moi_kill FROM so_nhip GROUP BY ngay ORDER BY ngay"
  ```
  Nếu `vang_moi_kill` quá cao/thấp so với nhịp chi tiêu hiện có (Tống Kim 20–50k, Rương Thần Bí 5–15k, Phú Quý 100/lượt) thì chỉnh `GH.roi.heSo` — một dòng, không phải sửa công thức.
- **B. MaxLevel chiêu 150 — chọn 20 (theo PC).** Đã hạ 33 chiêu; `rules.hamChieu` tự hạ chiêu nhân vật đang trên 20 và trả lại điểm. Không quay lại được trên dữ liệu người chơi — đã sao lưu D1 trước: `BACKUP\vltk-web-20261111-041059.sql`.
- **C. Trùm/sự kiện — theo PC cho Vượt ải + Thuyền rồng, giữ web cho trùm thế giới.** Đã sinh lại 24 mẫu (`--pham-vi=hoat-dong`); Trương Tông Chính và Boss Sát thủ giữ nguyên.
- **D. EXP cấp 1–30 — để nguyên.** Web chậm hơn PC ở cấp 1–30 nhưng nhanh hơn từ ~30; đây là lệch có chủ đích (mục 3), không sửa.
- **E. Ngưỡng mảng 7 — giữ cách chấm hiện tại** (trùng nguyên văn 23,1%) và ghi rõ là mảng phụ: thoại khác văn bản không làm hỏng việc chơi; phần chức năng đã đạt 99,3% (`scriptCoMayChu`).

## 7. Chưa kiểm chứng được

- **Công thức engine** (mã `jx_linux_y`, không có trong settings/script): chính xác/né/tỉ lệ trúng, hệ số chênh cấp khi nhận EXP, cách chia tiền/đồ khi rơi, tỉ lệ bán lại cho NPC, đơn vị của `ExpRate=95`, thứ tự ưu tiên bảng rơi (`NormalDropRate` của bản đồ hay `DropRateFile` của quái — công cụ dùng bản đồ trước).
- **Vị trí/số lượng/hồi sinh quái và toạ độ NPC của PC:** nằm trong `server1\pak\maps.pak` (`*_region_s.dat`, nén cờ `0x20000000`), không giải nén được nếu không có thư viện engine.
- **Lua dùng chung hay riêng từng tệp:** bảng `SKILLS` dựng trước khi hàm `Conic` được định nghĩa, nên với trạng thái riêng từng tệp thì `{20,45,Conic}` thành đường thẳng. Công cụ theo cách này. Nếu dùng chung (`ky-nang.mjs --hoist`), khớp 72,9% thay vì 72,3% trước khi sửa; chênh chỉ vài giá trị.
- **Cần thử trên trình duyệt thật:** (1) giết quái ở Hoa Sơn thấy Mật đồ thần bí / Thần bí đồ chí trong túi, có hình và tên; nhân vật cũ có món `srv:` vẫn hiện tên. (2) Quái Lâm Du Quan, Trường Bạch máu cao hơn (Bôn Lôi 18.000). (3) Tiểu Lý Phi Đao tầm 350; chiêu 150 có thời gian chờ. (4) Mở Rương Thần Bí nhận món có tên.
- **Đã kiểm trên production 11/11/2026** (deploy `68e43bbb-4241-484b-8525-736c518ea126`) — phần dữ liệu và API, không cần mắt người:
  - `GET /assets/data/mobstats.json`: mẫu 588 cấp 75 → máu **18.000**, EXP **1.200**; 1026 (Vượt ải) cấp 1 → **40.000**; 1007 (Thuyền rồng) → **20.000**.
  - `GET /assets/web/skill/skills.json`: chiêu 1055 / 1110 / 1114 `max = 20`.
  - `POST /api/nhip` với 71 kill cấp 15 ở Hoa Sơn (tài khoản thử, đã xoá): túi nhận `ms:206` với `u = 1000000`; `gold` +2.090; `so_nhip` ghi `vang = 2090` (29,4 vàng/kill ≈ 4% × 15 × 50).
  - Còn lại cho mắt người: hình/tên món trong túi, tầm chiêu và thời gian chờ hiển thị, số máu quái trên thanh máu.

## 11. Trang bị rơi từ quái (vòng 6b)

Tỉ lệ lấy **đúng bảng PC**, phần chọn món thì web tự quyết vì engine giấu trong `jx_linux_y`:

| Việc | Nguồn / cách | Ghi chú |
|---|---|---|
| Tỉ lệ mỗi con | `drops-tb.json` (sinh bởi `roi.mjs --sinh`): 1-(1-tổng RandRate Genre 0/RandRange)^Treasure | Bãi 90: 0,667%/lượt × 3 lượt = **1,99%** (PC đo 1,954%); bãi 70: 1,33%; bãi 10: 6,06% |
| Chọn loại (Detail) | theo trọng số RandRate của các dòng Genre 0 | áo + mũ chiếm ~65% số món, đúng như bảng PC |
| Chọn món | `tb-index.json` (sinh bởi `trang-bi.mjs --sinh`) từ `do-goc.json`: cùng loại, cấp yêu cầu gần cấp quái nhất, lệch ≤ `GH.roi.trangBi.lechCap` | Particular của PC không trùng cách client đánh số nên chọn ngẫu nhiên trong cùng tầng |
| Dòng xanh | `dong-xanh.json` (magicattrib.txt): dòng 1,3,5 tiền tố; 2,4,6 hậu tố và chỉ thuộc tính cùng hệ; trọng số `w[loại món]`; không trùng thuộc tính; số trong `p[0]` của cấp dòng | Đúng luật `may-chu/do.js gieoDong` mà client còn ghi ở `devtool.js` |
| Tỉ lệ món xanh | `GH.roi.trangBi.xanh` = 0,15; số dòng 1–3 | PC `MagicRate=1` không rõ đơn vị — đây là hệ số web chọn |

Kiểm: `backend/test/chuanhoa.mjs` (2 kiểm tra: tỉ lệ 1,33% ở bãi 319 + món vào túi có `d`/`m`). Cân bằng:
`node --import ./backend/test/register.mjs tools/chuan-hoa/mo-phong-tb.mjs 319 588 75 20000` → in tỉ lệ, % món xanh, số dòng, phân bố theo loại.

Đo trên production 11/11/2026 (tài khoản thử, đã xoá): 150 kill cấp 15 ở Hoa Sơn → **20 món**, 2 món có dòng xanh (`armor:263 fasthitrecover_v=40`; `armor:3 fasthitrecover_v=40, coldres_p=20`), mọi khoá đều có trong `do-goc.json`.

## 12. PvE + nhặt/uống do máy chủ quyết (11/11/2026)

Sau PvP và trùm (mục 6), phần còn lại của quyết định "client chỉ báo ý định" đã làm:

| Việc | Cách làm | Tệp |
|---|---|---|
| Máu quái | sinh từ `mobstats.json` (PC) → `mob-hp.json`: 339 quái, 64 pool | `tools/chuan-hoa/chiso-data.mjs --sinh` |
| Ngân sách sát thương mỗi nhịp | `dmgTb × donMoiGiay × heSoChieu × (1+dungSai) × max(giayNen, giây)` — kill vượt bị **bỏ** (không EXP/đồ) + `canh_bao` loại `pve-sat-thuong` | `backend/src/api/nhip.js`, `GH.pve` |
| Máu quái client khai | client mới gửi `k[8] = m.hpMax`; lệch ngoài `hpMin..hpMax` so với bảng máy chủ → bỏ (chỉ quái thường) | `src/game/main.js onKill` |
| Nhặt đồ | món rơi ghi vào `hero.dat` (rơi XUỐNG ĐẤT, xem §12c); `nhat` chỉ nhận mã có trong danh sách đó; món lạ → bỏ + `canh_bao` `nhat-la` | `nhip.js`; `PUT /api/nv` giữ `dat` như `bag` |
| Uống thuốc | trừ đúng món (`u`) trong túi **máy chủ** giữ; hết chai thì rời túi | `nhip.js` |
| Nhịp trả về | `nhipBo = { bai, mau, nhat, nhatLa, uong }` để đo và kiểm | `nhip.js` |

Kiểm: `backend/test/chuanhoa.mjs` 18/18 (thêm 4 ca: nhặt thật/bịa, uống 2 chai + hết chai, 20 kill 18.000 máu bị cắt theo ngân sách, khai máu quái 1 thay vì 162 thì bỏ). Tổng bộ 85/85, deploy `d736f322`.

Đo trên production (tài khoản thử `kt14`, đã xoá):

```
20 kill quái 588 (18.000 máu)   -> nhipBo.mau = 15, exp 185.185 (chỉ 5 kill hợp ngân sách)
khai máu quái 11 là 1           -> nhipBo.mau = 1 (bỏ)
1 kill hợp lệ (không khai máu)  -> nhipBo.mau = 0, exp +37.037
nhặt "g-prod" + "g-khong-co"    -> nhipBo = {nhat:1, nhatLa:1}; túi +potion:16; hero.dat rỗng
uống 777 ×2 rồi ×5              -> nhipBo.uong = 2 rồi 1; túi 3 -> 1 -> rời túi
```

Lỗ hổng phát hiện thêm (chưa sửa, cần quyết): `/api/do` **không có nhánh `act: "mua"`** — client `windows.js` gọi `doItem({act:"mua", k, n})` khi mua ở cửa hàng NPC, nên mua thuốc/đồ bằng lượng hiện trả 400 "act chưa hỗ trợ". Thuốc hiện chỉ có từ rơi quái / túi ban đầu.


### 12b. Mua ở cửa hàng NPC (bổ sung sau Q&A 11/11/2026)

Phát hiện: `/api/do` không có nhánh `act: "mua"` nên client mua ở cửa hàng nhận 400, không mua được thuốc. Nay:

- `backend/src/gia-thuoc.json` sinh từ `assets/data/thuoc.json` (16 loại thuốc, `gia`) bằng `tools/chuan-hoa/gia-mon.mjs --sinh`.
- `do.js`: `giaMua(k)` = giá PC (`gia-mon.json`, 721 món) → giá thuốc → `null` (không bán).
- `act: "mua"`: máy chủ tự tính tiền, trừ `gold`, cộng món bằng `themMon` (túi máy chủ giữ) — **không** dùng giá client gửi.

Kiểm: `chuanhoa.mjs` 19/19 (potion:1 = 50 lượng, mua 2 trừ 100; `ms:206` 409 và không trừ tiền). Tổng bộ 86/86, deploy `2f4b79f4`.

Production (tài khoản thử `kt15`, đã xoá):

```
mua potion:1 ×4      -> 200 msg "Mua 4 × potion:1 — 200 lượng" gold 500 -> 300, túi n = 4
mua ms:206           -> 409 "Cửa hàng không bán món này: ms:206"
uống 3 chai (u=1000000) -> nhipBo.uong = 3, túi còn n = 1
```

Còn lại (đã chốt, chưa làm): đường **rơi xuống đất** — hiện rơi đồ cộng thẳng vào túi nên `nhat` chỉ là đường dự phòng.


### 12c. Rơi đồ XUỐNG ĐẤT (11/11/2026, sau Q&A)

Trước: món rơi cộng thẳng vào túi ⇒ `nhat` không có gì để nhặt. Nay:

- Mỗi món rơi (bảng `drops.json`, đồ đặc biệt, trang bị `roiTrangBi`) ghi vào `hero.dat`:
  `{ g: "d<seq>", k, n, sl, z, x, y, t, d?, m? }` — toạ độ lấy từ vị trí quái chết (`k[5], k[6]`).
- Nhịp trả `dat` cho client: rơi mới trong nhịp, hoặc **cả danh sách** khi client báo vào bãi (`body.bai`).
  Client (`main.js`) vẽ mọi `j.dat` có `v.z === bãi hiện tại` (trước chỉ vẽ đúng lúc đổi bãi).
- `nhat` (mã `g`) → vào túi: món thường `themMon` (chồng theo khoá), trang bị `themMonRieng` (giữ `d`, `m`).
- Dọn rác: món trên đất quá `GH.pve.datPhut` (15 phút) bị bỏ; tối đa `GH.pve.datToiDa` = 200.

Kiểm: `chuanhoa.mjs` 19/19 (ca "món rơi nằm TRÊN ĐẤT (j.dat kèm mã g), nhặt bằng mã mới vào túi" và ca trang bị rơi xuống đất có `d`/`m`). Tổng 86/86, `luat-web` 66 tham số, smoke mốc mới `out_v9.txt` (186 dòng, 2 lần chạy giống hệt). Deploy `ba3e9cdb`.

Production (tài khoản thử `kt16`, đã xoá):

```
20 kill mob 11 (bãi 2)  -> nhipBo.mau = 10; dat = 4 món (ms:392 tại 120,80); túi = 0 (chưa nhặt)
nhat cả 4 mã            -> nhipBo.nhat = 4; túi = ms:392 ×4
vào lại bãi            -> dat = 0 món (đã nhặt hết)
```


## 13. Số ảo của client: máy chủ kiểm khi lưu (11/11/2026)

Trước: `PUT /api/nv` chỉ giữ `bag/equip/gold/xu/dat` và kẹp `lvl/exp`; `attr`, `skills`, `diemTk`, `pd`… client gửi sao lưu vậy.

Nay (`backend/src/api/nv.js` + `backend/src/skill-gioi-han.json` sinh bằng `tools/chuan-hoa/skill-gioi-han.mjs --sinh`):

| Trường | Luật máy chủ |
|---|---|
| `attr` | tổng 4 điểm ≤ 5 × (cấp − 1) + `tiemNangThem`; vượt → trả bản DB + `canh_bao` `nv-so-ao` |
| `skills` | mỗi chiêu phải có trong `skills.json` (301 chiêu), cấp ≤ min(20, `max`, cấp − `req` + 1); tổng điểm kỹ năng đã dùng ≤ 1 × (cấp − 1) + `mt`, trừ 61 chiêu luyện (không tốn điểm) |
| `diemTk`, `pd`, `va` | máy chủ giữ hoàn toàn (chỉ API thưởng / phòng mới đổi được) |

Thi pháp (`GH.pvp`, `backend/src/pvp.js`): đòn chiêu mang mã chiêu — nhân vật **chưa học** chiêu đó thì `chieuChuaHoc()` bỏ đòn + `canh_bao` `chieu-la`. Cấp chiêu/nội lực/hồi chiêu chưa mô hình hoá. `nhip` cũng đối chiếu `luyen` (số lần trúng chiêu) với `hero.skills`, trả `nhipBo.chieuLa`.

Kiểm: `chuanhoa.mjs` 21/21 (thêm 2 ca: attr/chiêu/diemTk ảo bị trả lại + cảnh báo; `luyen` chiêu lạ), `tongkim.mjs` 10/10 (chiêu chưa học = 0 sát thương). Tổng **88/88**, deploy `186cf385`.

Production (tài khoản thử `kt17`, đã xoá):

```
PUT attr {str:10} (cấp 15, trần 70)          -> 200, DB attr.str = 10
PUT attr {str:9999} + skills {99999:20} + diemTk 999999
   -> 200, DB giữ attr.str = 10, skills {}, diemTk trống
   -> nhat_ky: "kt17: attr 39996 > 70; 99999 không có trong skills.json; diemTk do máy chủ giữ"
```

### Chưa làm được: trùm thế giới / quái chung

`bst`, `mcv`, `qcd` trong nhịp **bị bỏ qua** và backend **không có** mô hình trùm thế giới: không gửi `btg` (client nghe `Net.wsNghe("btg", …)`), không tạo `btgThuong`. Tức là trùm thế giới hiện **không tồn tại** ở bản web (không sinh, không thưởng), nên "server tính sát thương như PvP" cần làm cả tính năng: sinh trùm theo `assets/data/boss-tg.json`, máu/hồi sinh, bảng xếp hạng sát thương, bảng thưởng — cần chốt số (máu, chu kỳ, thưởng) trước khi làm.


### 13b. Di chuyển: máy chủ kéo về (11/11/2026)

`nhip.js` giữ mốc riêng `hero.srv.vt = {z,x,y,t}` (client không ghi được). Mỗi nhịp:

```
d = khoảng cách(mốc, vị trí client khai) ;  tối đa = 600 px/s × 2 × giây + 400 px
d > tối đa  ->  giữ hướng, kéo về đúng mức tối đa + canh_bao "di-chuyen"; trả nhipBo.vt cho client đặt lại vị trí
```

`GH.diChuyen = { pxGiay: 600, bien: 2, dungSai: 400 }` (web chọn; engine PC không có mô hình này ở server). Đổi bãi không kiểm (dịch chuyển hợp lệ).

Client (`main.js applyServer`): có `j.nhipBo.vt` thì đặt `player.x/y`, xoá `path/goal/target` + câu cảnh báo.

Kiểm: `chuanhoa.mjs` 22/22 (nhảy 5.000 px trong 1 nhịp bị kéo về ~700 px; đi 50 px bình thường). Tổng **89/89**, deploy `20bd8643`.

Production (tài khoản thử `kt18`, đã xoá):

```
nhịp 1 (mốc đầu)                 -> vt = null
nhịp 2 nhảy 9.000 px             -> vt = {x:1083, y:100} (kéo về)
nhịp 3 đi 40 px từ chỗ bị kéo    -> vt = null
```


### 13c. Trùm thế giới — máy chủ điều khiển (11/11/2026)

Trước: backend **không gửi** `btg`, **không tạo** `btgThuong`, WS `bst` không có handler ⇒ bản web không có trùm thế giới (client chờ mãi). Nay `backend/src/phong/boss.js`:

| Phần | Cách làm |
|---|---|
| Sinh trùm | `assets/data/boss-tg.json` (16 mẫu + 3 điểm bãi 225); máu = máu quái mẫu cấp 95 (PC đã 12 triệu) × `GH.btg.mauNhan` |
| Đồng bộ | mỗi nhịp ở bãi 225 trả `btg` (client `BossTG.capNhat` / `applyServer` đã có sẵn); `nhan`/`cua` riêng từng người |
| Sát thương | WS `bst {u,d}` → máy chủ cắt còn `satThuongPvp(đòn crit) × GH.btg.tranBoi` (mỗi gói 250 ms), vượt thì `canh_bao` `btg-dmg` |
| Chết | xếp hạng theo % sát thương, thưởng `GH.btg.expPct` (3%) nhu cầu cấp × %, trả `btgThuong` ở nhịp kế; hồi sau `hoiPhut` (120) |
| Giới hạn | sống tối đa `gioToiDa` (3 giờ) rồi thay; ngoài bãi 225 không sinh gì |

Kiểm: `backend/test/boss.mjs` **5/5** (sinh, cắt sát thương 9.999.999 còn 150.000, chết + thưởng + hồi sinh, ngoài bãi = null, nhịp trả `btg`). Tổng **94/94**, `luat-web` 74 tham số, smoke vẫn khớp `out_v9.txt`. Deploy `00d0a936`.

Production (tài khoản thử `kt19`, đã xoá):

```
nhịp bãi 225 -> btg {u:1, tpl:511, ten:"Trương Tông Chính", he:4, lv:95, mau:2.200.000, mauMax:2.200.000, ket:0}
nhịp lần 2   -> cùng u=1, v=2 (giữ trạng thái)
nhịp bãi 11  -> không có btg
```

Còn lại: **quái chung / Phong Hỏa** (`mcv`, `qcd`) cũng chưa có mô hình phía server (không có `qcKq`/`phKq`) — máy chủ chưa giữ máu quái chung nên chưa chia EXP/đồ được; cần một vòng riêng (máu quái chung + chia theo % sát thương + `qcKq`).


### 13d. Vứt đồ xuống đất cho cả bãi + nhặt lại (11/11/2026)

Trước: `/api/do` không có nhánh `act: "dat"` → 400, không vứt được đồ; `dc` (danh sách đồ trên đất của bãi) chưa bao giờ được gửi.

Nay:

| Phần | Cách làm |
|---|---|
| Vứt | `do.js act:"dat"` bỏ 1 món khỏi túi, sinh mã `u…`, gọi phòng `/dat`; trả `vut {g,k,n,x,y,z}` để client vẽ (`main.js j.vut`) |
| Danh sách chung | DO giữ `datChung[zone]` (+`datV` bản), món quá 5 phút tự dọn; nhịp trả `dc {v, ds}` khi client báo `dv` khác bản (`applyServer` → `w.datChung`) |
| Nhặt | `nhat` không có trong `hero.dat` → hỏi phòng `/nhat`; ai nhặt trước thì mất, bản danh sách tăng |

Kiểm: `datchung.mjs` 3/3 (vứt → nhịp trả `dc`, nhặt 1 lần, quá hạn tự dọn, bãi khác không thấy) + `chuanhoa.mjs` 23/23 (act `dat` trả `vut`, món rời túi, món lạ 409). Tổng **98/98**, smoke vẫn khớp `out_v9.txt`. Deploy `41b92943`.

Production (tài khoản thử `cloudtest`, không mất món — nhặt lại ngay):

```
vứt u=206        -> vut {g:"umwbe1vrrin8u", k:"srv:206", x:120, y:80, z:11}; túi 10 -> 9
nhịp dv=-1       -> dc {v:1, ds:[{g:"umwbe1vrrin8u", k:"srv:206", …}]}
nhat ["umwbe…"]  -> nhipBo.nhat = 1; túi 10 (srv:206 ×1 trở lại)
nhịp dv=1        -> dc {v:2, ds:[]}  (cả bãi thấy món đã bị nhặt)
```

Lỗi đã gặp và sửa trong lúc kiểm: `do.js` gửi `vut` (có `z`) nhưng phòng đọc `b.zone` → phòng từ chối, món rời túi mà không lên đất. Nay gửi `{ zone: z, ...vut }` và mọi lỗi gọi phòng ghi `canh_bao` `dat-loi`; món đã thử của `cloudtest` được hoàn lại đủ.


### 13e. Máu/nội lực do máy chủ giữ + thuốc hồi ở server (11/11/2026)

- `hero.srv.mau = {hp, mp, t}`: mỗi nhịp nhận `hp/mp` (%) từ client, đổi ra số tuyệt đối theo `chiso`.
  - hồi tối đa `GH.hp.hoiToiDa` = 2%/giây → hồi nhanh hơn bị kẹp + `canh_bao` `hp-ao`;
  - mất tối đa `GH.hp.matToiDa` = 35%/giây → tụt nhanh hơn cũng bị kẹp;
  - khi sửa, nhịp trả `nhipBo.hp {hp, hpMax, mp, mpMax}`; client (`main.js applyServer`) đặt lại thanh máu.
- **Thuốc**: `backend/src/thuoc-heal.json` sinh từ `assets/data/thuoc.json` (`hp/mp/st = [mỗi lần, số lần]`);
  `uong` cộng máu/nội lực **ở máy chủ** rồi trả `nhipBo.hp` — nếu không, nhịp sau bị chặn hồi ảo và thuốc thành vô dụng.
- Cửa hàng: `backend/src/thuoc-ban.json` (16 loại thuốc trong `thuoc.json → shops`); `mua` từ chối thuốc ngoài danh sách.

Kiểm: `chuanhoa.mjs` 25/25 (thêm ca hồi ảo bị kẹp + uống thuốc hồi đúng bảng). Tổng **100/100**, smoke khớp `out_v9.txt`. Deploy `f37ed698`.

Production (tài khoản thử `cloudtest2`):

```
mua potion:1 (u=1000001)         -> 200
nhịp hp=5% (ghi mốc)             -> nhipBo.hp = null
uống 1 chai (hp=5%)              -> nhipBo.hp {hp:450, hpMax:7000}, nhipBo.uong = 1, chai rời túi
```

Chưa làm: **giới hạn vị trí mua** — dữ liệu cửa hàng/NPC phía server không có toạ độ dùng được (`mapnpcs.json` dùng toạ độ engine; `settings/shop` chỉ có `type.txt`), nên mới dừng ở giới hạn danh sách món.


### 13f. Quái chung lớp 1 + trường gốc nhân vật (11/11/2026)

**Quái chung** (`backend/src/phong/quai-chung.js`, giao thức client đã có sẵn):

| Việc | Cách làm |
|---|---|
| Sinh | chủ bãi gửi `qcSinh {ds}` — máy chủ cấp mã `u`, **máu do máy chủ quyết**: máu quái mẫu (`mob-hp.json`) × `GH.qc.heSoMau` (10) ×6 boss / ×2 tinh anh; client khai lệch quá 0,5–5 lần thì kẹp + `canh_bao` `qc-mau` |
| Sát thương | `qcd {d:[[u,dmg]]}` → cắt còn `satThuongPvp(đòn crit) × GH.btg.tranBoi`, vượt thì `canh_bao` `qc-dmg` |
| Hạ | chia EXP theo % sát thương (`need(cấp)/1200 × (0.5 + %%)`), **máy chủ cộng EXP** vào nhân vật (client chỉ hiện tin), trả `qcKq` ở nhịp kế |
| Trạng thái | `qcVao` trả đủ danh sách qua kênh `qc`; `qcBo` bỏ; tối đa `GH.qc.toiDa` = 60 con/bãi |

Kiểm: `backend/test/quaicung.mjs` 4/4 (sinh + máu máy chủ, cắt 9.999.999 còn 150.000, chết chia EXP 1 lần, `qcVao`/`qcBo`/giới hạn 60).

**Trường gốc nhân vật** (`nv.js`): `start`, `series` do máy chủ giữ; `pts`/`skPts` **tính lại** từ cấp − đã dùng (client không tự đặt). Kiểm: `chuanhoa.mjs` 27/27.

Tổng **106/106**, smoke khớp `out_v9.txt` (186 dòng), deploy `5a88541e` (quái chung) + `f6ab6ea4` (trường gốc).

Production (`cloudtest2`, không mất gì):

```
PUT start {str:9999…}, series 4, pts 999999, skPts 999999
 -> DB giữ start {str:35,dex:25,vit:25,eng:15,…}, series 0, pts 0; skPts tính lại = 99
```

Còn lại: `snh` (Săn Nhím) / `mcv` (Quái Cảnh) chưa có mô hình phía máy chủ; bùa (`vs`/`bl`) chưa đối chiếu chiêu đã học; cấp chiêu (luyện) vẫn do client gửi trong giới hạn trần.


### 13g. Săn Nhím + vòng sáng/báo chết (11/11/2026)

**Săn Nhím** (`backend/src/phong/san-nhim.js`) — trước đây backend không gửi `snh` nên sự kiện không tồn tại:

| Việc | Cách làm |
|---|---|
| Đợt săn | mở khi người chơi vào bãi 37: 6 nhím ở toạ độ `san-nhim.json`, cấp `GH.sn.cap`, đợt `GH.sn.phut` (30) phút, nghỉ `nghiPhut` (60) |
| Máu | máu quái mẫu (`mob-hp.json`) — client chỉ vẽ |
| Sát thương | WS `nst {u,d}` cắt còn `satThuongPvp(đòn crit) × GH.btg.tranBoi`; vượt → `canh_bao sn-dmg` |
| Bắt được | máy chủ đánh dấu `ai`, tăng `dem`, xếp thưởng `snThuong` (EXP = nhu cầu cấp ÷ `expChia`) và **tự cộng EXP** ở nhịp; bắt hết đợt → đóng + nghỉ |
| Giới hạn | `toiDa` = 3 con/ngày (đếm trong trạng thái đợt) |

Kiểm: `backend/test/sannhim.mjs` 4/4 (mở đợt 6 con, cắt 9.999.999 còn 150.000, bắt + thưởng 1 lần, hết đợt → nghỉ, bãi khác = null).

**Vòng sáng / báo chết** (`nhip.js`): `vs` (vòng sáng) phải là chiêu đã học → `nhipBo.buffLa` + `canh_bao buff-la`; báo `chet` khi máu máy chủ còn > 0 → `canh_bao chet-ao` (không ghi nhận).

Tổng **111/111**, smoke khớp `out_v9.txt`, deploy `3cf2d64d` → `cc418900`.

Production (`cloudtest2`):

```
nhịp bãi 37 -> snh {u:1, ket:0, dem:0/3, 6 con, tên "Nhím béo phì", lv 60, con 1: máu 3000/3000 @(20364,6558)}
nhịp bãi 11 -> không có snh
vs [[2222,1],[1055,1]] (nhân vật chưa học chiêu nào) -> buffLa = 2
```

**Chặn thật**: `mcv` (Quái Cảnh) — không có dữ liệu sinh quái ở đâu trong repo (`assets` không có tệp nào chứa `mcv`; `quaicanh.js` chỉ nhận trạng thái do máy chủ gửi). Không thể dựng mô hình máy chủ khi không có toạ độ/mẫu/cấp; hiện `mcv` client gửi lên bị bỏ (không thưởng), an toàn nhưng sự kiện không tồn tại.


### 13h. Nâng chiêu do máy chủ + không cho giảm cấp (11/11/2026)

Trước: `luyen` chỉ để cảnh báo `chieu-la`; cấp chiêu hoàn toàn do client gửi trong `PUT /api/nv` (trong trần điểm).

Nay:

- `backend/src/luyen.js`: `congLuyen(hero, ds)` — mỗi cấp cần `GH.luyen.soLan` (120) × (cấp + 1) lần trúng chiêu;
  cấp không vượt min(20, `max`, cấp nhân vật − `req` + 1) và quỹ điểm kỹ năng (chiêu LUYỆN miễn điểm);
  đếm dồn trong `hero.srv.luyen`. Nhịp trả `nhipBo.luyen` + `nhipBo.skills` + `nhipBo.skPts`; client (`applyServer`)
  áp cấp chiêu, tính lại chỉ số và vẽ lại thanh chiêu.
- `PUT /api/nv`: **không cho giảm cấp chiêu** (giữ mức DB + `canh_bao nv-so-ao`) — chặn đổi chiêu miễn phí/hoàn điểm;
  tăng cấp vẫn phải nằm trong trần và quỹ điểm như trước.

Kiểm: `chuanhoa.mjs` 30/30 (thêm 2 ca: 240 lần trúng → +1 cấp và DB lưu; lưu giảm cấp bị giữ mức cũ + cảnh báo).
Tổng **113/113**, smoke khớp `out_v9.txt`, deploy `20087abe`.

Production (`cloudtest2`):

```
skills {1:1, 2:1, 53:1} → PUT xin đặt 4 = 3  -> 200, DB {1:1,2:1,4:3,53:1} (1,2,53 được giữ nguyên)
PUT xin giảm 4 -> 1             -> 200, DB vẫn 4:3 (không giảm)
nhịp luyen [[4, 480]]           -> nhipBo.luyen = 1, skills 4 = 4, skPts 92; DB lưu 4:4
(đã hoàn tài khoản về skills {1:1,2:1,53:1} và xoá srv.luyen)
```


### 13i. Nâng chiêu bằng điểm + chết/hồi sinh do máy chủ (11/11/2026)

**Nâng chiêu** (`POST /api/do { act:"nang", k }`, `backend/src/api/do.js` → `nangChieu`):

- kiểm chiêu có trong `skill-gioi-han.json`, cấp < min(20, max, cấp − req + 1), còn ≥ 1 điểm (`diemKyNang`);
- tăng 1 cấp, trừ điểm, trả `nv` (client áp bằng `applyServer`).

**`PUT /api/nv` không còn nhận cấp chiêu**: `skills` vào danh sách máy chủ giữ (`GIU`) — client gửi khác DB thì giữ DB + `canh_bao nv-tai-san`. Ngoại lệ: sách trong `hero.books` chưa có trong DB → nhận **cấp 1** (đọc sách là học).

**Chết/hồi sinh** (`nhip.js`, `GH.chet = { phut: 3, matExp: 0.05 }`):

- máu về 0 → máy chủ ghi `srv.chet = {luc, den}`, trừ `matExp × nhu cầu cấp` EXP, trả `nhipBo.phat`;
- trong thời gian chờ, client báo sống lại → máy chủ ép `hp = 0` + `canh_bao chet-som`;
- hết chờ → lần báo sống lại kế tiếp máy chủ đầy máu (bỏ qua trần hồi 2%/giây) và xoá `srv.chet`.

Kiểm: `chuanhoa.mjs` 32/32 (thêm 3 ca: `nang` tăng cấp/trừ điểm + từ chối khi quá trần; PUT gửi `skills` khác DB bị giữ, sách mới nhận cấp 1; chết → phạt EXP + chờ, sống lại sớm bị chặn, hết chờ đầy máu). Tổng **115/115**, smoke khớp `out_v9.txt`, deploy `7269f520`.

Production (`cloudtest2`, đã hoàn `skills {1:1,2:1,53:1}`):

```
act:"nang" k=4        -> 200, chiêu 4 = 1, skPts 98 -> 95
PUT xin skills 4 = 9  -> 200, DB vẫn 4 = 1  (client không tự đặt cấp được nữa)
```


### 13j. Client nâng chiêu qua máy chủ + kiểm bùa `bl` (11/11/2026)

- `src/game/windows.js` `_addSkill`: **không còn** `h.skills[id] = lv + 1; h.skPts--; api.save()` — nay gọi
  `api.doItem({ act: "nang", k: id })`; server (`nangChieu`) kiểm trần + quỹ điểm rồi trả `nv`, `applyServer`
  gán lại `hero`; cấp chính thức còn đi kèm nhịp (`nhipBo.skills`/`skPts`).
- `nhip` kiểm thêm bùa `bl`: mã dạng số phải là chiêu đã học → `nhipBo.buaLa` + `canh_bao bua-la`.

Kiểm: `chuanhoa.mjs` 33/33 (thêm ca đọc `windows.js` khẳng định có `act: "nang"` và **không** còn tự tăng cấp;
`bl: [9999, "potion:1"]` → `buaLa = 1`). Tổng **116/116**, smoke khớp `out_v9.txt`, deploy `d9c3166c`.

Production:

```
client windows.js gọi nang: True | còn tự tăng (h.skills[id] = lv + 1): False
act:"nang" k=4  -> 200, skills {1,2,4,53}, skPts 95
act:"nang" k=1055 (cần cấp 150) -> 409 "Đã tới cấp tối đa của chiêu"
(đã hoàn cloudtest2 về skills {1:1,2:1,53:1})
```


## 5. Release-gate — chạy lại toàn bộ trên production (11/11/2026)

Playwright (Edge headless) trên `https://vltk-web.khoa-vnd92.workers.dev/play/?test=1`, tài khoản `cloudtest2`:

```json
{
 "mcv": { "hois": 1, "expDelta": 21000, "hpServer": [180000, 180000, 180000] },
 "quest": { "dem": 30, "can": 30, "lan1": "Hôm nay đã nhận rồi", "lan2": "Hôm nay đã nhận rồi" },
 "shop": { "xa": "Phải đứng gần cửa hàng để mua", "gan": "Mua 1 × potion:1 — 50 lượng" },
 "revive": { "hp": 700, "zone": 53 }
}
```

Diễn giải:
- **mcv**: đánh 20 đòn ở bãi 53 → máy chủ hạ **1 con** (`hois=1`), **EXP +21.000**; máu 3 con còn lại 180.000 (đúng).
- **nhiệm vụ ngày**: tiến độ 30/30 (do chính kill máy chủ nhận), lần nhận trả "Hôm nay đã nhận rồi" (đã nhận trước đó trong ngày — luật 1 lần/ngày).
- **cửa hàng**: đứng xa → 409; đứng tại NPC bãi 37 → mua được, trừ 50 lượng.
- **chết/hồi sinh**: hồi sinh về bãi 53, hp 700/7000, không kẹt.

## 6. Dữ liệu PC còn thiếu — chặn chính xác (cần cung cấp)

| Mục | Tệp/dữ liệu PHẢI có | Hiện trạng |
|---|---|---|
| Cửa hàng 46 (ngựa) | `server clone/server1/settings/shop/*` (danh sách hàng theo shop id) | thư mục **rỗng** |
| Thuốc 21/22 (giải độc) | trạng thái độc phía client + bảng giải độc | client không có `poisonUntil/poisoned/biDoc/giaiDoc` (0 kết quả) |
| Toạ độ NPC bãi 53/325 | `map.json` có `client.region` cho 2 bãi (hoặc geometry tương đương) | `maps["c37"]`/`maps["c325"]` không tồn tại; chỉ có entry `client.id=37` |
| Hệ số bùa tác động sát thương | `server clone/server1/settings/skill/*` (định nghĩa `attrib` 202…) | không có thư mục; `magicattrib*.txt` chỉ là thuộc tính đồ |
| Chuỗi nhiệm vụ PC | bảng nhiệm vụ + thưởng (không phải script relay) | `tasklist.ini` Count=133 toàn script khởi động |
| Quái Cảnh bám PC | dữ liệu sinh quái (mẫu/cấp/toạ độ/bảng thưởng) | 0 tệp chứa `mcv` trong repo |
