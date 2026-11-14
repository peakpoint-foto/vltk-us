# E62 — Direct trade identity and original selection

Active full audit unchanged, no production deploy. E61 commit27d4d22 was verified progress. Audit direct exchange next: legacy single-item UID truncation, selected input changing during CAS retry, current actor/peer CID and client callback ownership.

1. RED actual handler/schema tests for high/absent UID, invalid slots, selected item replaced across retry, requester/peer CID races and normal conservation. Keep checkpoint before implementation.
2. Bind all current-request character reads/writes to CID+version using existing activity helpers; retain both escrow/consent revision guards and atomic character lifecycle DELETE restrictions. No guessed legacy escrow ownership, no native balance changes. Pin selected input across retries; preserve unrelated concurrent updates.
3. Verify invitation/binding/lock/confirm/cancel do not bypass actor guard; return current joined character/trade view. Review client gdLam/invitation/dialog/queued actions for stale owner, add RED tests then fix confirmed cases.
4. Run strict, authenticated Worker/D1 and relevant rendered browser coverage; required independent source and test review, handoff and local GREEN commit. Keep broader durable account lifecycle/native authority requirements open where not proven.

Runtime found an adjacent real client protocol defect: Net.call omitted Content-Type for bodyless writes, so sameOriginWrite returned415 before logout/DELETE handlers. REDf576056 proved3bodyless writes fail the gateway contract. Fix common write headers while preserving GET; verify actual browser logout invalidates session and DELETE reaches active escrow protection.
