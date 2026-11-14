# Raw reward batch identity audit

- [ ] RED: reproduce same-version replacement writes for gift/check-in/chest, marker/quota rollback and same-ID retry; compare chest outcomes across internal retry. Use strict SQLite and actual local D1 with the same assertions.
- [ ] Move the three readers/writers to raw ID/data/version, activityOwner and activityWrite, preserving their existing marker/quota atomic batches. Cache chest random money/item outcome in requestMemo while allocating item UID on each fresh character draft. Preserve tables, eligibility and reward distributions.
- [ ] Review, run shared economy regressions, commit GREEN separately, publish detailed schema/reader/resource/authority/death/recipient/reward/outbox handoff and image. No shared staging or production deployment; E09 stays open.
