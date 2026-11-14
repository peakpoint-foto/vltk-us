# Fuyuan character identity repair

**Goal:** Prevent an in-flight time-to-point exchange from overwriting a replacement character or applying the old request to its new ID. Preserve existing server1-derived timing/point policy.

- [x] Reproduce same-version replacement and different-version retry with strict SQLite; add same-ID concurrency, failure and read-only cases. Commit RED.
- [x] Move the existing writer to raw `{id,data,ver}` read, request-scoped `activityOwner` and atomic `activityWrite`/`chayNT`, matching the previously reviewed online/login reward pattern. Do not alter timing/bonus tables.
- [x] Run strict and existing endpoint tests, independent review, evidence report/image and commit. No production deployment; PvE/PK and E09 remain open.
