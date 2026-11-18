# Checklist hồi quy thẩm mỹ UI V5

Bộ đo chạy tay (cần trình duyệt) + cổng chạy được trong CI (không cần trình duyệt).

## 1. Cổng CI (node-only)

```
node tools/kiem/kiem-asset-404.mjs --dir . \
  --overlay "/Volumes/JXSERVER FULL/ALL JX/BAO CAO/tai-san-lon/payload-static-20461b7" \
  --payload "/Volumes/JXSERVER FULL/ALL JX/BAO CAO/tai-san-lon/payload-static-20461b7"
node tools/kiem/tham-my-nguong.mjs --file docs/qa/ui-v5/tham-my/metrics.json \
  --allow docs/qa/ui-v5/tham-my/allow.json
node backend/test/asset-gate.mjs
node backend/test/tham-my-nguong.mjs
```

Ngưỡng trong `tham-my-nguong.mjs` (fail-closed: thiếu trường đo là FAIL):

- 0 widget chồng lấn, tính cả mobile. Matrix chỉ tính cặp **cả hai đều vẽ** (có nền/ảnh/chữ); khung trong suốt `pointer-events:none` không còn sinh dương tính giả, nên `allow.json` không miễn cặp nào.
- Tin nhắn cuối không chạm đáy khung chat/hàng tab (`chatLast.ok`, đo bằng rect).
- 0 phần tử cắt chữ ngang; cỡ chữ nhỏ nhất ≥ 12; 0 asset 404; 0 ảnh không giải mã; 0 phần tử ra ngoài màn.
- Tương phản panel ≥ 4,5:1, đo percentile trên ảnh chụp: desktop bắt buộc **≥2 selector** (`#jxhud .jx-lv`, `#jxhud .jx-chatbox .jx-tab`), mobile **≥1** (`.dt-chan > b.dt-cap`).
- Vàng: toàn màn ≤ 16% và dải trên ≤ 24% (ratchet A6; baseline 13,64%/21,79% ở 2560).
- Canvas thế giới backing = CSS × min(2, DPR) ± 1 (minimap là thumbnail 128 cố định, không kiểm).
- `metrics.json` có `repoSha` (commit gộp cục bộ, chỉ để tham chiếu), `when` và `composedOf` (sha từng nhánh PR đã gộp để đo). CI không đối chiếu các trường này — đừng dùng làm bằng chứng deploy.

## 2. Bộ đo trình duyệt (chạy tay, trước release)

Cần: `puppeteer-core` (repo hoặc `/tmp/proto-tools`), Brave/Chrome, `server-offline.mjs` ở cổng 3100 và proxy asset ở 3101 (proxy phủ payload ngoài git + gzip để số đo khớp prod).

```
# 1. dữ liệu offline + proxy asset
PORT=3100 node server-offline.mjs &
ASSET_ROOTS="/Volumes/JXSERVER FULL/ALL JX/BAO CAO/tai-san-lon/assets-hop-nhat:/Volumes/JXSERVER FULL/ALL JX/BAO CAO/tai-san-lon/overlay-media-80-100-162" node tools/kiem/asset-proxy.mjs &

# 2. đo 6 cấu hình, ghi đè baseline
BRAVE="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \
  node tools/kiem/tham-my-matrix.mjs \
  --only '["pc1366","pc1920","pc2560","tab768","mb390","pc1366d3"]' \
  --metrics docs/qa/ui-v5/tham-my/metrics.json \
  --out docs/qa/ui-v5/tham-my/shots \
  --hero docs/qa/ui-v5/tham-my/hero-fixture.json
```

`--base` đổi máy chủ (mặc định `http://localhost:3101`), `--api` đổi cổng API (mặc định 3100), `--merge` giữ kết quả cấu hình không chạy lại (mặc định ghi mới). Ảnh chụp theo `{id}-v{5|4}-{W}x{H}-dpr{n}.png`, kèm bản `-t300` để so hoạt ảnh.

So với baseline trong repo: lệch pixel > 1,5% phải giải trình; các trường ngưỡng ở mục 1 phải xanh. Harness cần trình duyệt nên **không** chạy trong CI — CI chỉ chạy cổng đọc `metrics.json` đã commit.

Ma trận tối thiểu trước release (baseline hiện có 6 cấu hình): 1366×768 (DPR1), 1920×1080 (auto), 2560×1440 (auto), 768×1024 (DPR2), 390×844 (DPR2), 1366×768 DPR3, kèm 2 cảnh (thành + bãi quái) và 4 cửa sổ (Nhân vật, Hành trang, Võ công, Nhiệm vụ).

## 3. Ảnh chuẩn trong thư mục này

| File | Nội dung |
|---|---|
| `pc1366-hud.webp` | HUD PC 1366 sau G4/G10 (số HP/MP có pill, tab chat có nền) |
| `pc1920-hud.webp` | HUD 1920 auto 1,43× (dải trên dừng trước minimap) |
| `status-window.png` | Cửa sổ Nhân vật sau G6 (nhãn khớp giá trị, footer không cắt) |
| `skills-window.webp` | Cửa sổ Võ công sau G2 (ruột đục, không thấy bản đồ) |
| `phone390-hud.webp` | HUD mobile 390 (số liệu, tab dưới) |
| `pc2560-hud.webp` | HUD 2560 auto 1,91× (dải trên dừng trước minimap) |
| `tab768-hud.webp` | HUD 768×1024 0,57× (dải trên không chồng minimap) |
| `pc1366-dpr3.webp` | DPR3: canvas kẹp 2 + pixelated, thế giới không mềm |

## 4. Việc phải làm khi thêm ảnh mới

- Ảnh PNG bị `.gitignore` chặn: `git add -f docs/qa/ui-v5/tham-my/<file>.png`.
- Cập nhật `metrics.json` cùng lượt chạy, không chỉnh tay.
- Nếu thêm ngoại lệ overlap, ghi lý do trong `allow.json` và mở issue/ghi chú trong báo cáo.

## 5. Chưa có trong baseline

- Ảnh cảnh bãi luyện công đông quái và phó bản (Phong Hỏa/Viêm Đế): cần tài khoản QA ở đúng bản đồ, chưa chụp trong đợt này.
- FPS máy thật (điện thoại/tablet): mọi số FPS hiện tại là headless trên máy Mac.
