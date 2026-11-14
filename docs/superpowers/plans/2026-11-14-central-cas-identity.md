# Central legacy CAS identity repair

- [x] Reproduce legacy first-read/full-JSON-write replacement and retry retargeting in the common envNT wrapper, plus same-request reread. Preserve numeric _ver contract for existing raw-batch consumers. Commit RED.
- [x] Capture CID separately alongside version, include CID in recognized legacy UPDATE predicates, and share request characterIntent across retry attempts. Stop retries on changed CID while retaining normal same-CID conflict retries. Leave unmatched/raw queries and batch helpers unchanged and explicitly outside this gate.
- [x] Test strict and actual D1 wrapper races plus broad affected economy/endpoint regressions; review, commit code GREEN, document exact shared helper dependency changes/integration order/rollback and image. No independent staging deployment; full goal and E09 remain open.
