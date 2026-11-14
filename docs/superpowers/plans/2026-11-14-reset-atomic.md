# Tẩy Tủy atomic ownership repair

- [x] Reproduce replacement-CID writes for reset and both travel writers, counter-before-character failure, retry overcount and missing fresh-schema table. Save RED checkpoint.
- [x] Pin raw character ID across retries and use existing CID/version CAS batch. Reset counter upsert and guard must be in the same batch as restored points; travel uses the guarded character writer. Declare missing reset-history table lazily, without altering legacy rows or point/map policy.
- [x] Verify strict SQLite, real local D1 failure/race cases, relevant reward regressions; review and commit code GREEN separately from detailed handoff/image. No shared staging/production deployment; E09 remains open.
