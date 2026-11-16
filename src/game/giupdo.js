// Nội dung khung Giúp đỡ (phím F1 / Esc → Giúp đỡ — windows.js _giupDo; anh 29/10: bản trước in 4 dòng phím tắt vào khung chat, "khá rối,
// cần thiết kế lại cho thân thiện với người chơi"). Khung HỖ TRỢ của client: mục bên trái, nội dung bên phải.
//   MUC_GIUP: [{ ten, dong(api) -> [dòng] }] — ten ngắn (ô mục rộng 121 điểm ảnh, ~17 chữ). Số lấy từ luật máy chủ (api.luat() — cau-hinh.json)
//   nên chỉnh số là hướng dẫn tự đúng. api = api của GameWindows (+ quanTri()).
//   giupHtml(dòng) -> HTML: "## chữ" tiêu đề nhỏ, "• chữ" gạch đầu dòng, *chữ* tô vàng (phím, NPC, nút), dòng khác = đoạn thường. Dùng chung cho
//   nội dung Tin cập nhật (assets/data/tin-cap-nhat.json).
import { fmtMoney } from "./money.js";

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const vang = (t) => esc(t).replace(/\*([^*]+)\*/g, '<span class="gd-v">$1</span>');
export function giupHtml(dong) {
  const nut = (ten) => `<div class="gd-p"><button type="button" class="gd-nut" data-mo="${esc(ten)}">${ten === "baoLoi" ? "Gửi báo lỗi…" : esc(ten)}</button></div>`;
  return dong.map((d) => d.startsWith("## ") ? `<div class="gd-h">${vang(d.slice(3))}</div>`
    : d.startsWith("@@nut:") ? nut(d.slice(6).trim())   // nút mở lớp phủ (Báo lỗi — M6)
    : d.startsWith("• ") ? `<div class="gd-b">• ${vang(d.slice(2))}</div>` : `<div class="gd-p">${vang(d)}</div>`).join("");
}
const L = (a) => (a.luat && a.luat()) || {};

export const MUC_GIUP = [
  { ten: "Người chơi mới", dong: (a) => [
    "## Bắt đầu",
    "• Bấm chuột trái xuống đất để đi, bấm vào quái để đánh. *Space*: bật / tắt tự đánh.",
    "• Gia nhập môn phái: gặp *NPC tiếp dẫn* của 10 phái ở Ba Lăng huyện.",
    "• Lên cấp được điểm tiềm năng (*F3* Nhân vật, nút +) và điểm kỹ năng (*F5* Võ công, nút +).",
    "• Chọn chiêu đánh: bấm ô *T* (tay trái) ở thanh dưới, hoặc kéo chiêu từ bảng Võ công vào thanh dùng nhanh *1–9*.",
    "## Đi luyện công",
    "• Nói chuyện với *Xa phu* → *Khu vực luyện công* → chọn mốc cấp → chọn bãi. Bãi chỉ vào được khi đủ cấp.",
    "• Về thành: dùng *Thổ Địa Phù* (bán ở Tạp hóa — bấm phù trong túi rồi bấm ô 1–9 để đặt vào thanh dùng nhanh). Thuốc: *Ngô thần y* (Dược điếm Ba Lăng) → Giao dịch.",
    "## Cho nhẹ tay",
    "• *Trợ Thủ* (phím *K* hoặc nút ở cột biểu tượng bên phải): tự uống thuốc, chiêu đánh, nhặt đồ, tự về thành.",
    "• Thoát game lúc đang tự đánh ở bãi: máy chủ *ủy thác* cày thay (mục Ủy thác).",
    "• *Esc* → *Tin cập nhật*: xem nội dung game vừa thêm / sửa.",
  ] },
  { ten: "Phím tắt", dong: (a) => [
    "## Cửa sổ",
    "• *F1* Giúp đỡ · *F2* Tùy chọn · *F3* Nhân vật · *F4* Đồ dùng · *F5* Võ công · *F6* Hảo hữu · *F12* Nhiệm vụ",
    "• *P* Tổ đội · *Ctrl+B* Bang phái · *Alt+C* Phòng chat · *Ctrl+V* Túi hành trang · *K* Trợ Thủ",
    "• *Esc* đóng cửa sổ trên cùng; không còn cửa sổ nào thì mở bảng hệ thống.",
    "## Di chuyển, bản đồ",
    "• *Tab* bản đồ lớn / nhỏ (giữ chuột phải trên bản đồ để kéo xem chỗ khác) · *+ / −* phóng to / thu nhỏ.",
    "• Điện thoại: chạm bản đồ nhỏ góc phải = bản đồ lớn (bản đồ đầy đủ như Ba Lăng: kéo để xem chỗ khác); chạm chỗ nào nhân vật chạy tới đó, *✕* để đóng.",
    "• Phím số bên phải (*Num*) đi theo hướng · *M* lên / xuống ngựa · *V* ngồi thiền.",
    "## Đánh, dùng đồ",
    "• *Space* tự đánh · *1–9* thanh dùng nhanh (thuốc, chiêu, Thổ Địa Phù) · chuột phải thuốc trong túi = uống.",
    "• *T* (hoặc *O*) mở / đóng giao dịch · *Ctrl + chuột phải* vào người chơi: menu (Giao dịch, Tổ đội) · *F9* PK.",
    "## Hiển thị, chat",
    "• *F7* hiện tên · *F8* thanh máu · *Del* xóa chat · *Alt+0..9* nói nhanh · *Ctrl+M* tắt tiếng · *Alt+X* thoát game.",
    ...(a.dev ? ["• *`* công cụ thử."] : []), ...(a.quanTri && a.quanTri() ? ["• *F10* bảng quản trị."] : []),
    "Bảng phím của client: bấm *Hướng dẫn phím nóng!* phía trên danh sách mục.",
  ] },
  { ten: "Trợ Thủ, tự đánh", dong: () => [
    "• Mở: phím *K* hoặc nút Trợ Thủ ở cột biểu tượng bên phải (chuột phải nút = bật / tắt tự đánh).",
    "## 6 thẻ",
    "• *Thuốc*: tự uống máu / nội lực dưới ngưỡng %, chọn loại thuốc ở ô xổ xuống (Bất kỳ = chồng ít bình nhất).",
    "• *Kỹ năng*: chiêu chính, bùa, vòng sáng, bùa hại.",
    "• *Đánh quái*: cách tìm quái, phạm vi đánh.",
    "• *Nhặt đồ*: nhặt tiền, thuốc, trang bị theo số dòng / bộ lọc.",
    "• *Về thành*: treo máy — túi đầy, hết thuốc, đồ sắp hỏng thì về thành bán, mua thuốc, sửa đồ, cất tiền rồi quay lại bãi.",
    "• *Khác*: bảo vệ trang bị, bố cục màn hình.",
    "## Ghi nhớ",
    "• *Space* bật / tắt tự đánh. Thoát game lúc đang tự đánh ở bãi luyện công thì vào lại tự đánh tiếp.",
  ] },
  { ten: "Ủy thác", dong: (a) => {
    const U = L(a).uyThac || {};
    return [
      "## Ủy thác là gì",
      `• Đang *tự đánh* ở bãi luyện công mà rời game (đóng trang, tắt máy, mất mạng) quá ${U.vangGiay || 90} giây: máy chủ cày thay ở bãi đó.`,
      "• Vào lại game: bảng tổng kết thời gian, số quái, kinh nghiệm, ngân lượng, đồ giữ lại / đã bán.",
      "## Luật",
      `• Tốc độ = ${Math.round((U.tiLe || 0.7) * 100)} % tốc độ giết quái thật của bạn ở bãi đó (máy chủ đo khi bạn chơi).`,
      `• *${U.gioMienPhi || 4} giờ / ngày* miễn phí (0 giờ tính lại); thêm giờ bằng Bạch Câu Hoàn, tối đa *${U.gioNgay || 12} giờ / ngày*.`,
      "• Bãi chưa đo tốc độ thì lấy bãi gần nhất đã đo; chưa đo bãi nào thì chưa ủy thác được — hãy tự đánh ở bãi một lúc trước.",
      `• *Bạch Câu Hoàn Đặc Biệt* (Kỳ Trân Các): mỗi viên +${U.gioMoiBch || 8} giờ ủy thác (vẫn ${Math.round((U.tiLe || 0.7) * 100)} %). Giờ chưa dùng giữ qua ngày. Rê chuột lên viên trong túi xem giờ còn.`,
      "• Không tốn thuốc, không chết. Đồ nhặt theo thẻ *Nhặt đồ* của Trợ Thủ; túi đầy thì bán.",
      "• Ủy thác không tăng độ luyện kỹ năng.",
    ];
  } },
  { ten: "Bãi luyện công", dong: () => [
    "• Đi: *Xa phu* → *Khu vực luyện công* → mốc cấp → bãi (chỉ hiện bãi đủ cấp). *Trở lại địa điểm cũ*: về đúng chỗ đã dùng Thổ Địa Phù.",
    "• Mỗi bãi có cấp thấp nhất; lên tới cấp mở bãi mới thì có thông báo.",
    "• Quái *tinh anh* (tên xanh dương) ra sau khoảng 50 con, *thủ lĩnh* (tên cam) sau khoảng 250 con: máu dày, kinh nghiệm và đồ rơi nhiều hơn.",
    "• *Trùm* bãi rất khỏe — nên đi đội hoặc chuẩn bị thuốc.",
    "• Quái biết dùng võ công của phái cùng hệ — xem mục Trạng thái, kháng.",
  ] },
  { ten: "Võ công, luyện", dong: (a) => {
    const nc = +L(a).noiCong || 0;
    return [
      "• *F5* mở bảng Võ công, nút *+* cộng điểm kỹ năng. Cấp chiêu tối đa = cấp nhân vật − cấp yêu cầu của chiêu + 1.",
      "• Chiêu 90 / 120 học bằng sách (Kỳ Trân Các → thẻ Bí Kíp): chiêu 90 cần cấp 80, chiêu 120 cần cấp 120.",
      "## Độ luyện",
      "• Đa số chiêu 90 và mọi chiêu 120 không cộng điểm mà lên cấp bằng *độ luyện*: chiêu đánh tăng mỗi lần trúng quái ở bãi luyện công, chiêu 120 tăng theo kinh nghiệm nhận được.",
      "• Rê chuột lên chiêu xem dòng *Mức độ luyện*.",
      "• Mộc nhân Ba Lăng không tăng độ luyện; cọc gỗ trên *đảo Tẩy Tủy* thì có.",
      "• *Đại Thành Bí Kíp* 90 / 120: đưa 1 chiêu đã học lên thẳng cấp 20.",
      ...(nc ? [`• Nội công: mỗi điểm +${String(nc).replace(".", ",")} % sát thương chiêu nội công.`] : []),
    ];
  } },
  { ten: "Trang bị, dòng ẩn", dong: () => [
    "• Đồ xanh rơi từ quái, có tới 6 dòng thuộc tính. Rê chuột lên món để xem.",
    "• Chuột phải món trong túi = mặc; chuột phải ô đang mặc = tháo.",
    "• Rê chuột lên trang bị trong túi: bên trái hiện món đang mặc cùng loại *(đã trang bị)* để so.",
    "## Dòng ẩn",
    "• Dòng 1, 3, 5 luôn có tác dụng. Dòng 2, 4, 6 là *dòng ẩn*: chữ xám = chưa được kích, chưa có tác dụng.",
    "• Cuối ô xem món ghi cách kích, vd *Cần hệ Thủy của Dây chuyền và Y phục để kích thuộc tính ẩn*.",
    "• Món đang mặc được kích bởi 3 nguồn: hệ của nhân vật và 2 món ở ô trang bị liên kết. Mỗi nguồn có hệ *sinh ra* hệ của món kích thêm 1 dòng ẩn (dòng 2 → 4 → 6).",
    "• Tương sinh: Kim sinh Thủy, Thủy sinh Mộc, Mộc sinh Hỏa, Hỏa sinh Thổ, Thổ sinh Kim. Ô nào liên kết với ô nào: bấm *Hướng dẫn về ngũ hành!* phía trên danh sách mục.",
    "## Giữ đồ",
    "• Đồ có độ bền; sửa ở cửa hàng (nút *Sửa* rồi bấm món). *Shift + chuột phải* chồng đồ trong túi = tách.",
  ] },
  { ten: "Thuốc, cửa hàng", dong: (a) => {
    const R = L(a);
    return [
      `• *Ngô thần y* (Dược điếm Ba Lăng): thuốc máu, nội lực, cả hai. Mỗi lần mua tối đa ${R.mua || 60} bình; mang tối đa ${R.mang || 60} bình mọi loại.`,
      "• Nút *Mua tối đa* điền số bình còn mang được. *Shift + chuột phải* thuốc trong cửa hàng = mua ngay 1 bình.",
      "• Uống: chuột phải thuốc trong túi hoặc phím *1–9*; thẻ *Thuốc* của Trợ Thủ tự uống.",
      "• Bán: nút *Bán* của cửa hàng rồi bấm món. Sửa: nút *Sửa* rồi bấm trang bị.",
      "• *Tạp hóa*: Thổ Địa Phù… · *Thợ rèn*: vũ khí · *Mã phu* (Biện Kinh): ngựa.",
      "• *Chợ Trời*: nút hộp vàng ở thanh dưới (hoặc Chủ Chợ Trời ở Ba Lăng, Biện Kinh) — mua hàng người chơi bày bán; bày bán: Hành trang → Định giá → Lời rao → Rao bán (từ cấp 80).",
    ];
  } },
  { ten: "Rương, tiền", dong: (a) => {
    const x = (L(a).tienTrang || {}).luongMotXu;
    return [
      "• *Rương chứa đồ* ở Ba Lăng (cạnh Tạp hóa): cất / lấy đồ, *Gửi tiền / Rút tiền*.",
      "• Khóa rương bằng mật mã (bàn phím số). Quên mật mã: *Lễ quan* → *Mở Pass Rương* (đăng ký, đúng ngày thứ 7 quay lại xác nhận).",
      "• *Túi tử mẫu* (nút Hành trang ở thanh dưới): túi phụ dùng ở mọi nơi, mở / gia hạn bằng *Tử Mẫu Lệnh* (+7 ngày).",
      ...(x ? [`• *Chủ tiền trang* (cạnh Rương chứa đồ): đổi ngân lượng lấy Xu — ${fmtMoney(x)} = 1 Xu.`] : []),
    ];
  } },
  { ten: "Tổ đội", dong: () => [
    "• *P* mở khung Lập nhóm: mời, nhận lời / từ chối, rời đội, trục xuất. Đội tối đa 8 người.",
    "• Đội trưởng rời đội hoặc thoát game thì đội giải tán.",
    "• Đồng đội cùng bãi, đứng gần nhau được *chia kinh nghiệm* như client.",
    "• *Vòng sáng* hỗ trợ (La Hán Trận, Thất Tinh Trận, các vòng Nga Mi…) có tác dụng cho đồng đội đứng trong tầm.",
    "• Kênh *Đội ngũ* ở khung chat: chỉ người cùng đội thấy. Bảng đội bên trái màn hình: bấm vào mở Lập nhóm.",
  ] },
  // giao dịch (anh 30/10 — may-chu/giao-dich.js, khung client 玩家间交易.ini)
  { ten: "Giao dịch", dong: () => [
    "## Mở giao dịch",
    "• Nút *Đóng mở giao dịch* ở thanh dưới (phím *T* / *O*; điện thoại: *Giao dịch* trong bảng Giang hồ). Đang mở thì trên đầu có *nguyên bảo*.",
    "• Người khác chỉ xin giao dịch được với người *đang mở giao dịch*, cùng bản đồ, đứng gần.",
    "• Xin giao dịch: *Ctrl + chuột phải* vào người đó → *Giao dịch* (điện thoại: *chạm giữ* người đó). Người kia bấm *Đồng ý* là khung giao dịch mở.",
    "## Trong khung",
    "• Bên phải là hành trang: bấm món rồi bấm ô ở lưới dưới bên trái để đặt (chuột phải: tự đặt vào ô trống; điện thoại: kéo thả). Ô tiền: gõ số hoặc nút *+ / −* (1 vạn mỗi lần).",
    "• Lưới trên là món + tiền của đối phương — rê chuột (chạm) vào món để xem.",
    "• *Đồng ý* = khóa phần của mình (không đổi được nữa; bấm lại để bỏ khóa — bỏ khóa thì cả 2 bên phải đồng ý lại). Hai bên cùng Đồng ý rồi bấm *Xác nhận*: bên sau xác nhận là giao.",
    "• *Hủy bỏ*, đóng khung, rời bản đồ hoặc thoát game: giao dịch hủy, đồ vẫn ở túi.",
    "• Túi không đủ chỗ / quá số bình thuốc mang được: chưa giao, dọn túi rồi xác nhận lại. Ngựa có hạn dùng không giao dịch được.",
    "## Khóa bảo hiểm",
    "• Vật phẩm nhận từ *Thưởng thăng cấp* và *Online nhận thưởng* được *khóa bảo hiểm vĩnh viễn* (dòng chữ xanh lá dưới tên món): không giao dịch, không bày bán, không vứt ra đất. Món mở ra từ món khóa cũng khóa.",
    "• Không cần nữa thì đến *Lễ quan* (Ba Lăng) → *Hủy vật phẩm*.",
    "## Vứt đồ ra đất",
    "• Món vứt ra đất (bấm món rồi bấm ra ngoài cửa sổ): mọi người cùng bản đồ đều thấy, ai nhặt trước được. Nằm khoảng 2 phút rồi mất.",
  ] },
  { ten: "Trạng thái, kháng", dong: (a) => {
    const Q = L(a).quaiVoCong || {};
    return [
      "• Biểu tượng góc trái trên: bùa / trạng thái đang có và thời gian còn. Rê chuột xem tác dụng.",
      "• Kháng ngũ hành giảm sát thương cùng hệ. *Bách Quả Lộ*: kháng tất cả +15 % trong 1 giờ.",
      ...(Q.bat ? [
        "## Quái có võ công",
        `• *Làm chậm* (chiêu băng): chạy và ra chiêu chậm một nửa ~${String(Math.round(((Q.cham || 60) / 18) * 10) / 10).replace(".", ",")} giây.`,
        "• *Trúng độc*: mất máu theo thời gian. *Choáng*: đứng im. *Giật*: bị ngắt chiêu đang ra.",
        "## Dòng đồ giảm",
        `• *Thời gian phục hồi* (giật — 100 là không giật), *Thời gian làm chậm* (tối đa ${Q.tglcToiDa || 77} %), *Thời gian choáng*, *Thời gian trúng độc*.`,
      ] : []),
    ];
  } },
  { ten: "Hoạt động", dong: () => [
    "• *Đăng nhập nhận thưởng* (nút cột bên phải): mỗi ngày nhận Xu, đăng nhập liên tục tới 42 ngày.",
    "• *Dã Tẩu* (Ba Lăng): nhiệm vụ chuỗi từ cấp 20, thưởng thêm theo mốc.",
    "• *Nhiếp Thí Trần* (Ba Lăng, cạnh Dã Tẩu): *Nhiệm vụ sát thủ* cấp 20–200 — hạ Boss Sát thủ nhận Sát Thủ Giản.",
    "• *Vượt Ải* (Nhiếp Thí Trần → Thử luyện sát thủ): ngày 4 lần, lần sau nộp gấp đôi (Sát Thủ Giản + ngân lượng); Sơ cấp 50–89, Cao cấp từ 90.",
    "• *Phong Lăng Độ*: thuyền theo lịch (mặc định mỗi giờ chẵn — xem *Hướng dẫn hoạt động*, nút cờ ở cột icon) ở bến Nam, báo danh 10 phút, cần môn phái + *Lệnh bài Phong Lăng Độ*; bờ Bắc +20 % kinh nghiệm.",
    "• *Đảo Tẩy Tủy* (Xa phu Ba Lăng → Đi đảo Tẩy Tủy): tẩy điểm kỹ năng (3 Thủy Tinh) / tiềm năng (6 Tinh Hồng Bảo Thạch), lần đầu miễn phí.",
    "• *Xếp hạng*: bấm ô Hạng ở dải trên màn hình.",
  ] },
  { ten: "Kỳ Trân Các, Xu", dong: () => [
    "• Nút *Bảo vật* ở thanh dưới mở Kỳ Trân Các: mua bằng *Xu*, chỉ mua ở thành / thôn (ở bãi vẫn xem được).",
    "• Xu có từ: Đăng nhập nhận thưởng, Chủ tiền trang (đổi ngân lượng), mã kích hoạt ở Lễ quan.",
    "• Có: lễ bao thuốc, Bạch Câu Hoàn (ủy thác), Tiên Thảo Lộ (kinh nghiệm ×2), sách võ công 90 / 120, bảo thạch, ngựa…",
  ] },
  { ten: "Lễ quan", dong: () => [
    "• *Lễ quan* ở Ba Lăng: *Nhập mã kích hoạt* để nhận quà.",
    "• *Mở Pass Rương*: quên mật mã rương thì đăng ký, đúng ngày thứ 7 sau đó quay lại xác nhận là rương mở khóa.",
    "• *Hủy vật phẩm*: đặt món trong hành trang vào khung rồi Xác nhận — hủy được mọi món, kể cả món khóa bảo hiểm. Đã hủy thì không lấy lại được.",
  ] },
  { ten: "Bố cục màn hình", dong: () => [
    "• *Trợ Thủ* → thẻ *Khác* → *Bố cục màn hình*: đánh dấu *Kéo thả bảng trên màn hình*.",
    "• Giữ chuột trái kéo bảng nhiệm vụ, đội ngũ, biểu tượng trạng thái, mộc nhân luyện công tới chỗ mới.",
    "• *Lưu bố cục*: giữ cho lần sau (theo nhân vật). *Mặc định*: về chỗ cũ.",
  ] },
  // M6 — Báo lỗi: mục riêng trong khung Giúp đỡ (F1 / Esc → Giúp đỡ) + nút trên HUD điện thoại (dienthoai.js).
  { ten: "Báo lỗi", dong: () => [
    "## Gặp lỗi thì báo cho quản trị",
    "• Bấm nút *Gửi báo lỗi…* bên dưới, chọn loại lỗi rồi mô tả ngắn (tối đa *1000* ký tự).",
    "• Máy tự đính kèm: tên nhân vật, bản đồ, toạ độ, thiết bị và phiên bản — bạn không cần ghi.",
    "• Mỗi tài khoản gửi tối đa *5 lần / giờ*. Gửi xong chỉ hiện “Đã nhận, cảm ơn” (không có trả lời riêng).",
    "• Trên điện thoại: nút *Báo lỗi* ở cụm nút cạnh bản đồ nhỏ (góc phải trên).",
    "@@nut:baoLoi",
  ] },
];
