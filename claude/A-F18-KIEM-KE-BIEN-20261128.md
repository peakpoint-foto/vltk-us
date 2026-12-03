# A-F18 — KIỂM KÊ BIẾN DÙNG CHUNG `src/game/main.js` (28/11/2026)

> **KHÔNG MERGE TRƯỚC DEPLOY T09** (chủ dự án chốt 27/11: A-F18 hoãn đến sau deploy). PR này chỉ có tài liệu kiểm kê + kế hoạch; **chưa đổi dòng mã nào** của `main.js`/`windows.js`.

## 1. Số đo (đếm bằng script từ `origin/main` 3ac1981)

- `src/game/main.js` 4.906 dòng, `src/game/windows.js` 2.426 dòng; `index.html` và `game.html` nạp `src/game/main.js` dạng module (`<script type="module">`).
- `main.js`: 241 hàm cấp cao nhất; **88 biến `let`/`var` cấp module** khai báo ở 58 dòng (đếm lại: khớp số 88 của TASKS A-F18).
- `windows.js` là lớp `GameWindows` nhận phụ thuộc qua đối tượng `api` (`P, hero(), world(), save(), msg()…` khai ở đầu file), không `import` biến của `main.js`; 4/88 tên biến xuất hiện trong `windows.js` (`hero`, `world`, `GW`, `thanh`); mẫu đã xem (`GW`) là chú thích hướng dẫn dùng, các chỗ còn lại **chưa kiểm từng chỗ**. Giả thuyết: **phần khó là `main.js`**, `windows.js` chủ yếu cần tách theo cụm cửa sổ.
- Không có `node_modules`/parser trong repo (không phụ thuộc), nên số lần dùng bên dưới đếm bằng biểu thức chính quy (có thể đếm thừa tên trùng trong chuỗi/chú thích/thuộc tính). Dùng để xếp thứ tự, không dùng để tự động sửa.

## 2. Bảng 88 biến (dòng khai báo · số lần xuất hiện thêm trong `main.js` · trong `windows.js`)

| Biến | Dòng | `main.js` | `windows.js` |
|---|---|---|---|
| `world` | 101 | 549 | 1 |
| `hero` | 101 | 599 | 5 |
| `cam` | 101 | 25 | 0 |
| `travelQueue` | 104 | 10 | 0 |
| `travelBusy` | 104 | 11 | 0 |
| `csVao` | 407 | 3 | 0 |
| `dangTao` | 460 | 6 | 0 |
| `zoneLoad` | 704 | 36 | 0 |
| `zoneToi` | 704 | 4 | 0 |
| `chungToi` | 704 | 3 | 0 |
| `revivePending` | 1107 | 6 | 0 |
| `reviveAck` | 1108 | 4 | 0 |
| `openingStorage` | 1201 | 6 | 0 |
| `NPCD` | 1213 | 182 | 0 |
| `hudMounted` | 1246 | 11 | 0 |
| `GW` | 1331 | 242 | 17 |
| `DT` | 1332 | 51 | 0 |
| `hangCap` | 1333 | 2 | 0 |
| `buffLuc` | 1334 | 3 | 0 |
| `TT` | 1337 | 32 | 0 |
| `HD` | 1338 | 18 | 0 |
| `NZ` | 1340 | 3 | 0 |
| `ptTheo` | 1342 | 4 | 0 |
| `pulsing` | 1370 | 19 | 0 |
| `nhipLuc` | 1370 | 5 | 0 |
| `bossLuc` | 1370 | 2 | 0 |
| `baiMoi` | 1442 | 5 | 0 |
| `ghimDau` | 1471 | 2 | 0 |
| `thuongCho` | 1482 | 7 | 0 |
| `thuongDau` | 1482 | 4 | 0 |
| `thuongVe` | 1482 | 3 | 0 |
| `haiDang` | 1703 | 5 | 0 |
| `thanHanh` | 2256 | 6 | 0 |
| `pldLich` | 2391 | 6 | 0 |
| `pldTrip` | 2392 | 4 | 0 |
| `phMua` | 2600 | 12 | 0 |
| `phMuaLuc` | 2600 | 2 | 0 |
| `daTauRequest` | 2923 | 2 | 0 |
| `xepBay` | 2955 | 4 | 0 |
| `ttAt` | 3037 | 2 | 0 |
| `nvAt` | 3114 | 2 | 0 |
| `nvSv` | 3128 | 19 | 0 |
| `nvSvAt` | 3128 | 3 | 0 |
| `drinkWarnAt` | 3280 | 2 | 0 |
| `drag` | 3392 | 13 | 0 |
| `dragEnd` | 3392 | 2 | 0 |
| `thanh` | 3521 | 88 | 28 |
| `kimTeLuc` | 3527 | 2 | 0 |
| `diXe` | 3802 | 20 | 0 |
| `shopTownDs` | 3947 | 2 | 0 |
| `bossTheo` | 3970 | 4 | 0 |
| `bossDi` | 3970 | 17 | 0 |
| `bossVe` | 3970 | 7 | 0 |
| `bossDaDi` | 3970 | 4 | 0 |
| `tuDungDang` | 4076 | 3 | 0 |
| `doiTt` | 4106 | 34 | 0 |
| `doiLuc` | 4106 | 2 | 0 |
| `sapLuc` | 4204 | 3 | 0 |
| `ruongDs` | 4235 | 2 | 0 |
| `ruongOpening` | 4247 | 3 | 0 |
| `keys` | 4370 | 5 | 0 |
| `zoom` | 4370 | 27 | 0 |
| `lastTodo` | 4370 | 2 | 0 |
| `sceneSize` | 4371 | 4 | 0 |
| `vw` | 4456 | 10 | 0 |
| `vh` | 4456 | 10 | 0 |
| `dpr` | 4456 | 6 | 0 |
| `sceneLeft` | 4456 | 3 | 0 |
| `sceneTop` | 4456 | 3 | 0 |
| `rs` | 4466 | 10 | 0 |
| `rsXau` | 4466 | 4 | 0 |
| `rsCho` | 4466 | 4 | 0 |
| `chamNguoi` | 4515 | 8 | 0 |
| `hold` | 4569 | 28 | 0 |
| `curMob` | 4626 | 2 | 0 |
| `mouseC` | 4626 | 6 | 0 |
| `simAt` | 4647 | 5 | 0 |
| `rafAt` | 4647 | 3 | 0 |
| `looping` | 4659 | 3 | 0 |
| `veLuc` | 4659 | 2 | 0 |
| `khungNen` | 4664 | 7 | 0 |
| `coFocus` | 4664 | 3 | 0 |
| `rafDem` | 4673 | 3 | 0 |
| `rafMoc` | 4673 | 4 | 0 |
| `rafHz` | 4673 | 5 | 0 |
| `fpsLast` | 4705 | 3 | 0 |
| `fpsDuoi` | 4724 | 3 | 0 |
| `mocNhan` | 4739 | 4 | 0 |

## 3. Nhóm đề xuất (gom thành một đối tượng mỗi nhóm; tên nhóm tạm)

| Nhóm | Biến | Ghi chú |
|---|---|---|
| `core` | `world`, `hero`, `cam`, `NPCD`, `GW`, `DT`, `HD`, `TT`, `NZ`, `hangCap`, `buffLuc`, `ptTheo`, `thanh` | Dùng khắp nơi (`hero` ~600, `world` ~550 chỗ). Gom cuối cùng; đổi `hero` thành `S.hero` ở 600 chỗ là bước rủi ro nhất |
| `net` (nhịp/zone) | `pulsing`, `nhipLuc`, `bossLuc`, `zoneLoad`, `zoneToi`, `chungToi`, `nvAt`, `nvSv`, `nvSvAt`, `ttAt`, `daTauRequest`, `travelQueue`, `travelBusy` | Gần với `travel-queue.js`, `travel-client.js` đã tách |
| `revive` | `revivePending`, `reviveAck` | Có test `revive-client` |
| `ui` | `csVao`, `dangTao`, `hudMounted`, `baiMoi`, `ghimDau`, `thuongCho`, `thuongDau`, `thuongVe`, `drag`, `dragEnd`, `openingStorage` | Tách cùng `windows.js` |
| `boss/auto` | `bossTheo`, `bossDi`, `bossVe`, `bossDaDi`, `tuDungDang`, `xepBay`, `haiDang` | |
| còn lại | các biến còn lại ở bảng trên | Xếp nhóm khi làm từng PR |

## 4. Kế hoạch đề xuất (mỗi bước một PR nhỏ, sau deploy T09)

1. Thêm `src/game/state.js` xuất đối tượng `S` rỗng theo nhóm; chưa dùng. Test: `node tools/chay-tat-ca-test.mjs`.
2. Chuyển từng nhóm nhỏ (`revive`, `net`) từ `let` sang `S.<nhóm>.<tên>`; sửa mọi tham chiếu trong cùng PR; chạy test client (`revive-client`, `travel-main-contract`, các test đọc mã nguồn `main.js` có thể cần cập nhật mẫu regex).
3. Smoke trình duyệt mỗi PR (Playwright có sẵn): `server-offline.mjs` + `game.html`: tạo nhân vật, vào bản đồ, di chuyển, mở/đóng cửa sổ, chết/hồi sinh.
4. Sau khi nhóm trạng thái xong: tách cụm hàm (HUD, thương nhân/chợ, boss/auto, thần hành) ra module nhận `S` qua tham số; `windows.js` tách theo cửa sổ (Nhân vật, Đồ, Võ công, Cửa hàng, Rương, Tổ đội…).
5. `core` (`hero`, `world`) cuối cùng.

## 5. Chưa làm và vì sao

- **Chưa đổi mã.** Đổi 88 biến cấp module trong một file 4.906 dòng bằng regex mà không có parser và không có smoke trình duyệt không chứng minh được hành vi giữ nguyên (đóng gói, tên bị che bởi tham số/biến cục bộ, `let` nhiều biến một dòng, `typeof` trên biến chưa khai báo). Chủ dự án đã chốt làm sau deploy T09; làm trước chỉ thêm rủi ro cho đợt deploy.
- Chưa chạy trình duyệt trong phiên này.
- Số đếm là xấp xỉ (regex), không phải phân tích phạm vi.

