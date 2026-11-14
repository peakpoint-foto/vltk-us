# Bằng chứng bảo mật theo phạm vi

## E2a — nhập nháp và preview (14/11/2026)

| Kiểm soát | Bằng chứng hiện có | Giới hạn |
|---|---|---|
| Editor tách gameadmin | Actor normaladmin0, roleeditor tạm; D1 cuối editor0/locked1 ở2 môi trường; client từ chối loginadmin | Không thay chính sách GM |
| Giữ nháp riêng |16preview đăng nhập200/no-store/noindex,16guest preview bị từ chối; publichashes không đổi trong nhập | Chưa sharedHTMLcache C2 |
| Không ghi đè bài/nháp | API CAS; sai revision409, khác nháp sẵn dừng, rerunskip8; hai author3/public giữ nguyên | Chưa xuất bản8 bài |
| Credentials/tác nhân | Private backup paths, failparse không echoJSON, không cookie/pass trong report, lock/revoke trong finally | CloudflareCLI có quyền quản trị là công cụ vận hành, không publicendpoint |
| Không gửi bí mật ngoài origin | WhitelistURL/protocol/port, redirecterror cho request cócookie; tests lỗi network không echoheaders/body | Không audit toàn bộ integration ngoài importer |
| Không lặp ghi mù | Một lần POST; boundedretry chỉGET, lỗighi dừng, lần chạy lại đọcheadtrước | Không có giao dịch chung cho cả8 bài; mỗi revision atomic |
| Hosting nội bộ | Production20probe chặn source/tools/backup/.env, trong đó file credentials404 | Không coi robots là accesscontrol |

## Chưa hoàn tất

E2b còn kiểm thiếu/nullOrigin, trường hợp cross-origin liên quan cookies/Content-Type, bodylimit JSON, URL/upload và session/audit tổng thể. Chưa dùng kết quả riêng importer để tuyên bố toàn portal/game an toàn. F còn E2E game/rollback, C2 cache/SEO và đo hiệu năng thực tế. Các bằng chứng chi tiết/giới hạn và commit tại content-release-2026-11-14.md.
