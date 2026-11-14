# Dã Tẩu financial settlement and task owner plan

**Goal:** repair confirmed lost/duplicated assets in return/marker/log writes, UID-based corruption, truncation/capacity loss and wrong-slot/replacement task settlement. Preserve server1 as final standard, no production deploy.

**Source evidence:** current web marks `da_tau` paid before character credit then writes history separately. Return/cancel queries omit slot. It merges output by local UID and slices bag120. Native `global/seasonnpc.lua` calls `tl_checktask` before item removal/award; `task/newtask/tasklink/tasklink_head.lua`/`tasklink_award.lua` differ materially from simplified web completion/rates. The old `global/tasklink_head.lua` and `task/random` are different versions/systems and must not be substituted as authority.

**Architecture:** explicit schema helper declares missing task/history tables and appends nullable CID to legacy tables without assigning historical owners. New tasks capture CID in both manual and paid assistant creation. Unknown/mismatched legacy owners hold without deleting. Return stages CID/version character write, state1→2 marker and unique task history in one guarded batch. Inventory receives all rewards through `nhanMon`, no truncation; base random outcome is stable across internal CAS retry and applied to fresh inventory/UIDs. Preserve current reward formulas and task policy until source-authoritative completion work.

**Files:** new `backend/src/datau-schema.js`; `api/datau.js` return/accept/cancel; `api/tulam.js` task creation (paid unlock unchanged); new strict+actualD1 fixture; phase evidence and image.

- [ ] Reproduce failures/ignored marker and history, wrong-slot return/cancel, CID replacement, legacy owner hold, safe capacity/UID, competing claims, retry and fresh schema on SQLite and actualD1. Commit valid RED before source.
- [ ] Implement schema/CID-bound creation and guarded atomic settlement. Serialize new manual/assistant assignment with character CAS and conditional quota/duplicate guards. Keep all configured milestone outputs and stable base draw under retries; preserve legacy data.
- [ ] Review independently and run both runtimes plus related economy/assistant/inventory regressions. Reviewed GREEN code commit, full dependency/schema/order/rollback handoff and local image.
- [ ] Continue authoritative native task acceptance/completion/consumption, full native reward model and legacy reconciliation. These are NOT closed by financial persistence; E09/full online goal stay active.
