# A-F11 — `docs/` nặng repo: đo và phương án (26/11/2026)

Chỉ đo và đề xuất; CHƯA xóa/di chuyển gì. Quyết định thuộc chủ dự án.

## Số đo (cây `main`, file git theo dõi)
- `docs/`: 571 file, 198 MB. `git count-objects`: pack 320 MiB (lịch sử).
- Ảnh (`.png`/`.webp`): 185 file, ≈ 190 MB = ~96% dung lượng `docs/`.

| Thư mục | Ảnh | Còn lại |
|---|---|---|
| `docs/CHUAN-HOA` | 128,4 MB | 1,7 MB |
| `docs/qa` | 34,4 MB | — |
| `docs/AUDIT-ONLINE-20261113-2237` | 15,0 MB | 6,2 MB |
| `docs/FINAL-INTEGRATION-20261114` | 11,9 MB | — |

Danh sách đầy đủ kèm sha256: `claude/A-F11-image-manifest-20261126.tsv`.

## Ai đọc `docs/`
- **Fixture bắt buộc (KHÔNG đụng):** `docs/CHUAN-HOA/*.json|txt` (≈ 20 test `backend/test/*` và `tools/chuan-hoa`), `docs/qa/ui-v5/tham-my/{metrics,allow,hero-fixture}.json` (`asset-sw-visual`, `hud-readout`), `docs/AUDIT-ONLINE-20261113-2237/xa-phu*-source.json` và `docs/FINAL-INTEGRATION-20261114/group3-carriage-source.json` (hash ghim trong `backend/src/travel-catalog.json`).
- **Ảnh:** chỉ là ĐẦU RA của `tools/kiem/*` (`page.screenshot({path:'docs/...png'})`) và `tools/kiem/tham-my-matrix.mjs --out`. Không test/mã nào đọc ảnh (đã grep `backend/test`, `backend/src`, `tools`). Còn được trích trong các `.md` làm bằng chứng (đường dẫn sẽ gãy nếu ảnh rời cây).
- `docs/` đã nằm trong `.assetsignore` → không vào bundle deploy; chỉ tốn dung lượng clone/CI.

## Phương án
| # | Cách | Thu nhỏ clone? | Rủi ro / chi phí |
|---|---|---|---|
| 1 | Xóa ảnh khỏi cây, giữ manifest (path+sha256) | KHÔNG (lịch sử vẫn giữ 320 MiB) | `.md` dẫn ảnh bị gãy; mất bằng chứng nếu không lưu bản ngoài |
| 2 | Chuyển ảnh ra kho ngoài (ổ/Drive/R2) + manifest, xóa khỏi cây | KHÔNG (như 1) | Cần chốt chỗ lưu và ai giữ; `tools/kiem` vẫn ghi vào `docs/` → thêm `docs/**/*.png` vào `.gitignore` để khỏi commit lại |
| 3 | Git LFS cho `docs/**/*.png` (+ `git lfs migrate`) | Có, nếu migrate lịch sử | Viết lại lịch sử; cần quota LFS trên GitHub; CI/clone phải có LFS |
| 4 | `git filter-repo` bỏ ảnh khỏi lịch sử | Có (đáng kể) | PHÁ HỦY: đổi mọi hash, mọi nhánh/PR/worktree phải clone lại, release gate theo SHA phải ghi lại; chỉ làm khi chủ dự án ra lệnh và có bản sao lưu |

## Đề xuất
1. Làm **2** trước (an toàn, đảo ngược được): chốt nơi lưu ngoài; chép 185 ảnh ra đó, đối chiếu sha256 theo manifest; rồi PR xóa khỏi cây + `.gitignore` cho ảnh đầu ra + sửa `.md` dẫn ảnh sang manifest.
2. **Không** làm 3/4 cho tới khi có lệnh riêng; chỉ cần nếu mục tiêu là thu nhỏ clone, và phải chốt trước thời điểm không có PR/release đang mở (hiện còn nhánh `claude/practical-ritchie-xm83xa`).
3. Giữ nguyên toàn bộ `.json/.txt/.md` ở trên.

Việc cần chủ dự án chọn: nơi lưu ngoài (phương án 2) và có muốn thu nhỏ lịch sử (3/4) hay không.
