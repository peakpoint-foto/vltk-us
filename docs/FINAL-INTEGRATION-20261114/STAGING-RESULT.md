# Staging evidence checkpoint — 14 November 2026

URL: https://vltk-web-staging.khoa-vnd92.workers.dev/play/

Deployed source: b473bdd0a18f1336b603174106e2190c41009c32. This documentation commit does not change the deployed source.
Version: fb9e3fdb-0300-486d-9137-016ff1bb077b.
Deployment: e02f6fb2-860b-4258-9dc9-52b8bc1719d8, created 2026-11-14T15:14:26.635998Z.
Worker SHA256: 4b7f9838f7fab331cc470f216357587480fd3c82dba4e7e0f6212855985de73f.
Bundle 4379.37 KiB / gzip 665.29 KiB; startup 8 ms. These are deployment measurements, not gameplay load results.

## Isolation and storage

Remote version readback confirms STAGING_SAFE_MODE=1; STAGING_ALLOWED_ACCOUNTS=qa219220_n14,finalqa_20261114; singleton STAGING_COMBAT_QA_ACCOUNT=qa219220_n14. PRIVATE_FARM_V2 is absent/off. Anonymous requests receive 401 and authenticated outsiders receive 403 on protected gameplay and both WS aliases. Existing WS messages also recheck the allowlist. Public registration/login retain their existing policy. E09/F26 remain OPEN; isolation does not fix them. Production was not deployed.

D1 staging backup: 83087 bytes, SHA256 9b80ffefcd803378b6c3722ac2cf315943c771be653473cffe96d2e529e7785d. Independent SQLite restore: 56 tables, quick_check OK, zero foreign-key errors. This is not a DO/R2 or cross-service restore proof. Private SQL and credentials are deliberately outside this evidence directory.
Migration 0017_phong_hoa_vuot_ai.sql was rehearsed twice then applied to staging. Hash b751254784c29ab6a7cae313eab2b8aa3434cfba5345057019d44d654da9f64a. Existing 56 table fingerprints were unchanged by the additive rehearsal. Existing nullable viem_de.ngay was preserved; zero NULL rows observed.
Media: 22993 verified manifest assets / 2340790840 bytes. Manifest SHA256 f1a3554fd9e4c04ca23859d4099b4d5e2a3f17b133865751c779b6b58237fbf5. Final deploy changed zero static files. Payload path counts and uploaded blob counts are different quantities.

## Browser and replay evidence

The accompanying smoke report links deployment metadata and browser-loaded source hashes; revive/town reports belong to that same staging run and are not independent deployment provenance measurements. Screenshots were manually inspected after rendering. Generic overlay waits in the latter two drivers need stronger visible health/map waits for future runs.

- Smoke: 19 checks pass, actual login, Sơ nhập HUD, persisted Task1000=10 / meat0/3 after reload, desktop/mobile, no page errors, outsider HTTP and WS denial. Initial quest acceptance succeeded in the retained acceptance-logging-error report, followed by a console Unicode logging error. The final successful rerun explicitly records that it did not accept the quest again.
- Revive: 7 checks pass. OWNED QA character13 was set to HP0 using CID/version CAS while preserving assets/tasks. This controlled corpse is NOT proof of death from actual combat. Actual UI revive gives canonical HP20/204, clears death marker, advances one movement epoch; exact packet replay adds no epoch/assets.
- Town: 9 checks pass. Actual walking to Xa Phu and its destination dialogue transfers Ba Lang to Biện Kinh37, advances one epoch, and preserves assets/tasks; exact replay causes no second movement.
- Final QA state: alive HP20/204, zone37, Task1000=10, meat0/3. No reset or deletion performed.

The town-arrived screenshot exposes a Săn Nhím banner with an undefined count. This is a known projection mismatch, not a page exception. Coordinator owns its focused fix and review; do not hide it or claim the full UI is clean.

## Remaining work and rollback limits

This is an intermediate Phase1 checkpoint, not completion of phases0–6. Group3 semantic integration, two realms, priority A calendar/quota, priority C actual combat/auto explanations, full gameplay regression, 100–200 active gameplay load and soak remain outstanding. PRIVATEV2 activation gates remain open.
Emergency containment is the same current reader/source with an empty staging allowlist, not a blind rollback to an old receipt reader. Preserve DO receipts/outboxes and D1 assets; do not overwrite newer state using the backup. Containment configuration is prepared outside Git and was not activated.
