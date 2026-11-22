# Portal Huyền Thiết Khai Phong (v2 · "Sơn mài đêm")

Cổng thông tin chạy trong cùng Worker với game (`backend/src/index.js` gọi `portal()` trước các route game).
HTML render trên server bằng template tự escape, không framework, không bước build ngoài việc băm phiên bản tài nguyên.

## Cấu trúc

```
portal/
  src/
    server.js          router: trang, quản trị, API /api/portal/*, chuyển hướng, tự nhận biết schema DB
    html.js            html`` tự escape, raw(), safeUrl(), định dạng ngày giờ (Asia/Ho_Chi_Minh)
    content.js         hiển thị nội dung bài (## tiêu đề, **đậm**, *nghiêng*, - danh sách, > ghi chú, [link](), ![ảnh]())
    asset-version.js   SINH TỰ ĐỘNG bởi tools/build-assets.mjs — không sửa tay
    views/             site.js (hằng số, SEO), layout.js (khung trang, CSP), art.js (icon SVG),
                       home.js, posts.js, account.js, admin.js, pages.js
  public/
    portal.css         CSS viết tay, @layer, không !important
    app.js             JS dùng chung (menu, form, lọc tin, popup)
    admin.js           JS riêng trang quản trị (soạn bài, xem trước, tải ảnh, khoá tài khoản)
    fonts/             Lora + Be Vietnam Pro (OFL, subset latin + vietnamese)
    img/               hero.svg, mark.svg, og-cover.jpg, icon-*.png — SINH bởi tools/build-art.mjs
  migrations/          SQL cho D1 production (áp thủ công, xem dưới)
  tools/               build-assets.mjs, build-art.mjs
  test/                harness (Worker thật + D1 node:sqlite), test, máy chủ xem thử, chụp màn hình, e2e
```

Toàn bộ hình ảnh là SVG tự dựng. Không còn tài nguyên nào lấy từ site khác (bộ `reference/` cũ đã bị gỡ).

## Trang

| Đường dẫn | Nội dung |
|---|---|
| `/` | Hero, thông báo, tin tức & sự kiện (lọc theo tab), sự kiện đang/sắp diễn ra, đặc sắc, ngũ hành, cẩm nang mới |
| `/tin-tuc/` `/su-kien/` `/huong-dan/` | Danh sách: tìm kiếm, `?tag=`, `?trang-thai=dang-dien-ra\|sap-toi\|da-ket-thuc` (sự kiện), `?muc=tan-thu\|mon-phai\|hoat-dong\|kinh-te\|khac` (cẩm nang) |
| `/<loại>/<slug>/` | Bài viết: mục lục (≥ 3 tiêu đề ##), thẻ, lịch sự kiện, bài liên quan, JSON-LD |
| `/dang-nhap/` `/dang-ky/` | Nhận `?tiep=/tai-khoan/...` hoặc `/admin/...` để quay lại sau đăng nhập |
| `/tai-khoan/` | Tổng quan, `hanh-trinh-tuan/`, `luc-chien/`, `huy-hieu/`, `bao-mat/` |
| `/admin/` | Tổng quan, `bai-viet/` (lọc + phân trang), `bai-viet/moi/`, `bai-viet/<id>/`, `thu-vien/`, `giao-dien/`, `tai-khoan/`, `nhat-ky/`, `preview/<id>/` |

`/weekly.html`, `/luc-chien.html`, `/supporter.html` (và bản không đuôi) chuyển hướng 301 sang trang tài khoản tương ứng.
Ba trang đó vẫn dùng `/src/weekly-page.js`, `/src/power-page.js`, `/src/supporter-page.js` với các id phần tử giữ nguyên.

## Lệnh

Chạy từ thư mục gốc repo:

```bash
node --import ./backend/test/register.mjs --test portal/test/portal.test.mjs   # test (DB v1 và v2)
node --import ./backend/test/register.mjs portal/test/serve.mjs 8787           # máy chủ xem thử, có dữ liệu mẫu
node portal/test/shoot.mjs ra-anh 8787                                          # chụp mọi trang (mobile + desktop)
node portal/test/e2e.mjs 8787                                                   # kiểm tra tương tác trên trình duyệt
node portal/tools/build-assets.mjs                                              # BẮT BUỘC sau khi sửa portal.css / app.js / admin.js
node portal/tools/build-art.mjs                                                 # sinh lại hình ảnh (cần Playwright)
```

`serve.mjs` ghi cookie quản trị / người chơi mẫu vào `portal/test/.cookies.json` (đã gitignore) để chụp các trang cần đăng nhập.

## Migration D1

Production (`vltk-web`) áp migration bằng `wrangler d1 migrations apply` từ `portal/migrations/` (bảng `d1_migrations`,
kiểm ngày 22/11/2026: 28 dòng, đến `0028_cms_revisions.sql`). Các file `0020`–`0028` trong repo được lấy nguyên văn
từ nhánh `chore/go-release-proof` để khớp đúng tên trong sổ đó. Staging dùng chuỗi riêng `backend/staging-migrations/`.

Code tự đọc `PRAGMA table_info(portal_posts)`: nếu DB chưa có `category`, `tags`, `pinned`, `starts_at`, `ends_at`
thì các tính năng tương ứng tự tắt (admin hiện thông báo).

| File | Production `vltk-web` | Staging `vltk-web-staging` |
|---|---|---|
| `0028_cms_revisions.sql` (thêm `starts_at`, `ends_at` + bảng CMS) | Đã áp, có trong sổ | — |
| `0029_portal_v2.sql` (`category`, `tags`, `pinned` + chỉ mục) | Cột đã thêm tay 21/11, **chưa ghi sổ**, thiếu chỉ mục `portal_posts_pinned` | Đã áp dưới tên `backend/staging-migrations/0028_portal_v2.sql` |

**Bắt buộc trước lần `migrations apply` tới trên production** (nếu không lệnh sẽ dừng ở ALTER trùng cột), từ thư mục `backend/`:

```bash
npx wrangler d1 execute vltk-web --remote --command="CREATE INDEX IF NOT EXISTS portal_posts_pinned ON portal_posts(type, status, pinned, published_at); INSERT INTO d1_migrations(name) VALUES ('0029_portal_v2.sql')"
```

Các test chặn tái diễn (chạy bằng `npm run test:config`, `npm test` và trong CI):
- `backend/test/migration-ledger.mjs`: file mới phải có số lớn hơn số cuối trong sổ production.
- `backend/test/schema-coverage.mjs`: code không được dùng bảng mà repo không tạo.
- `backend/test/wrangler-config.mjs`: cấu hình deploy phải có realm, binding, cổng staging và `minify`.

## Bảo mật

- Mọi giá trị chèn vào `html``...``` đều được escape; chỉ `raw()` và nội dung đã qua `renderContent()` mới chèn thẳng.
- Link/ảnh chỉ nhận đường dẫn nội bộ `/...` hoặc `https://` (`safeUrl`).
- CSP: `script-src 'self'`, không script nội tuyến; font và ảnh đều tự host.
- API ghi giữ nguyên kiểm tra cùng nguồn (`sameOriginWrite`), giới hạn tần suất đăng nhập/đăng ký, khoá tài khoản và thu hồi phiên.
