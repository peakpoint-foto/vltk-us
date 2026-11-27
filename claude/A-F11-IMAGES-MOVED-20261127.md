# Ảnh bằng chứng đã chuyển ra ngoài repo (A-F11, 27/11/2026)

185 ảnh `.png`/`.webp` (≈ 190 MB) từng nằm trong `docs/` đã được chuyển sang `E:/vltk-docs-images/` (cùng đường dẫn tương đối, ví dụ `E:/vltk-docs-images/docs/CHUAN-HOA/ba-lang-combat-death.png`).

- Danh sách + sha256: `claude/A-F11-image-manifest-20261126.tsv` (bản sao `E:/vltk-docs-images/MANIFEST.tsv`). Đã đối chiếu 185/185 khớp sha256 (kích thước + sha256) trước khi xóa khỏi cây, và đối chiếu lại ngày 27/11/2026.
- Ảnh còn trong LỊCH SỬ git (xem được ở commit trước PR này); lịch sử chưa bị viết lại.
- Các `.md` trong `docs/` dẫn ảnh bằng đường dẫn cũ: tra ảnh ở kho ngoài. `docs/` nằm trong `.gitignore` nên ghi chú này để ở `claude/` (file trong `docs/` phải `git add -f`).
- `.gitignore` bỏ qua `docs/**/*.png|webp` để `tools/kiem/*` ghi ảnh mới mà không bị commit nhầm. Muốn lưu một ảnh mới làm bằng chứng thì chép ra kho ngoài và thêm vào manifest.
- Không test/mã nào đọc ảnh; mọi `.json/.txt/.md` làm fixture giữ nguyên.
