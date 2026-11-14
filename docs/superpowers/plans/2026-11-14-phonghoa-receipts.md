# Phong Hỏa durable kill receipt design and implementation plan

**Authorized goal:** repair confirmed duplication/loss, keep native server1 authoritative, no production deployment. E69 proved cumulative score replay and completed only API transaction repair.

**Design:** new rooms have an opaque persisted run identity. Each eligible server-side actor death creates one immutable receipt unique by run/actor, addressed to authenticated UID/slot/CID and server-owned active admission token. Receipt and canonical room snapshot commit in one D1 batch using exact snapshot CAS. All room mutations (join, damage, NPC/timer) serialize through that boundary, reload canonical state, propagate storage failure and publish only after commit. The deprecated cumulative publisher rejects writes.

Exit sums pending owner/CID receipts through an autoincrement sequence watermark, then atomically marks exactly that count claimed with character EXP, admission close and attendance close. New receipts above the watermark remain pending. Claims survive midnight; run/actor uniqueness is independent of day. Server admission records are minted alongside fee/character write; client JSON cannot create admission. Current damage/reward formulas stay unchanged pending native parity evidence.

**Legacy:** old aggregate `ph_diem` and unversioned room snapshots cannot prove which cumulative points were already paid or the historical earning CID. Keep them intact and return explicit reconciliation failure; never guess refunds, erase balances or silently consume them. Do not mix old writer/new claimant deployments. This is a required migration gate, not a declaration of completed reconciliation.

**Files:** new `backend/src/ph-settlement.js` (schema, canonical room event, admission reader, receipt queries), `backend/src/phong/phonghoa.js` (route room mutations through event and mint receipt), `backend/src/api/phonghoa.js` (admission/receipt atomic claims), `backend/src/phong/index.js` (await NPC/timer mutations and carry canonical HTTP owner metadata), new producer suite and adapted E69 suite/probe, phase handoff/image.

- [x] Initial RED640a9c97f5142671ca9b4ed7f86a1432916f6674:22FAIL on both backends. Further working-candidate RED checkpoints capture four review integration failures, unrelated-route corruption and precommit output leakage; see handoff for exact scope.
- [x] Implement schema/admission/canonical event and immutable kill receipt. Reject cumulative publisher, propagate persistence errors, await integration calls. Implement watermark/count-guarded receipt claim; preserve legacy evidence. Include daily server admission, host/timer recovery and committed output projection.
- [x] Adapt E69 financial assertions to receipts and strengthen owner/watermark coverage. Final32strict+32D1+24APIstrict+24APID1+136related=248PASS; Worker bundle passed. Independent scoped reviews approved. GREENaf7a45a75a1446b0182f173b38e67d18054cb41e.
- [x] PHASE-E70-PHONGHOA-RECEIPTS.md/E70-REPORT.png record exact dependencies, schema/order, rollback and open migration/native/full gameplay/E09 gates. No shared staging or production deployment.
