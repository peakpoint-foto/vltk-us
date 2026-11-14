# E61 — Durable market intent

Continue full economy/online audit; E60 commit7d08be5 was verified progress. No production deploy/native execution.

1. Reproduce repeated listing consuming another unit, missing authenticated intent and no recoverable committed result with actual handler/schema. RED checkpoint before business edits.
2. Reuse signed CID/bag/sequence NPC-operation receipts with new market family. Require signed operation for all market asset mutations, store receipt in same transaction as hero/listing/seller credit, return current views on replay. No balance/catalog changes.
3. Extend existing browser pending-intent mechanism for market, retain exact packet across lost ACK/reload and resolve pending before accepting a new intent. Auto-fetch a read-only quote for a new market action; send selected original item snapshot so refreshed quotes cannot silently select a reused bag UID. Preserve native direct mode.
4. Update strict/runtime fixtures to exercise actual signed protocol; test replay/forgery/CID/selection/storage/receipt retirement/reprice/withdraw/purchase. Verify rendered market lost listing ACK and reload before/after commit, real D1 restart, pending storage failure and native contracts.
5. Required independent source and test/browser review, appropriate regression and cleanup verification, detailed handoff and local GREEN commit. E09 and broader online/native parity remain open.
