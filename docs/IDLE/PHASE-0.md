# Bản Idle — Giai đoạn 0 (chỉ đọc)

Ngày 16/11/2026. Nhánh `idle/phase-0-20261116`, gốc `codex/candidate-3-20261116` (`b8ac78d`).
Prompt: Project vltk.us `claude/idle-build-prompt-v1.md`. Giai đoạn này **không đổi code**, chỉ ghi kết quả đối chiếu,
thiết kế đề xuất và các câu cần chủ dự án quyết. Dừng chờ duyệt trước giai đoạn 1.

Bản tham chiếu: `/Volumes/JXSERVER FULL/ALL JX/Idle-sample-v1` (client "Võ Lâm Idle" của bên khác, đã minify, có
khoá theo tên miền). Chỉ đọc hành vi; không lấy code, số liệu hay media.

## 1. Phát hiện chính

1. **Repo đã có sẵn giao diện ủy thác trong `game.html`, nhưng Worker chưa cài phía máy chủ.**
   - `src/game/main.js` `baoUyThac()` hiện bảng tổng kết (giây, bãi, số quái thường/tinh anh/thủ lĩnh, tốc độ/giờ,
     tỉ lệ, kinh nghiệm, ngân lượng, đồ giữ/bán, giờ còn trong ngày, giờ Bạch Câu Hoàn).
   - `src/game/giupdo.js` mô tả luật: tự đánh ở bãi rồi rời game quá `vangGiay` (90 s) thì máy chủ cày thay,
     tốc độ = `tiLe` (70 %) tốc độ giết thật đã đo, tối đa `gioNgay` (12) giờ/ngày, cần giờ Bạch Câu Hoàn
     (mỗi viên +8 giờ, bán ở Kỳ Trân Các), không tốn thuốc, không chết, không tăng độ luyện kỹ năng.
   - Code máy chủ gốc (`may-chu/do.js uyThacMon`) **không có trong repo**. Worker trả `luat.uyThac: {}`
     (`backend/src/util.js` `svInfo`). `POST /api/quan-tri/uy-thac` (công cụ thử) không có route trong Worker.
   - Hệ quả: không cần thiết kế ủy thác từ đầu; hợp đồng dữ liệu đã có sẵn ở client. Cài phía máy chủ sẽ làm sống
     cả `game.html` lẫn bản Idle (xem câu Q3).
2. **Trợ Thủ (`auto.js`, `trothu.js`) và `tulam.js` đã phủ gần hết phần "tự động"** của bản tham chiếu: thuốc, đánh,
   nhặt theo bộ lọc, về thành bán/mua/sửa/cất, Dã Tẩu và Sát thủ tự làm. `hero.auto` lưu trên máy chủ.
3. **Đường thưởng PvE hiện tại vẫn do client khai kill** (`/api/nhip` `kill[]`, có hạn mức `srv.kb`/`srv.hd`;
   `PVE-SERVER-AUTHORITATIVE-DESIGN.md`). Nền quái do máy chủ giữ (`private-farm-*`, `PveWorld`) còn khoá bằng
   `PRIVATE_FARM_V2` và cần client đi lại/đánh từng đòn. Bản Idle không được dựa vào `kill[]`.
4. **Công tắc tính năng mặc định BẬT** (`congtac.js`: không có khoá = mở). Yêu cầu "mặc định tắt" nên cần thêm
   cờ môi trường `IDLE_V1="1"` (cùng kiểu `PRIVATE_FARM_V2`) **và** dòng `"idle"` trong `CONG_TAC` để quản trị tắt nhanh.
5. **CSP** `script-src 'self'` (index.js): Worker hẹn giờ của bản tham chiếu tạo từ blob sẽ bị chặn; phải là file
   tĩnh cùng origin (`src/idle/beat-worker.js`) và CSP cần cho `worker-src 'self'` (hiện rơi về `script-src 'self'`,
   đủ dùng — không nới).

## 2. Ánh xạ lệnh bản tham chiếu → repo

Bản tham chiếu dùng một WebSocket với ~95 lệnh `{id,c,a}`. Gộp theo nhóm; trạng thái: **có** = endpoint/module dùng
được ngay, **bọc** = có logic nhưng cần endpoint hoặc dạng trả về cho Idle, **chưa** = repo chưa có.

| Nhóm (lệnh tham chiếu) | Repo | Trạng thái |
|---|---|---|
| Phiên, nhân vật: `hello`, `char.create/select/leave`, `nv.doiten` | `/api/dang-nhap`, `/api/toi`, `POST/PUT/DELETE /api/nv/:slot`, `Net.check/login` | có |
| Nhịp treo máy: `tick` (vị trí, cờ an toàn; trả xp/kills/gold/items/potBuys/sk/dur) | `/api/nhip` nhận `kill[]` client khai | **chưa** (cần bộ mô phỏng máy chủ, mục 3) |
| Ủy thác: `uythac.start`, `uythac.stop` | Client `baoUyThac`, `giupdo` luật; máy chủ không có | **chưa** phía máy chủ, client có |
| Điểm tiềm năng, võ công: `attr.add`, `sk.hoc`, `sk.dt`, `sk.main`, `sk.sach`, `sk.tay` | `PUT /api/nv` kiểm `canonicalAttributes`/skills; `luyen.js`; `vocong.js` | bọc (Idle cần lệnh nhỏ thay vì lưu cả nhân vật) |
| Đồ: `item.equip/unequip/sell/sellMany/vut/nhat/enhance`, `vp.*` | `/api/do` act `mac/thao/ban/vut/dat/dung/nang/mua` | có (sellMany = bọc vòng `ban`) |
| Bộ lọc, tự bán: `pot.cfg`, lọc đồ phía client | `hero.auto.nhat`, `hero.locDo`, `auto.js nhatMon/hopLoc` | có |
| Thuốc: `pot.uong`, tự mua thuốc | `drink.js`, `drink-stream.js`, `/api/do` `mua`, `thuoc-ban.json` | bọc |
| Cửa hàng: `shop.buy`, `ktc.buy`, `lb.buy`, `tm.mua` | `/api/do` `mua/muaKtc/muaTk`, `/api/npc-hang`, `cua-hang*.json` | có |
| Rương: `tt.luu/tt.lay`, `pd.ruong` | `/api/mo-kho`, `city-storage.js`, `kho.js` | có |
| Nhiệm vụ ngày: `dt.cfg` (Dã Tẩu tự trả/nhận), `st.call/st.drop` (Sát thủ) | `/api/da-tau`, `/api/sat-thu`, `/api/tu-lam`, `/api/nhiem-vu` | có (tự làm cần client đi NPC — Idle bọc thành lệnh trực tiếp) |
| Hoạt động: `mode.start/leave` (tháp, phó bản, boss tuần), `fb.vao/bao`, `tw.qua`, `wb.top/claim` | `/api/vuot-ai`, `/api/viem-de`, `/api/phong-hoa`, `/api/tong-kim`, `/api/weekly` | có, nhưng đều cần màn chiến đấu thật — **ngoài bản đầu** |
| Thưởng: `gift.mo/nhap`, `hb.mo` | `/api/ma-qua`, `/api/thuong-dn`, `/api/thuong-online`, `/api/thuong-cap`, `/api/diem-danh` | có |
| Xã hội: `chat.*`, `kenh.doi`, `td` (tổ đội), `ng.info/bxh`, `ls.ds` | `/api/chat`, `/api/doi`, `/api/xep-hang`, `/api/xem-do`, `/api/lich-su` | có |
| Chợ: `cg` (chợ), `knb.doi`, `knbk.doi` | `/api/cho`, `/api/exchange` | có — **không đưa vào Idle bản đầu** (doanh thu ×1, tránh lệch kinh tế) |
| Thú cưỡi, thú đồng hành: `ngua.*`, `pet.moi`, `an.*` (ấn) | `ngua.json`; pet/ấn không có | phần lớn **chưa** — ngoài phạm vi |
| PK, bãi chung: `pk.*`, `bai.*`, `ld.*`, `zone.enter`, `rt.*` | `phong/quai-chung.js`, `ruong-tb` | ngoài phạm vi Idle |
| Chuyển sinh, đổi phái/giới: `nv.chuyensinh/doiphai/doigioi/vaophai` | `/api/nhap-phai`; chuyển sinh không có | ngoài phạm vi |
| Đẩy từ máy chủ: `patch`, `chat`, `ev`, `kick`, `bye` | `Net.onLost` (`bi-da/bi-khoa/bao-tri`), WS phòng | bọc (Idle dùng poll + `onLost`) |

## 3. Vòng treo máy phía máy chủ

### Chọn nền

| | A. Nền `private-farm` / `PveWorld` | B. Bộ mô phỏng nhịp phía máy chủ (đề xuất) |
|---|---|---|
| Cách chạy | Quái có UUID trong DO; client gửi từng đòn `pve-action`; chết = biên nhận | Client chỉ gửi `tick`; máy chủ tính số quái hạ trong khoảng giây đã trôi từ chỉ số nhân vật và bảng quái của bãi |
| Hợp với idle | Kém: cần client đi lại, nhắm, đánh từng đòn; còn khoá `PRIVATE_FARM_V2`, chưa có combat/claim đầy đủ | Tốt: không cần đầu vào, online và ủy thác dùng chung một hàm |
| Chống gian lận | Tốt khi xong | Tốt ngay: client không gửi kill, sát thương, cấp quái hay số lượng |
| Chi phí | Một DO mỗi nhân vật, nhiều request/giây | Một lô D1 mỗi nhịp (≥ 5 s), không DO |
| Rủi ro | Phụ thuộc lộ trình PvE server chưa xong | Phải chốt công thức tốc độ hạ quái (Q6) |

Đề xuất **B**, đặt trong `backend/src/idle/` để `game.html` không đổi:

- `idle-sim.js` — hàm thuần `moPhong({hero, bai, giay, rng, cheDo})` trả `{quai, ta, trum, kn, tien, mon[], thuoc}`:
  - Bãi: chỉ 38 bãi của `training-guide.js`/`bai-cap.json`; cấp quái và hệ lấy `native-spawns.js` + `map-native-levels.js`
    (`capQuaiNguon`, `capHeQuaiHopLe`); chặn `chenhCapBai` như `GH.nhip`.
  - Máu quái: `mobhp.js` `mauQuai`. Sát thương: `chiso.js` `tinhChiso(hero)` trung bình dmg × `GH.pvp.heSoChieu/heSoThuong`
    (cùng mô hình `private-farm-combat.js`), không crit client.
  - Tốc độ hạ quái = min(dps / máu quái, trần `GH.pve.donMoiGiay`) × hệ số đi lại (Q6). Tinh anh/thủ lĩnh theo nhịp
    "~50 / ~250 con" đã ghi trong `giupdo.js`.
  - Kinh nghiệm mỗi quái: **dùng đúng hàm đường thưởng hiện hành của bãi đó** (`/api/nhip`: `need(min(cấp quái, cấp+GH.nhip.vuotCapQuai)) / killCanThiet`, tinh anh theo hệ số hiện có). Cần một hàm chung tách ra để test "Idle = game chính".
  - Tiền: `GH.roi`. Đồ: `drop-weighted.js` `normalDropRewards/eliteDropRewards`, `trangbi.js`; nhặt theo `hero.auto.nhat` (`nhatMon/hopLoc` chạy được ở máy chủ), túi đầy thì bán bằng giá `gia-ban-nguon.js`.
  - Thuốc: online trừ thuốc theo sát thương nhận ước lượng, tự mua theo `hero.auto.treo.mua` nếu đủ tiền; ủy thác không tốn thuốc (luật cũ).
  - RNG có hạt giống máy chủ cấp, lưu kèm biên nhận để thử lại không quay số mới.
- `POST /api/idle` `{o, viec}` với `viec`: `xem | tick | bai | uyThac | veGame` (một endpoint, giống phong cách repo).
  - `tick`: giây tính = min(giờ máy chủ − `idle.last`, 30 s); nhịp gần hơn 5 s trả trạng thái không cộng. Chỉ một lô `chayCoThu` ghi nhân vật + `wallet_journal` (tiền) với điều kiện phiên bản nhân vật, xung đột thì không cộng.
  - Mọi trạng thái nằm trong `hero.idle = {bai, last, tocDo, utBat, utNgay:{ngay, giay}}` + bảng biên nhận (mục 4).
- Không đụng `/api/nhip`, không đọc `kill[]`.

## 4. Ủy thác

- Kích hoạt: hai kiểu, chọn ở Q3 — (a) như luật cũ của client: vắng > 90 s khi đang treo thì tự tính; (b) như bản tham chiếu: bấm **Ủy thác** để bắt đầu, `veGame` để kết thúc.
- Tính: `moPhong` cùng hàm online, `cheDo:'uyThac'`, nhân `tiLe = 0.7`; không tiêu thuốc, không chết, không độ luyện kỹ năng.
  `tocDo` là tốc độ hạ quái máy chủ đã đo trong lúc online ở bãi đó (trung bình trượt), không phải số client gửi.
- Trần: mỗi lần ≤ 8 giờ, mỗi ngày (0h giờ VN) ≤ 12 giờ; thêm `GH.uyThac = {tiLe, vangGiay, gioLan, gioNgay}` vào `gioihan.js`, `svInfo().luat.uyThac` trả các số này để client hiển thị.
- Một lần duy nhất: bảng `idle_uy_thac(id TEXT PK, user_id, slot, character_id, bat_dau, ket_thuc, giay, ket_qua TEXT, luc)`
  ghi cùng lô với cập nhật nhân vật; `id` = `uuid` máy chủ cấp lúc bắt đầu. `veGame` gửi lại → đọc biên nhận đã có, trả lại kết quả cũ. Migration `0026_idle.sql` (staging) — production cần port sang `portal/migrations`.
- Bạch Câu Hoàn: xem Q4.
- Dạng trả về giữ đúng các trường `baoUyThac` đang đọc, để dùng lại được ở cả hai giao diện.

## 5. Màn hình bản đầu

```
┌───────────────────────────────┐  ≥ 360×640, dọc; xoay ngang → nhắc xoay dọc
│ Cấp · Tên · Bãi    Lượng  KNB │  thanh trên
├───────────────────────────────┤
│  sân đấu (canvas, sprite repo │  jx-char.js / spr.js; chỉ vẽ lại sự kiện
│  nhân vật + quái của bãi)     │  máy chủ trả trong tick, không mô phỏng
│ [SL ███] [NL ███] [KN ███]    │
│ (thuốc 1) (thuốc 2) (phù 3)   │
├───────────────────────────────┤
│ nội dung tab                  │
├───────────────────────────────┤
│Giang hồ│Nhân vật│Hành trang│Võ công│Nhiệm vụ│Hệ thống│  chấm đỏ khi có việc
└───────────────────────────────┘
```

- Giang hồ: nhật ký từng nhịp (kinh nghiệm, tiền, đồ, thuốc tự mua), nút đổi bãi (38 bãi theo cấp), nút Ủy thác.
- Nhân vật: chỉ số từ `GET /api/chiso`, cộng điểm.
- Hành trang: túi/trang bị dùng `itemdb.js`, `itemtip.js`; mặc/tháo/bán/bán nhiều; bộ lọc nhặt (`hero.auto.nhat`).
- Võ công: học/nâng chiêu, chiêu chính (`vocong.js`, `skilltip.js`).
- Nhiệm vụ: nhiệm vụ ngày (`/api/nhiem-vu`), điểm danh, thưởng online/cấp.
- Hệ thống: âm thanh, đăng xuất, mở bản đầy đủ `game.html`.
- Ngoài bản đầu: Lò rèn, Tổ đội, Chợ, Tháp/phó bản/boss tuần, thú cưỡi.
- Nhịp: Worker tĩnh `src/idle/beat-worker.js` gửi tín hiệu mỗi 1 s, client gọi `tick` khi đã ≥ 5 s và không có lệnh đang chờ. Trạng thái máy chủ luôn thắng; nút đang chờ thì mờ.

## 6. Câu cần chủ dự án quyết (kèm đề xuất)

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Idle dùng chung tài khoản và nhân vật với `game.html`, hay nhân vật/cảnh giới riêng? | **Chung nhân vật**, nhưng một nhân vật chỉ ở một chế độ tại một thời điểm: vào Idle thì `/api/nhip` của nhân vật đó từ chối thưởng và ngược lại (khóa `hero.idle.dang`) — tránh cộng đôi. |
| Q2 | Nền vòng treo máy | **B** — bộ mô phỏng nhịp máy chủ (mục 3). |
| Q3 | Ủy thác bật kiểu nào; có làm sống luôn ủy thác trong `game.html` không? | Bản đầu: **bấm nút** (kiểu b), chỉ ở Idle. Kiểu tự động khi vắng 90 s của `game.html` để sau vì đổi hành vi bản chính. |
| Q4 | Ủy thác có cần giờ Bạch Câu Hoàn (mua bằng Xu ở Kỳ Trân Các) không? | **Không bắt buộc**: 12 giờ/ngày miễn phí; Bạch Câu Hoàn chỉ là đồ có sẵn, không mở thêm giờ — tránh pay-to-win. |
| Q5 | Ủy thác cho gì? | Đề xuất **kinh nghiệm + ngân lượng, đồ theo bộ lọc, ở 70 %** như luật client cũ. Nếu muốn an toàn kinh tế hơn: chỉ kinh nghiệm như bản tham chiếu. |
| Q6 | Trần tốc độ hạ quái online | min(dps/máu quái, `GH.pve.donMoiGiay` = 2,5 đòn/s quy đổi) × 0,6 cho thời gian đi lại/nhặt; số chốt sau khi đo `so_nhip` staging. |
| Q7 | Kênh nhịp | **REST** `POST /api/idle` (≥ 5 s/lần) — đủ cho idle, không thêm DO/WS. |
| Q8 | Đường dẫn trang | `/idle` (thêm vào `run_worker_first` nếu cần header), file `idle.html` + `src/idle/`. |
| Q9 | Tab bản đầu | Như mục 5 (6 tab). |

## 7. Kế hoạch giai đoạn 1–4 (sau khi duyệt)

1. Khung trang `/idle`, đăng nhập (`Net`), chọn nhân vật, tab Nhân vật/Hành trang/Võ công đọc dữ liệu thật; cờ `IDLE_V1` + công tắc `idle`; migration `0026_idle.sql`.
2. `idle-sim.js` + `POST /api/idle` `tick/bai`, nhật ký Giang hồ, thuốc, bộ lọc. Test: kinh nghiệm/quái bằng đường nhip cùng bãi, tick lặp không cộng, giả gói tin không tăng thưởng, công tắc tắt → 503.
3. Ủy thác + bảng tổng kết, biên nhận một lần. Test: thử lại `veGame`, mất phản hồi, vượt trần 8 h/12 h, đổi ngày.
4. Nhiệm vụ ngày, chấm đỏ, PWA, báo bản mới.

Mỗi giai đoạn: một commit một hạng mục, test `node --import ./backend/test/register.mjs …`, chạy lại `tools/chay-tat-ca-test.mjs`, ảnh 390×844 và 1280×800, `docs/IDLE/PHASE-n.md`, dừng chờ duyệt. Deploy staging do chủ dự án chạy.

## 8. Chưa xác minh

- Hàm kinh nghiệm/quái đúng của đường `/api/nhip` hiện hành chưa tách thành hàm dùng chung; mục 3 ghi theo đọc code (`killCanThiet`, `GH.nhip.vuotCapQuai`), cần test chứng minh ở giai đoạn 2.
- Chưa đo tốc độ hạ quái thật trên staging; số ở Q6 là đề xuất.
- `/api/chiso` có dùng `tinhChiso` giống `private-farm-combat.js` hay không: cần kiểm khi viết `idle-sim.js`.
