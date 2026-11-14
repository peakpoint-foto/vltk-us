# E60 — Repair existing player market contract

Scope follows the active online/economy audit; no deploy. E59 was concrete progress (f89bfb6), but static inspection showed the actual client expected nested items/stall snapshots while the Worker returned flat SQL rows and required listing IDs the client never sent.

1. Reproduce the actual ChoTroi→handler mismatch, stale displayed total and reprice selection using declared-schema SQLite; retain RED checkpoint1ace12f.
2. Add derived read-only market views with full metadata, listing IDs, seller keys, server tax totals and separate grid placements; preserve old flat fields. Correct client purchase/withdraw/reprice identifiers; retain legacy native-shaped item packets.
3. Keep reprice owner/CID/version + old price guarded in one batch; reject provided stale purchase totals before charging and after retry. Keep snapshot revision equal committed character version (RED0ac66b3).
4. Verify real rendered UiWins/ChoTroi and production GameWindows purchase confirmation against authenticated Worker/D1: list, reprice, stale price, current-price purchase, lost committed response/reload/replay. Native packet compatibility is a browser/controller contract test only; never run native server (REDc6b2607).
5. Independent source/JS and Python/test review, appropriate regression, checked fixture shutdown, detailed handoff, local GREEN commit.

Original full scope remains: durable listing outbox/receipt, world stall metadata/discovery, full native balance/insurance parity and E09 authoritative combat/death/economy are not redefined as complete by these UI tests.
