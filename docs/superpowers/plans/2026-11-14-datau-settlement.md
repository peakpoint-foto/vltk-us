# Dã Tẩu financial settlement and task owner plan

**Goal:** repair confirmed lost/duplicated assets in return/marker/log writes, UID-based corruption, truncation/capacity loss and wrong-slot/replacement task settlement. Preserve server1 as final standard, no production deploy.

**Source evidence:** current web marks `da_tau` paid before character credit then writes history separately. Return/cancel queries omit slot. It merges output by local UID and slices bag120. Native `global/seasonnpc.lua` calls `tl_checktask` before item removal/award; `task/newtask/tasklink/tasklink_head.lua`/`tasklink_award.lua` differ materially from simplified web completion/rates. The old `global/tasklink_head.lua` and `task/random` are different versions/systems and must not be substituted as authority.

**Architecture:** explicit schema helper declares missing task/history tables and appends nullable CID to legacy tables without assigning historical owners. New tasks capture CID in both manual and paid assistant creation. Unknown/mismatched legacy owners hold without deleting. Return stages CID/version character write, state1→2 marker and unique task history in one guarded batch. Inventory receives all rewards through `nhanMon`, no truncation; base random outcome is stable across internal CAS retry and applied to fresh inventory/UIDs. Preserve current reward formulas and task policy until source-authoritative completion work.

**Files:** new `backend/src/datau-schema.js`; `api/datau.js` return/accept/cancel; `api/tulam.js` task creation (paid unlock unchanged); new strict+actualD1 fixture; phase evidence and image.

- [x] Initial RED08c93f9cde75b5f22ce9849b3bcb61681cd23b95:2PASS17FAIL on each backend; additional working-candidate forged-input RED29PASS1FAIL checkpoint2b2bd7f60d580590d3a18e5dbc256a23b64a1680.
- [x] Implement schema/CID-bound creation and guarded atomic settlement. Serialize manual/assistant assignment with character CAS and conditional quota/duplicate guards; validate catalog ID/type/current link/name. Keep all configured milestone outputs, reserve inventory and memoize base outcome through internal retries; preserve legacy rows.
- [x] Final30strict+30actualD1+168related+12paidD1=240PASS; Worker bundle2859999bytes passed. Independent scoped review approved. GREENf99a7eb2e91574193f8ee129222f749f54ab3da1; PHASE-E71-DATAU-ATOMIC.md/E71-REPORT.png record dependencies/schema/order/rollback and open authority gates.
- [ ] Continue authoritative native task acceptance/completion/consumption, full native reward model and legacy reconciliation. These are NOT closed by financial persistence; E09/full online goal stay active.
