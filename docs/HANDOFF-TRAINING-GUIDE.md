# Bàn giao hướng dẫn bản đồ luyện công — 14/11/2026

Nhánh phase/server1-map-npc-drop. RED4db7c80 ghi nhận thiếu helper và nhãn thưởng bãi chung không phản ánh hành vi Worker. GREEN:ded648f. Staging:2101ef80-58c3-4234-b521-81d6eb891f29. Không đổi server1, dữ liệu nhân vật, hình học map, spawns, droprate hoặc công thức thưởng.

## Lỗi được sửa

Menu Xa phu dùng alignZoneLevels từ các phase trước, nhưng thẻ Map luyện cấp của Hướng dẫn hoạt động vẫn tải map-luyen-cap.json sinh từ dải cấp web cũ.46dòng nhưng chỉ26map khác nhau; một map bị lặp theo band,12bãi có thể đi bị bỏ sót. Dược Vương Cốc ghi1–10 thay vì15; Dương Trung động190–200 thay vì85; Mạc Cao Quật170–180 thay vì95. Công cụ được ghi trong comment để tái sinh đã không tồn tại trong worktree.

Đã thay bằng38bãi trực tiếp, mỗi mã một lần,36bãi theo NpcAutoLevel của nguồn và2bãi Hoa Sơn/Tuyết Báo theo sourceLevelRange đã kiểm region. Không thêm bờ Bắc Phong Lăng3360 chỉ đi thuyền, không gộp nhiệm vụ/chiến trường thành map luyện công thường. Nhãn là cấp quái nguồn, không đổi thành cấp nhân vật đề nghị hoặc tự mở gate. Khi bấm Đến, dùng xeToi/moBai hiện có, vẫn kiểm cấp và lựa chọn tổ đội/bản hiện hành.

12bãi được bổ sung vào bảng hướng dẫn:19Kiếm Các Tây Nam,43Kiếm Các Trung Nguyên,70Vũ Lăng sơn,179La Tiêu sơn,145Tuyết Báo động tầng1,74Miêu Lĩnh,193Vũ Di sơn,122Hoàng Hà Nguyên Đầu,167Điểm Thương sơn,336Phong Lăng độ,341Mạc Bắc Thảo Nguyên,342Vi sơn đảo. Tên giữ nguyên catalog đang công bố; toàn bảng trước/sau và authority nằm trong docs/CHUAN-HOA/training-guide-audit.json.

Các dòng hứa thêm một phần trăm EXP/ngân lượng ở bãi chung đã bỏ khỏi chọn bản Xa phu, khi vào map và Trợ Thủ. Worker hiện chia EXP theo sát thương, đồ nguồn dành cho contributor dẫn đầu; không có multiplier phẳng trong công thức hiện tại. Không thêm hệ số mới vào droprate/tiền để làm theo lời quảng cáo cũ. Nhãn mới ghi đúng phần thưởng theo công sát thương; chọn bản chung vẫn truyền true như trước.

## Cách thực hiện

src/game/training-guide.js dùng bản sao zones rồi gọi alignZoneLevels chung với Xa phu. Chỉ lấy kind chính/phụ, có roster quái, không chiThuyen, có mã/tên/cặp cấp hợp lệ; xếp cấp thấp tới cao rồi mapID; bỏ trùng mã. Không mutate map đã nạp. Trả cùng schema trường mapId/ten/lo/hi/soQuai/khu/boss/loai mà UI cũ dùng.

HuongDan.taiMap đọc P.maps.zones và P.maplist đã boot, không tải lại file tĩnh cũ hoặc nuốt lỗi mạng thành hướng dẫn sai. Tính/cache đồng bộ; _veMap và _dtMap dùng trực tiếp kết quả khi mở lần đầu. Review phát hiện bản sửa đầu còn placeholder async ghi đè kết quả: đã bỏ nhánh loading cũ ở cả desktop/mobile và thêm regression first-render.

Khôi phục tools/sinh-map-luyen-cap.mjs --sinh/--kiem, đường dẫn tính theo vị trí công cụ để chạy từ thư mục khác vẫn đúng. Asset tĩnh cùng helper bảo đảm người đọc trực tiếp file cũng thấy đúng38map; runtime không phụ thuộc nó. Bỏ band/toiDaMoiBand vì không còn lấy top3mỗi band để rồi lặp/thiếu map. Các nơi gọi trong repo chỉ dùng ds.

## Kiểm chứng và tái chạy

- node --import ./backend/test/register.mjs backend/test/training-guide.mjs :38coverage/unique, mức15/85, toàn bộ cặp cấp khớp boot, không mutate input, asset parity, không fetch tệp cũ, desktop/mobile first-render, lọc thành/thuyền/empty.
- qc-reward-labels.mjs thực thi xaPhuFn thật trong VM và TroThu._bai thật với UI stubs: không lời hứa multiplier, chọn bản chung vẫn đúng callback/label.
- map-cap-nguon.mjs đối chiếu36autoLevel trực tiếp INI server1, nguồn region cho hai map còn lại, menu Xa phu/nhóm/gate cấp vẫn đúng.
- Publisher --kiem và syntax main/huongdan/trothu đạt.64script backend có thật trong runner đạt;46tệp lịch sử còn thiếu, không tuyên bố toàn bộ runner/baseline phong/smoke xanh. Báo cáo training-guide-backend-tests.json.
- tools/kiem/training-guide.mjs với local server-offline: mới vào game ở desktop1280×800 và mobile390×844, mở bằng handler nút HUD, bấm Tab5 desktop bằng chuột thật và tab Luyện cấp mobile; ngay lần đầu38dòng/38mã, Dược Vương15–15/Dương Trung85–85. Bấm Đến Dược Vương thực sự load map140cấp15 ở cả hai.0pageerror; ảnh training-guide-desktop.png/mobile.png, JSON browser đi kèm.
- Browser phải đợi hết .zl.on kể cả đoạn fade-out; chỉ đợi hết .zl.on:not(.out) sẽ nhấp trúng loading overlay thay vì native tab. Không sửa overlay sản phẩm để làm test qua.
- Đã review độc lập, finding first-render được sửa và xác nhận lại. Không đăng nhập tài khoản thật trên staging trong kiểm gameplay; kiểm staging sau deploy là parity asset/HTTP/auth.

## Rủi ro và việc còn lại

Nếu sau này P.maps/maplist có thể thay đổi sau boot thì cần làm mất cache ML; hiện chúng chỉ được dựng trong boot. Các bãi có geometry gọn giữ nguyên. Guide hiện đủ các bãi trực tiếp đang công bố, chưa phải toàn bộ map native server1. Các phiên bản cũ có map-luyen-cap.json46dòng không được dùng để tái tạo dải cấp hoặc tăng gate trở lại195.

Phase chỉ frontend và asset hướng dẫn, không migration D1/DO. Có thể rollback riêng phase này về bản ngay trước74a84df7-ce50-4594-94cc-de4ea945da5f bằng npx --yes wrangler rollback 74a84df7-ce50-4594-94cc-de4ea945da5f --config backend/wrangler.phase-deploy.toml: bản đó đã có reader/publisher/claimer qc:drop và bảo vệ Dã Tẩu/revival. Không rollback về các bản trước shared-QC-loot vì loader cũ không hiểu loại storage row đã có. Không xóa pending rewards.

Goal tổng tiếp tục: map và NPC hỗ trợ còn thiếu cần rà theo nguồn; riêng private victim authority, native party/distance ownership, encounter producers và nguồn chưa đủ bằng chứng vẫn mở. Không phát triển thêm chuỗi NPC nhiệm vụ đã đóng.

## Phát hành và kiểm sau deploy

Đã deploy ded648f lên staging2101ef80-58c3-4234-b521-81d6eb891f29,5asset mới, Worker startup7ms. Remote training-guide.js782byte, huongdan31076, trothu76766, main423618, map-luyen-cap4256:HTTP200 và khớp byte local. HEAD/play200, POSTnhip/da-tau không phiên401. Artifact training-guide-staging-check.json. Production chưa cập nhật; gameplay chỉ local như ghi ở trên.
