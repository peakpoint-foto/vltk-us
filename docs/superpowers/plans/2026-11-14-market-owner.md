# E59 market ownership and selected-input retry plan

Goal unchanged: audit/fix online economy against server1; no production deploy. Previous goal turn progressed via E58 commit516e059 and297 passing checks.

1. Reproduce real handler writes against strict declared SQLite for replacement requester CID (same/different version) on listing, withdrawal and purchase. Prove a selected bag UID reused for different attributes during CAS cannot be sold by the original request. Commit RED evidence before fixes.
2. Reuse activityOwner/activityWrite to bind requester CID/version; memoize selected stack identity across retries, not whole hero. Preserve unrelated concurrent changes and all existing market pricing/tax/lowest-slot seller policy. Keep listing/hero/seller credits in one batch.
3. Test complete successful item transfers, concurrency and failure rollback; run related economy suites and actual Worker/D1 market coverage where available. Independently review source/tests, record native scope limitations, commit GREEN locally.
4. Review found a confirmed existing selection bug: uint32 truncation aliases UID4294967297 to1 and listing IDs similarly. Remove lossy coercion and silent quantity/price clamps, validate safe integer domains and test both legitimate high identifiers and absent aliases (RED49450e6).
5. Enforce the existing frontend/direct-trade no-transfer policy for het/kbh on listing and buying old listings. Keep owner withdrawal allowed with full flags preserved (RED7534807).

No invented native market balance or automatic legacy-item repair. Cross-HTTP durable intent remains a separate integration requirement; E09 remains OPEN and the full authority plan stays intact.
