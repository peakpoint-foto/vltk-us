# E55 — Cột Cờ: định danh từng bước và thưởng theo ngày

Baselinea2f8b28; REDd5253e2 có1ca đạt/11ca lỗi qua handler/schema thật. Nhánh audit/online-economy-replay. Chưa deploy production.

## Bằng chứng và bản sửa

Đáp án cũ chỉ có chỉ số k, nên replay có thể tiến thêm câu hoặc làm thất bại câu kế. Replay bat-dau reset tiến độ; replay đáp án sai/bo-do có thể xóa quiz mới. Claim mốc cũ có thể được áp vào ngày mới khi người chơi lại đủ điểm, tiêu quyền claim mới và cộng thưởng thêm ngoài ý định cũ. Input thiếu/null/fraction/wrapped integer có thể ép về đáp án0 hoặc mốc50.

Server1/script/global/chaoco.lua được đọc offline, SHA256736dbec2570907151170bc45e745aadb5fe4121a5d0ad8b47efa15ba7902b4d9. cc_bat_dau/cc_hoi/cc_tra_loi/cc_hoan_thanh quy định đủ5 câu đúng, sáng trước12h/tối từ18h và mỗi nghi thức một lần/ngày. Giữ nguyên web hiện hữu:200000EXP/+20điểm mỗi nghi thức, mốc50/100 mỗi ngày300000EXP và2/3TiềnĐồng. Chưa bổ sung5DãTẩuChiBảo hoặc BáchChânĐơnTiêuDao còn thiếu trong web; phase này không tuyên bố parity toàn bộ phần thưởng.

Family cong-trang:cot-co dùng HMAC menu quote, CID/revision/fingerprint bao gồm raw cotCo và scope ngàyVN. Tất cả bat-dau/tra-loi/bo-do/nhan-moc lưu receipt cùng state/tài sản trong một CAS/batch. Replay kiểm trước đổi ngày, sau đó kiểm lại CID/version và trả exact ACK/canonical hero. Quote chưa dùng hết hạn khi sang ngày hoặc tiến độ đổi; quote cũ cùng câu nhưng khác ID cũng không thể chạy sau khi một quote khác đã commit.

Lưu thứ tự4 lựa chọn trong quiz; ds chỉ đọc, trả đầy đủ câu đang chờ và quote cho raw persisted state. Phần trạng thái hiển thị ngày mới được tính trên clone; không giả vờ đã lưu reset. Giờ/ngày lấy cùng Date.now. Quiz legacy không có order hợp lệ cần bắt đầu lại từ câu1; không cho nhảy nhận thưởng. loai chỉ nhận integer1/2, k chỉ0..3, moc chỉ50/100, không ép kiểu số hoặc bit.

Nếu câu cuối đến sau hết giờ, server commit xóa quiz với ACK200/hetGio và thông báo lý do, không thưởng. Đây là thay đổi hợp đồng có chủ ý so với409 cũ: cleanup đã thực hiện được đối soát khi mất phản hồi. Lỗi nghiệp vụ chưa ghi state vẫn400/409 như trước.

Client outbox giữ exact pending packet trước khi gửi và phục hồi trước ds, chung queue endpoint với Tín Sứ. Web mở ds mới sau mỗi mutation để lấy đúng câu/quote hiện tại, không dùng cached hoi của receipt cũ làm câu mới. Receipt không chứa quote/token kế tiếp, tránh lồng token/receipt. Owner hero/world/slot guards cho menu, đáp án và response. Native gateway giữ packet cũ, lấy câu tiếp từ response trực tiếp.

## Kiểm chứng

- Strict17/17: replay đáp án/start/sai/cancel; pending quote cũ và changed intent; missing/forged/CID; malformed số; concurrent claim một thưởng/hai ACK; save failure rồi retry; đủ5 câu thưởng một lần; external writer đổi cotCo; VN midnight16:59:59Z→17:00Z; hết giờ sáng; quiz legacy cần restart.
- Outbox31/31, controller48/48, assets35/35, helper7/7. Native Cột Cờ packet và Tín Sứ7/7 hồi quy đạt. Client tests có RED riêng trước sửa.
- Runtime47/47 qua production Worker/auth/D1: claim mốc50, đổi sang ngày mới đã đủ100điểm, giữ receipt, restart workerd trên storage cũ. Exact request trả ACK cũ/canonical hero, không tiêu claim ngày mới. Một ca khác commit câu1 rồi restart, replay không tiến câu3, ds khôi phục chính xác câu2/các lựa chọn. Chỉ hai ca bổ sung dùng fixture clock chèn vào script test;45ca trước giữ giờ thật. Không thêm test bypass vào production handler.
- Chromium10/10: thêm positive flow5câu. Lấy câu/quote thật, chọn đáp án bằng nội dung hiển thị; mất ACK sau commit câu1 và câu5, reload/exact replay/ACK ID trùng, options của câu2 giữ nguyên. Tổng EXP tính cả lên cấp tăng đúng200000, điểm+20, chao1, quiz xóa, gold/xu/tinSu/bag không đổi, pending0. Fixture clock cùng ngàyVN lúc08h chỉ ở server test. Server handle11441 terminal exit0, listener cleanup đạt. Xem current-e55-browser-observed.md.
- Hồi quy event8/goods11/crystal9/gold13 đạt. JS reviewer tự chạy strict17/runtime47, trước đó outbox31/controller48/TínSứ7/helper7; không finding. Python reviewer duyệt syntax/assertions/cleanup, không finding. Logs current-e55-*.

## Handoff

Không migration schema. Server/client cần cập nhật đồng bộ; tab cũ thiếu token phải tải lại. Không rollback về code chưa biết cong-trang:cot-co, không xóa srv.npcOps. Receipt window8/monotonic revision hiện hữu tiếp tục áp dụng. Quiz đang dở từ code cũ cần bắt đầu lại; không mất tiền/vật phẩm. SessionStorage phục hồi trong phiên tab, receipt và tài sản bền ở server độc lập.

Đây là an toàn bước/retry, không phải chống bot trả lời các câu hỏi có nội dung công khai. Không phát triển thêm nhiệm vụ hoặc thay cân bằng. E09 vẫn OPEN sau probe: zone19/template11/cấp30 không actor/hit vẫn nhận195EXP+118lượng; zone319/template588/cấp200 không tái hiện. Tiếp tục goal audit đầy đủ và native combat authority; chưa deploy production.
