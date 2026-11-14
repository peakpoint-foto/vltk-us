# Paid private skill client implementation plan

Continue the authorized map work by joining real World attack casts to the existing server payment/actor ledger. Preserve the full goal and remaining release gates; no deploy or PRIVATE_FARM_V2 activation.

Design: gateway returns fresh CID-bound managed resource snapshots after farm replies. Client applies MP+HP together only through the managed revision guard, so a pulse arriving before a paid reply cannot cause a second local deduction or restore old HP. Transport exposes a server-clock estimate from that authenticated reply and an optional reply consumer. Existing World defaults remain unchanged without the opt-in controller.

Attach a paid attack bridge in lifecycle ready/leave/retry. castStart waits for one casts:[root] command, freezes the server-paid level/UUID and resumes the original attack animation only while the same World/hero/cursor/stream is current. castPay retains cooldown presentation but does not debit resources again for a valid paid token. Propagate the token through root/child/start/fly/collide/vanish/repeat and dash impacts. Private misHit emits only authenticated paid-hit intent, never local damage/steal/poison/curse/training progress. Batch impacts into at most64 hits per packet with bounded buffering, preserve exact pending retry, and reject visual/clone/NPC/unpaid callbacks. Closed Worlds cannot emit new effects or damage.

All attack roots use the common bridge; the catalog currently has MP/HP attack costs and no stamina-cost attacks. Nonattack buff/curse/move, aura/trigger and full status/resource producers stay explicit remaining work, not silently free-cast fallbacks. Server already enforces source lifetime/quota and current position; geometry/native damage/effect parity and full resource producer coverage remain release gates.

- [ ] RED/GREEN resource reply: backend helper+public gateway, resource-sync atomic revision consumer, transport callback/clock and lifecycle wire. Test real Worker/D1/DO MP/HP payments, exact replay, stale/cross-CID/World/malformed reply; commit checkpoint.
- [ ] RED/GREEN actual skill bridge: real installVoCong root/child emission and private impact hooks, valid token/resource behavior, callback propagation and cancellation; batch/retry/error integration. Preserve source policy rows and regenerate only changed source fingerprint.
- [ ] Review production/test changes with existing JavaScript reviewer and resolve findings.
- [ ] Browser actual cast input/animation/projectile through main, paid MP and HP cost, server actor damage/death/drop/pickup, travel while pending; full available tests and targeted coverage/dry-run.
- [ ] Commit code and handoff with fresh LOCAL images, dependency manifest and exact remaining gates. Final integration session alone owns candidate/deploy/edge verification.

Closeout per user time limit: resourcesGREEN94ea857 and paidattackGREEN5851265 reviewed/no blockers;10focused scripts and actualMP/browser kill/drop/pickup/cancel passed. HP-cost browser/fullsuite/full effects remain unverified. Max5500ms pre-animation windup now extends attack windows only, no hitquota/cost/level changes. See FINAL-HANDOFF.md; no new phase/deploy and no claim fullgoal complete.
