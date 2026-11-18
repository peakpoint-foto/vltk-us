# HANDOFF — deploy P0 shim lên production (chủ dự án)

> Mục đích: làm rollback về `15316bcd` an toàn sau khi main ghi row `v:2` vào DO `PHONG`.
> Chỉ deploy code, **không** đụng D1/migration.

## Nhánh

- `hotfix/prod-do-shim-20261118` @ `2284c38`, tách từ `prod-15316bcd`.
- Thay đổi: `backend/src/phong/qc-storage.js` bỏ qua row `v:2` type `actorView`/`receiptState` thay vì `throw`.
- Test: `backend/test/qc-storage-v2-compat.mjs` — PASS.

## Trước khi deploy

```bash
cd "/private/var/folders/9_/shynw6ks0bn8v276stl1h0xr0000gn/T/opencode/vltk-shim"
# hoặc worktree tương đương checkout hotfix/prod-do-shim-20261118
git status --short          # phải sạch
node --import ./backend/test/register.mjs backend/test/qc-storage-v2-compat.mjs
npx --yes wrangler@4.162.0 whoami
npx --yes wrangler@4.162.0 deploy --dry-run --config backend/wrangler.toml --outdir /tmp/shim-dryrun
```

## Ghi rollback target

```bash
npx --yes wrangler@4.162.0 deployments status --config backend/wrangler.toml
# kỳ vọng: 15316bcd-2233-481f-b7ee-6e4f03de7d6a
```

## Deploy

```bash
npx --yes wrangler@4.162.0 deploy --config backend/wrangler.toml
```

## Kiểm sau deploy

- `GET /play/` = 200
- `POST /api/nv/0` anon = 401
- `GET /ws` = 404 (archive config không có /ws — đúng trạng thái hiện tại)
- `GET /api/weekly` anon = 401
- Kiểm DO `PHONG` load: mở một phòng/bãi trên staging trước, sau đó prod; log không có `qc-storage-version`.

## Rollback

```bash
npx --yes wrangler@4.162.0 rollback 15316bcd-2233-481f-b7ee-6e4f03de7d6a --config backend/wrangler.toml
```

## Vì sao cần trước khi deploy main

Main ghi row `v:2`; archive hiện tại `throw` khi gặp `v !== 1` (`qc-storage.js:45`). Nếu deploy main trước, rollback sẽ làm hỏng phòng/bãi/QC. Shim này chỉ bỏ qua row v2, không xoá dữ liệu.
