# Shared schedule implementation plan

> For agentic workers: execute this approved portal/wiki phase sequentially with TDD and independent review. Do not delegate implementation or modify unrelated gameplay work.

**Goal:** Portal and game read the same calendar, calculate exact UTC+7 starts and weekly restrictions, distinguish defaults/read failures, and never infer that a battle is open from a ten-minute window.

**Architecture:** One read-only canonical module under backend/src; thin public, reminder and game adapters retain each consumer's useful contract. Table lich_hd remains the existing production shape. No event mechanics, fees, character state or production calendar rows are changed.

- [x] Revalidate previous goal turn: progress, runtime d3daf35 deployed as production5c00b376, source/evidence0c95fb5 and clean current worktree.
- [x] Read current schema/ledger and actual public API. Production has four calendar rows (Tống Kim20:30); staging has no lich_hd table. Existing game adapter returns numeric IDs/string hours while the UI expects string keys/arrays, ignores weekdays and fabricates ten-minute active periods.
- [ ] RED/GREEN for a shared reader: exact minute boundaries, midnight/week rollover, disabled schedules, invalid hours/days, non-personal public projection, empty DB/default and DB failure/unavailable.
- [ ] Fix game calendar/reminder contracts and error/visibility handling; preserve scheduled versus actual-runtime distinction. Make admin calendar reads non-mutating, validate explicit saves and return the shape its UI expects.
- [ ] Add immutable migration0015production/0019staging with CREATE TABLE IF NOT EXISTS only, matching observed production shape; no seed or backfill. Rehearse both full private DB exports with data hashes/integrity/reopen checks. Apply only this isolated migration after review, preserving existing four production rows.
- [ ] Make portal calendar refresh within30seconds while visible, pause hidden, and provide useful default/failure/retry states. Keep SSR and no-JS reading available; no personal data or raw query telemetry.
- [ ] Test real local Worker/D1/game and browser portal states, mobile/desktop, calendar admin defaults/edit validation and existing shared lookup regression. Review changed runtime, migration and checker safety.
- [ ] Commit/freeze exact runtime against production5c00b376. Stage migration→deploy→calendar/browser/API/permission tests, then production migration(no-op for existing table)→same artifact deploy→read verification. Commit release evidence and keep the full goal active for content/policies/performance/F requirements.

Rollback retains the additive schema and restores the previous Worker; no whole game DB restore. Changing displayed schedules does not start/stop game events. Field Core Web Vitals and unrelated held game sources remain separate uncompleted work.
