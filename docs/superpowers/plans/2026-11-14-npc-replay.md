# E46 — identity and committed acknowledgement for NPC operations

Baseline9dbeac9 on audit/online-economy-replay. Three real-handler regressions now reproduce separate-request replay. Run with AUDIT_NPC_REPLAY=1 and backend/test/npc-remaining-conservation.mjs using the existing register loader. Baseline35checks pass and3replay checks fail. Production was deployed previously at the user's explicit request. This phase works locally until its implementation and verification are complete.

## Required behavior

An upgrade selected for one item must not upgrade an output with a reused local UID. Repeating task completion must not accept another task. Delayed cancellation must not remove a later task. A lost response must recover the committed result and current canonical inventory without another debit or reward. Different intentional operations remain possible after refreshing the menu.

## Implementation sequence

1. Bind server-issued menu operation identity to raw CID and selected item or task generation. Store bounded issued/consumed state in protected character state. Validate the expected identity before mutation, including across CAS retries and character replacement.
2. Carry the issued identity in menu callbacks and requests. Capture it with the selection rather than rebuilding it from whichever character/menu is current when a delayed callback executes. Review native gateway behavior separately before changing shared Net methods.
3. Commit operation consumption and all item/currency/task changes with the same CID/version guarded character write. Replay must return an acknowledgement of the original operation and current canonical snapshot. It must never enter task acceptance or select a replacement item. Retired identities must remain rejected after the bounded receipt window expires.
4. Keep the selected random outcome stable across a request's CAS retries. Failed capacity or storage must preserve the operation's retry semantics. Define treatment of malformed or old protected state before introducing a migration.
5. Run the three RED regressions as GREEN and add concrete cases for changed input, forged identity, cross-CID replacement, two sessions, bounded retirement, lost ACK, real Worker restart and menu-to-request propagation. Verify normal upgrade/craft/dismantle and task acceptance/claim/cancel through the client entry points.
6. Request independent JS review, update the phase handoff, and commit. E09 combat/death authority remains a separate unresolved requirement in the full goal.

Implementation checkpoint uses signed menu quotes, a protected NPC revision and selected-state hash. Character row version remains the CAS write guard. Eight receipts and the monotonic NPC revision protect retirement. The three replay cases now run with the default38case suite. Client has sessionStorage recovery and owner/session guards. Helper4/outbox11/controller9/runtime24/browser3 pass, with independent JS/Python review. Detailed handoff and remaining E09 gates are in PHASE-E46-NPC-REPLAY.md.
