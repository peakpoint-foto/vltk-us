# Q01 — Bản đồ artifact rollback (chuẩn bị)

Cập nhật 19/11/2026. Nguồn version: `review-scratch/evidence/cloudflare-prod-versions.json`.

## 1. Version đã biết

| Version | ID | Tạo lúc | Ghi chú |
|---|---|---|---|
| 266 | `c8315bf4-81f7-4b55-ac21-55af9b6ab86d` | 2026-11-18T03:16:01Z | rollback candidate cũ |
| 267 | `7f56696a-c8be-48cf-8407-2fd6cc023ead` | 2026-11-18T04:01:18Z | rollback version trong kế hoạch |
| 268 | `89735df8-ed41-4a22-a01a-8d1d6a1ae5eb` | 2026-11-18T07:15:15Z | sau 267 |
| ứng viên | chưa có | — | main `f59bb3a`, chưa deploy |

Staging gần nhất: version 109 `6bbaef32-8b39-44ad-9f98-412832883f5e` lúc 2026-11-18T07:04:03Z.

## 2. Artifact còn thiếu

- Worker code/snapshot tương ứng từng version (Cloudflare version chỉ có ID, không kèm source).
- Payload manifest + `payloadSha256` cho từng version.
- `d1-before.sql` / backup D1 trước deploy.
- Manifest G01 trên đúng SHA của từng version (hiện chỉ có `g01-manifest-f59bb3a.json` cho main hiện tại).

## 3. Quyết định của agent (owner giao tự quyết)

- Không tự suy đoán nội dung version từ ID.
- Q01 giữ **READY nhưng artifact WAIT**: harness sẽ nhận thư mục artifact do owner cung cấp, kiểm:
  - v1/drop rows, v2 actorView/receiptState, checkpoint trước/sau, pending receipt;
  - claim một lần sau restart/rollback/re-upgrade;
  - snapshot hỗn hợp đọc được, không phát trùng.
- Nếu artifact vẫn thiếu trước D01, đề xuất mở **F07** (rollback compat) thay vì coi Q01 đã đóng.

## 4. Việc owner cần gửi

Tệp/thư mục trong `review-scratch/q01-artifact/` gồm:
1. `versions.json` mapping version → SHA/payload (không kèm secret).
2. `payload-<version>.json` hoặc hash.
3. `d1-before-<version>.sql` (nếu có).
4. Ghi chú version nào dùng cho rollback chính thức.
