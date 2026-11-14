# F21 — kiểm quyền chờ ghi nhân vật trên native

Tiếp nối F20 3fa4f96. Helper character-write-batch vẫn dùng callbacks Promise chia sẻ và một flush timer; F20 đã chứng minh cùng kiểu điều phối chưa đủ cho online trên native dù Node xanh. Đây là giả thuyết phải tái hiện, chưa tự kết luận helper nhân vật lỗi từ tương đồng source.

- [x] Native component lạnh40request đọc snapshot rồi ghi nhân vật, so response UID/giá trị/ver; phần lô không chia hết16 phải hoàn tất. CAS cũ chỉ từ chối đúng job, lỗi D1 hoàn tác cả lô và cho retry. Giữ deadline thật, không bỏ ACK để nhanh.
- [x] Nếu RED, commit test trước sản phẩm. Đổi điều phối sang plain-state/caller-owned ack như F20, giữ SQL UID/slot/ver/id, XungDot từng job, giới hạn16/512KiB, fallback và lô thưởng/kho tách riêng. Không đổi chỉ số hoặc nhận dữ liệu quyền từ client.
- [x] Unit CAS/bytecap/oversize/failure/lostack và native cold/mixedCAS/lỗi/retry, request lifetime/cancel phù hợp; hồi quy claim/presence/thưởng. Profile100 đúng source sau sửa, giữ gate failed nếu chưa đủ60vòng.
- [x] Review code/JS/SQL, hand-off hash/giới hạn/rollback và commit riêng. Staging luồng kia phụ trách; goal toàn không gian/combat/tải vẫn mở.

RED1164217tái hiện8caller cuối timeout. Bản sửa cold40/mixedCAS/rollbackretry/bodycancel40đạt; deadlineNode30s, nguyên tử thưởng14/nativeinventory12/nativepresence3đạt. Profile100cuối vẫnfailed11vòng, không đóng gate tải. Bằng chứng/giới hạn ở KHAC-PHUC-ACK-GHI-NHAN-VAT.md.

Không sửa nếu native không chứng minh giả thuyết; khi đó lưu bằng chứng và tiếp tục đo read/queue/storage trong room. Không thay giảm actor fence hoặc đưa receipt/kho vào lô để đạt cadence.
