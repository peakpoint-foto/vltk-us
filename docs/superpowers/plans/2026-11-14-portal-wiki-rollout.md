# Portal và wiki — kế hoạch triển khai theo phần

> Dành cho người thực thi: đọc thiết kế trước, làm tuần tự từng nhiệm vụ với checkpoint kiểm thử và review. Đây là kế hoạch, chưa phải lệnh triển khai. Không tự mở thêm agent hoặc thay đổi production từ tài liệu này.

**Goal:** Nâng cấp portal hiện tại để phục vụ người mới và người đang chơi, dùng chung nguồn dữ liệu đã xác minh cho wiki và tra cứu game.

**Architecture:** Giữ Worker SSR và JavaScript hiện tại. Catalog công khai sinh từ nguồn game đã kiểm chứng; CMS giữ bài biên tập, D1 giữ lịch và quyền nội dung. Adapter giữ hợp đồng tra cứu client cũ.

**Tech Stack:** JavaScript ESM, Cloudflare Workers/Assets, D1, R2; Node test/assert theo bộ kiểm thử dự án; trình duyệt thật cho luồng sử dụng và đo hiệu năng.

**Spec:** `docs/superpowers/specs/2026-11-14-portal-wiki-design.md`.

**Trạng thái:** Người dùng đã duyệt thiết kế/kế hoạch và yêu cầu bắt đầu. Tiến độ và bằng chứng tại `docs/portal-wiki/progress.md`; chưa có lịch phát hành cam kết.

## Ràng buộc chung

- Giữ tài khoản, `/play/`, hợp đồng API game và các URL cẩm nang hiện có.
- Không đổi công thức game hoặc sao chép thông số bằng tay vào wiki.
- Chỉ public dữ liệu `verified`, không công khai manifest nội bộ.
- Không cấp `users.admin` cho biên tập viên.
- Không cache chung HTML cá nhân hoặc bản nháp.
- Không thêm framework frontend hoặc dịch vụ tìm kiếm ngoài ở MVP.
- Không sửa file đang thay đổi ngoài phạm vi. Tại lúc lập kế hoạch, `src/game/main.js` có thay đổi chưa commit và nhiều file chưa được theo dõi; kiểm tra lại khi thực thi.
- Thay đổi schema chỉ thêm; đối chiếu lịch sử migration trước khi chọn số thứ tự.
- Test placeholder/file rỗng không được tính là bằng chứng đạt. Một số file trong `backend/test` hiện chỉ có 1 byte; phải chọn đúng test có assertion và xem số bài thực sự chạy.
- Mỗi nhiệm vụ kết thúc bằng review phần thay đổi và commit chỉ các file thuộc nhiệm vụ đó. Không dùng `git add .`.

## Các mốc và phụ thuộc

| Phần | Đầu ra review được | Phụ thuộc | Ước lượng sơ bộ |
|---|---|---|---|
| A | Baseline và bản đồ nguồn/schema | Không | 1–2 ngày công |
| B | Catalog công khai, validator, adapter tương thích | A | 3–5 ngày công |
| C | Wiki SSR, tìm kiếm, lịch, SEO | B | 3–5 ngày công |
| D | Trang chủ mới và mobile, tối ưu tài nguyên | A; liên kết đầy đủ sau C | 3–4 ngày công |
| E | Quyền CMS, revision, tám bài đã đối chiếu | B/C | 3–5 ngày công |
| F | Hồi quy, staging, rollback, phát hành | B–E | 2–3 ngày công |

Tổng 15–24 ngày công cho một người thực thi, chưa tính thời gian chờ duyệt hình ảnh/nội dung và thời gian sửa dữ liệu nguồn lớn. Đây là ước lượng lập kế hoạch, cập nhật sau phần A. Cân nhắc phát hành D trước wiki nếu B cần kiểm chứng thêm; không bật liên kết tới trang chưa có.

## Bản đồ file

Các đường dẫn sau tính từ `WEB VERSION`. Tên module mới là đề xuất cố định cho lần thực thi này; nếu thay phải cập nhật hợp đồng và test cùng lúc.

| File | Trách nhiệm |
|---|---|
| `tools/wiki/build-catalog.mjs` (mới) | Lệnh sinh catalog, dừng khi dữ liệu không hợp lệ |
| `tools/wiki/source-manifest.json` (mới) | Nguồn được phép, hash và bằng chứng xác minh; không public |
| `tools/wiki/adapters.mjs` (mới) | Ánh xạ nguồn runtime sang kiểu dữ liệu công khai |
| `backend/src/wiki/schema.js` (mới) | Kiểm schema, khóa, liên kết và allowlist |
| `backend/src/wiki/catalog.js` (mới) | Đọc catalog đã build, tìm entry theo key |
| `backend/src/wiki/catalog.generated.json` (mới) | Artifact đã kiểm chứng, không sửa thủ công |
| `backend/src/wiki/legacy.js` (mới) | Xuất cấu trúc tra cứu cũ, giữ ID |
| `backend/src/wiki/search.js` (mới) | Chuẩn hóa và xếp hạng tìm kiếm |
| `backend/src/wiki/public-schedule.js` (mới) | Chọn trường lịch công khai và trạng thái nguồn |
| `portal/src/wiki-server.js`, `wiki-view.js` (mới) | Route, HTML, trạng thái lỗi và metadata wiki |
| `portal/public/wiki.css`, `wiki.js` (mới) | Bố cục và nâng cấp tương tác wiki |
| `portal/src/cms-policy.js`, `cms-revisions.js` (mới) | Quyền nội dung và revision/duyệt bài |
| `portal/src/server.js`, `view.js`, `reference-view.js` (sửa) | Tích hợp wiki, CMS và trang chủ |
| `portal/src/character-view.js`, `portal/public/app.js` (sửa) | Tải gallery theo nhu cầu, điều hướng |
| `portal/tools/build-css.mjs`, `portal/src/asset-version.js` (sửa/sinh lại) | Bundle và version tài nguyên |
| `backend/src/api/tracuu.js`, `backend/src/lich.js` (sửa có kiểm soát) | Nguồn chung, giữ tương thích |
| `backend/wrangler.toml`, `backend/wrangler.staging.toml` (sửa) | Cờ phát hành và route `/wiki` qua Worker |
| `.assetsignore`, `_headers` (kiểm tra/sửa khi cần) | Chặn tài nguyên nội bộ, cache đúng loại |
| `portal/test/wiki-*.test.mjs`, `portal/test/cms-policy.test.mjs` (mới) | Hợp đồng, route, quyền, cache |

Migration CMS là một cặp file mới trong hai thư mục migration. Số cuối quan sát hiện là production 0013, staging 0017; không cố định số 0014/0018 vì có công việc game đang diễn ra. Nhiệm vụ E1 ghi tên chính xác sau khi khóa schema tại thời điểm thực thi.

## A1. Đo baseline và xác nhận môi trường

**Files:** tạo `docs/portal-wiki/baseline-2026-11-14.md`, `docs/portal-wiki/source-inventory.md`, `docs/portal-wiki/evidence/`; đọc cấu hình và các báo cáo hiện có.

**Interfaces:** đầu vào là revision workspace, Worker đang chạy và bộ nguồn; đầu ra là bảng evidence gồm revision, thời gian đo, profile mạng, route, metric và đường dẫn chứng cứ.

- [ ] Ghi `git status --short`, HEAD, phiên bản Node/Wrangler và các file ngoài phạm vi đang thay đổi.
- [ ] Xác định revision deployed độc lập với HEAD local; nếu chưa biết ghi “chưa xác minh”, không gắn số đo live cho local.
- [ ] Đọc `backend/test/register.mjs` và loader; chạy bộ portal hiện có, lưu exit code và số assertion thực chạy.
- [ ] Đo `/`, `/huong-dan/`, một bài thật, đăng nhập/tài khoản trên staging hoặc môi trường xác định; không dùng tài khoản production của người chơi.
- [ ] Chạy 5 lượt tải mới mỗi trang trên cùng profile mobile; lưu transfer, waterfall, LCP, CLS, lỗi console và screenshot.
- [ ] Lập danh sách nguồn cho 159 mục: source ID, file/consumer runtime, trạng thái đối chiếu, khả năng public. Đếm thiếu nguồn và trùng ID.
- [ ] Kiểm tra schema/migration ledger thực của staging và production bằng thao tác chỉ đọc; không áp migration.
- [ ] Ghi lại baseline, rủi ro đã chứng minh, phạm vi mẫu; review và commit tài liệu A.

Lệnh test hiện có chạy từ gốc WEB VERSION:

```powershell
node --import ./backend/test/register.mjs portal/test/portal.test.mjs
```

Không sử dụng `portal/tools/check-render.mjs` làm gate duy nhất: fixture hiện đọc migration đầu nhưng cần đối chiếu migration SEO trước khi tin kết quả.

**Nghiệm thu A:** có số đo tái lập và bản đồ nguồn; biết bài test nào thực sự chạy. Thiếu quyền đọc live không cản thiết kế local nhưng phải ghi rõ là chưa có baseline production.

## B1. Schema, validator và catalog build

**Files:** các module `tools/wiki/*`, `backend/src/wiki/schema.js`, `catalog.js`, `catalog.generated.json`; test `portal/test/wiki-catalog.test.mjs`.

**Interfaces:**

```js
// Các chữ ký là hợp đồng dự kiến, chưa phải mã đã được tạo.
validateCatalog(catalog); // -> {ok:boolean, errors:Array<{code,key?,field?}>}
buildCatalog({sources, manifest, generatedAt}); // -> Catalog; lỗi thì throw
getEntry(catalog, key); // -> Entry | null
```

- [ ] Tạo fixture hai thực thể map/item đã xác minh và một thực thể `needs-review`; không dùng toàn bộ dữ liệu thật để che lỗi edge case.
- [ ] Viết test trùng key, đích relation không tồn tại, trường bí mật, ngày xác minh thiếu, alias không phải chuỗi và asset ngoài allowlist; chạy để thấy thất bại đúng lý do.
- [ ] Implement allowlist theo spec, giữ manifest nội bộ, canonical serialization để hash không đổi khi thứ tự input đổi.
- [ ] Viết adapter riêng cho từng nhóm nguồn đã truy vết ở A. Chuyển tên loại bản đồ sang tiếng Việt; không lấy mã animation làm nội dung.
- [ ] Sinh báo cáo những mục bị giữ lại để review, không nuốt lỗi build hoặc tự đánh dấu verified.
- [ ] Chạy lại validator, sinh hai lần từ cùng input, so sánh dataVersion và nội dung chuẩn hóa.
- [ ] Đảm bảo `.assetsignore` loại tools/backend và file nội bộ; test request đường dẫn manifest không lấy được.
- [ ] Review diff catalog với nguồn, ghi số mục đã xác minh và commit B1.

Ví dụ assertion bắt buộc trong `wiki-catalog.test.mjs` (fixture `duplicateCatalog` chứa hai entry trùng key):

```js
const result = validateCatalog(duplicateCatalog);
assert.equal(result.ok, false);
assert.ok(result.errors.some(e => e.code === 'DUPLICATE_KEY'));
assert.equal(getEntry(validCatalog, 'item:missing'), null);
assert.equal(buildCatalog({sources, manifest, generatedAt:'2026-11-14T00:00:00Z'}).dataVersion,
  buildCatalog({sources, manifest, generatedAt:'2026-11-15T00:00:00Z'}).dataVersion);
```

Run: `node --test portal/test/wiki-catalog.test.mjs`.

**Nghiệm thu B1:** không có entry public thiếu nguồn hoặc ngày xác minh, build lỗi không thay artifact đang dùng; số public không phải mục tiêu cần ép đủ 159.

## B2. Adapter tra cứu game và lịch có nguồn rõ

**Files:** `backend/src/wiki/legacy.js`, `public-schedule.js`, `backend/src/api/tracuu.js`, `backend/src/lich.js`; test `portal/test/wiki-compat.test.mjs`, `wiki-schedule.test.mjs`.

**Interfaces:**

```js
toLegacyCatalog(catalog, privateLegacyEntries); // -> {v,luc,nhom}
readSchedule(env, now); // -> {source,serverTime,timezone,items}; đọc nguồn, không chứa tiến độ nhân vật
toPublicSchedule(schedule); // -> cùng metadata và các trường public theo spec
```

- [ ] Capture hợp đồng client từ renderer `src/game/huongdan.js`; test ID nhóm/mục, icon, loại block `noi`, tìm kiếm và timestamp.
- [ ] Test catalog mới không làm mất các mục game chưa được public; giữ dữ liệu legacy riêng cho những mục này.
- [ ] Implement adapter sau cờ `PORTAL_WIKI_SHARED_CLIENT_ENABLED=0`; giữ API yêu cầu đăng nhập.
- [ ] Test GET không có cookie tới API tra cứu game vẫn bị từ chối; public wiki dùng module riêng.
- [ ] Refactor đọc lịch để phân biệt D1 lỗi với bảng rỗng; adapter cũ bảo toàn hành vi game nếu cần, public không giả trạng thái thành công.
- [ ] Test giờ 23:59 → 00:00 UTC+7, hoạt động tắt, nhiều mốc giờ, giờ không hợp lệ, lỗi D1 và lịch mặc định có nhãn.
- [ ] Kiểm tra màn tra cứu game bằng trình duyệt trên staging với cờ bật rồi tắt; review và commit B2.

Assertion chính:

```js
assert.deepEqual(toLegacyCatalog(catalog, []).nhom.map(g => g.id), expectedGroupIds);
const unavailable = await readSchedule(failingDbEnv, fixedNow);
assert.equal(unavailable.source, 'unavailable');
assert.deepEqual(toPublicSchedule(unavailable).items, []);
```

Run: `node --test portal/test/wiki-compat.test.mjs portal/test/wiki-schedule.test.mjs`.

**Nghiệm thu B2:** cả public và game dùng cùng phần dữ liệu xác minh; client cũ không đổi quyền truy cập hoặc hình dạng dữ liệu.

## C1. Wiki SSR, tìm kiếm và liên kết

**Files:** `backend/src/wiki/search.js`, `portal/src/wiki-server.js`, `wiki-view.js`, `portal/public/wiki.css`, `wiki.js`, tích hợp `portal/src/server.js`, `view.js`; hai file Wrangler; tests `wiki-search.test.mjs`, `wiki-routes.test.mjs`.

**Interfaces:**

```js
normalizeSearch(text); // -> string
searchCatalog(catalog, {q,kind,page,pageSize:20}); // -> {items,total,page}
wikiRoute(request, env, ctx, catalog); // -> Response | null
renderWikiEntry(entry, relatedEntries, publishedGuides); // -> HTML string, mọi giá trị được escape
```

- [ ] Viết test tìm `tho dia phu` ra `Thổ địa phù`, đ/Đ và Unicode tổ hợp; kiểm tra ranking và phân trang ổn định.
- [ ] Implement giới hạn q 120 ký tự, 20 kết quả/trang, nhóm hợp lệ; trả 400 cho đầu vào sai, không xây SQL bằng nối chuỗi input.
- [ ] Viết test guest mở entry, search khi không có JS, 404, slug cũ 301, query độc hại không thành HTML thực thi.
- [ ] Implement router và view theo spec, phân biệt rỗng với lỗi dữ liệu; không đưa data manifest vào HTML/JSON.
- [ ] Thêm `/wiki` và `/wiki/*` vào `run_worker_first` ở cả staging/production; xác minh request trực tiếp và reload URL sâu.
- [ ] Thêm metadata/canonical/sitemap chỉ cho dữ liệu verified; noindex search và preview.
- [ ] Public API lịch trả lỗi có kiểm soát, UI giữ phần nội dung khác khi lịch lỗi; refresh tối đa mỗi 30 giây khi tab đang mở.
- [ ] Dùng asset route hiện tại cho wiki.css/wiki.js, cập nhật build/version, không sửa CSS bundle sinh ra bằng tay.
- [ ] Chạy test và luồng trình duyệt desktop/mobile; review và commit C1.

Assertion mẫu:

```js
assert.equal(normalizeSearch('  ĐƯỜNG   MÔN '), 'duong mon');
assert.equal(searchCatalog(catalog, {q:'tho dia phu',page:1,pageSize:20}).items[0].name, 'Thổ địa phù');
assert.doesNotMatch(renderWikiEntry(xssEntry, [], []), /<script>alert\(1\)<\/script>/);
```

Run pure tests: `node --test portal/test/wiki-search.test.mjs`.
Run Worker tests: `node --import ./backend/test/register.mjs --test portal/test/wiki-routes.test.mjs`.

**Nghiệm thu C1:** người chưa đăng nhập đọc/tìm được wiki; ít nhất một entry mỗi nhóm đã xác minh có trang hoàn chỉnh; deep link và game vẫn hoạt động.

## C2. Cache, cập nhật nội dung và SEO

**Files:** `wiki-server.js`, `server.js`, `view.js`, `_headers`; test `portal/test/wiki-cache.test.mjs`.

**Interfaces:** cache HTML chỉ dùng cho guest, key gồm route/catalog version/content revision; JSON public không có cookie hoặc dữ liệu cá nhân.

- [ ] Viết test hai phiên người dùng không nhận HTML của nhau; preview không xuất hiện qua URL public, sitemap hay cache.
- [ ] Test thay dataVersion tạo cache key mới và ETag mới; `If-None-Match` đúng trả 304 không body.
- [ ] Test bài vừa bị ẩn bị chặn trước cache, hẹn giờ chưa đến không lọt ra public.
- [ ] Implement cache tối đa 60 giây cho guest HTML, 30 giây lịch; bỏ qua cache khi lỗi, có Set-Cookie hoặc quyền riêng.
- [ ] Cấu hình asset hash/cache dài; kiểm chứng header trên staging vì `_headers` không áp thay cho phản hồi Worker.
- [ ] Crawl sitemap, liên kết nội bộ và canonical; lưu danh sách lỗi bằng 0 cho phạm vi phát hành; review và commit C2.

Ví dụ assertion từ fixture HTTP thật của test:

```js
assert.match(previewResponse.headers.get('cache-control'), /no-store/);
assert.equal(publicJsonResponse.headers.get('set-cookie'), null);
assert.equal(hiddenArticleResponse.status, 404);
assert.equal(notModifiedResponse.status, 304);
assert.equal(await notModifiedResponse.text(), '');
```

Run: `node --import ./backend/test/register.mjs --test portal/test/wiki-cache.test.mjs`.

## D1. Trang chủ, mobile và tài nguyên

**Files:** `reference-view.js`, `character-view.js`, `view.js`, `app.js`; CSS nguồn hiện có; build CSS; test `portal/test/portal.test.mjs`; tài liệu chứng cứ `docs/portal-wiki/evidence/`.

**Interfaces:** trang chủ nhận published posts, public schedule và entry links; dữ liệu không khả dụng có trạng thái thay thế theo spec.

- [ ] Dựng bản xem trước 375px và 1440px theo thứ tự nội dung đã chốt; dùng asset thật hiện có.
- [ ] Review hierarchy: Chơi ngay/Bắt đầu chơi/tìm wiki nhìn thấy sớm; không để gallery đẩy công cụ tra cứu xuống cuối trang.
- [ ] Implement layout theo cờ `PORTAL_V2_ENABLED`, giữ renderer cũ làm rollback trong giai đoạn chuyển tiếp.
- [ ] Gallery chỉ tải phái đầu; ảnh các phái còn lại nạp khi chọn/gần viewport. Giữ kích thước vùng ảnh để tránh layout shift.
- [ ] Thay test “22 ảnh đều nằm trong HTML” bằng kiểm tra đủ 22 portrait trong manifest và mọi phái đều chọn được; kiểm tra network không tải tất cả ngay ban đầu.
- [ ] Kiểm tra focus, tab, Esc, zoom 200%, reduced motion, loading/error/empty, 375/390/768/1280/1440px.
- [ ] Đo lại 5 lượt cùng profile A, đối chiếu budget trong spec; tối ưu ảnh/CSS theo waterfall, không hạ chất lượng hình ảnh chỉ để tăng điểm tổng hợp.
- [ ] Chạy bộ portal hiện có và luồng vào `/play/`; review screenshot trước/sau và commit D1.

**Nghiệm thu D1:** mobile không tràn ngang toàn trang, thao tác chính không bị che, budget transfer đạt; ghi rõ lab/field và không tuyên bố INP thực tế khi chưa có dữ liệu.

## E1. Quyền CMS, revision và migration

**Files:** `portal/src/cms-policy.js`, `cms-revisions.js`, `cms-api.js`, `cms-view.js`, `server.js`, `portal/public/cms.js`; migrations production `0014_cms_revisions.sql`, staging `0018_cms_revisions.sql` (chưa áp remote); policy được kiểm cả ở service `cms-revisions.test.mjs` và HTTP `cms-routes.test.mjs`, tránh test trùng ở một file policy riêng.

**Interfaces:**

```js
contentRole(env,user); // -> guest | player | editor | admin
requireContent(env,user); // -> role hoặc 403
canPublish(user); // -> boolean; admin hiện có
saveRevision(env,user,{id,expectedRevision,post}); // -> {id,revision} hoặc conflict 409
restoreRevision(env,user,{id,revision,expectedRevision,publish}); // -> revision mới; publish=true chỉ admin
```

- [x] Ghi tên migration cụ thể sau khi đối chiếu ledger A; migration tạo `portal_roles`, `portal_post_entities`, `portal_post_revisions` và revision counter, trường thời gian sự kiện.
- [ ] Test nâng cấp từ schema đang dùng và tạo schema sạch; hai chuỗi staging/production đạt cùng cấu trúc logic.
- [x] Viết test player bị từ chối, editor chỉ sửa nháp, editor không xuất bản/khóa tài khoản/gán quyền game, admin xuất bản được.
- [x] Implement kiểm tra quyền ở tất cả endpoint CMS cũ và mới; không chỉ ẩn nút giao diện.
- [x] Test hai người cùng expectedRevision: một thành công, một nhận 409; không mất nội dung.
- [x] Khi editor sửa bài public, lưu nháp revision riêng; test người đọc vẫn thấy bản public cũ đến khi admin duyệt.
- [x] Thêm preview `noindex/no-store`, lịch sử và khôi phục thành revision mới, không xóa lịch sử cũ.
- [x] Test giao dịch publish cập nhật nội dung + revision + audit nguyên tử; rollback do lỗi không tạo bản nửa chừng.
- [ ] Diễn tập chạy Worker cũ với schema mới trên local/staging; review và commit E1.

Assertion mẫu:

```js
assert.equal(await contentRole(env, editor), 'editor');
assert.equal(canPublish(editor), false);
assert.equal(canPublish(admin), true);
assert.equal(secondConcurrentSave.status, 409);
assert.equal(await publicArticleTitle(), 'Bản đã xuất bản');
```

Run: `node --import ./backend/test/register.mjs --test portal/test/cms-revisions.test.mjs portal/test/cms-routes.test.mjs`. Browser: `node tools/wiki/check-cms-browser.mjs` với preview riêng.

## E2. Bộ nội dung đầu và rà soát bảo mật

**Files:** `portal/docs/` cho bản nội dung đã duyệt; `docs/portal-wiki/content-matrix.md`, `security-evidence.md`; sửa module auth/upload đúng phạm vi phát hiện.

- [ ] Lập ma trận tám bài trong spec: URL hiện có, nguồn kiểm chứng, người duyệt, ngày/phiên bản áp dụng, entity liên quan.
- [ ] Sửa câu chữ theo hành động cụ thể; loại thông tin PC chưa xác minh và lời hứa tính năng chưa có.
- [ ] Nhập nháp vào staging, xem trước mobile; bảo toàn tác giả/slug/bản hiện có khi cập nhật.
- [ ] Kiểm thử CSRF khác Origin, thiếu/null Origin, upload giả MIME/quá dung lượng, URL nguy hiểm, quyền từng API và thu hồi phiên.
- [ ] Nếu phát hiện lỗi, viết test tái hiện trước khi sửa; không đổi thuật toán mật khẩu hoặc toàn bộ auth trong đợt portal nếu chưa có thiết kế riêng.
- [ ] Kiểm tra giới hạn thử theo IP/tài khoản không khiến kẻ ngoài khóa vĩnh viễn người dùng; kiểm tra audit không lưu bí mật.
- [ ] Xác minh không truy cập được docs/source/manifest/backup qua asset hosting. Không tính `robots.txt` là kiểm soát truy cập.
- [ ] Review và commit E2; nội dung production chỉ xuất bản trong đợt F được cho phép.

**Nghiệm thu E:** tám bài có bằng chứng đối chiếu; không còn lỗi mức nghiêm trọng/cao chưa xử lý trong phạm vi đã kiểm, và báo cáo nói rõ phần nào chưa kiểm. Không khẳng định toàn hệ thống tuyệt đối an toàn.

## F1. Staging, phát hành từng cờ và rollback

**Files:** `docs/portal-wiki/release-runbook.md`, `release-evidence.md`; cấu hình Worker và artifact catalog/version của đợt phát hành.

- [ ] Đóng băng release artifact: commit, Worker version, catalog hash, revision nội dung, migration đã áp, cấu hình flags.
- [ ] Sao lưu DB theo quy trình đang dùng, xác minh khôi phục trên bản tách biệt; không ghi đè DB game đang chạy để thử.
- [ ] Chạy toàn bộ test portal/wiki/CMS và bộ test game có nội dung liên quan tra cứu, lịch, đăng nhập, đổi mật khẩu, vào game.
- [ ] E2E staging: khách đọc wiki → tìm không dấu → mở bài; đăng ký → vào game; editor sửa nháp → admin xuất bản; sửa lịch → portal/game thấy nguồn tương ứng.
- [ ] Diễn tập tắt từng cờ và quay về artifact trước; kiểm tra tài khoản/nhân vật không đổi và schema mới vẫn dùng được với mã cũ.
- [ ] Tạo bản phát hành review được gồm screenshot, số đo, test log, diff dữ liệu và checklist rollback; chỉ triển khai khi có quyền phát hành phù hợp từ người dùng.
- [ ] Bật portal V2 trước; bật wiki sau khi route/data/content đạt; bật shared-client cuối sau test tương thích.
- [ ] Kiểm tra ngay sau từng bước: HTTP 5xx, auth, cache người dùng, dữ liệu wiki/game, số byte tải, liên kết 404. Dừng bước tiếp theo nếu phát hiện sai lệch.
- [ ] Theo dõi tại mốc 15 phút, 24 giờ và 7 ngày theo trách nhiệm vận hành được giao; không tự tạo automation chỉ từ kế hoạch này.

Điều kiện rollback ngay: lộ dữ liệu riêng/quyền CMS sai; đăng nhập hoặc vào game hỏng; sai dữ liệu được xác minh; trang trọng yếu liên tục 5xx. Hiệu năng vượt budget trên cùng profile thì dừng mở rộng và sửa trước khi tiếp tục. Lỗi wiki độc lập: tắt wiki trước, không rollback DB game. Nếu bản game bị rollback, chọn catalog tương ứng hoặc tắt wiki để tránh thông tin sai phiên bản.

## Ma trận nghiệm thu cuối

| Yêu cầu | Nhiệm vụ chứng minh |
|---|---|
| Hai hành trình người dùng | D1, F1 |
| Dữ liệu dùng chung và có nguồn | A1, B1, B2 |
| Không mất tương thích game | B2, F1 |
| Wiki public, tìm kiếm không dấu, SSR | C1 |
| Lịch không giả trạng thái/thời gian | B2, C1 |
| Cache đúng và SEO không lộ nháp | C2, E1 |
| Mobile/accessibility/hiệu năng | D1 |
| Nội dung và quyền tách khỏi GM | E1, E2 |
| Migration và rollback an toàn | A1, E1, F1 |

## Điểm bắt đầu sau khi duyệt

Thực hiện A1, trình baseline và kiểm kê nguồn trước khi quyết định khối lượng công khai của wiki. Sau đó làm B1 với một nhóm dữ liệu nhỏ đã xác minh, đồng thời chuẩn bị bản xem trước trang chủ để duyệt hình ảnh. Không cần chờ toàn bộ dữ liệu vật phẩm/kỹ năng hoàn chỉnh mới kiểm chứng kiến trúc.
