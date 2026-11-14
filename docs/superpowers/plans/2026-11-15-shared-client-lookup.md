# Shared client lookup implementation plan

> For agentic workers: execute this approved portal/wiki integration sequentially with TDD and the required independent review before release. Do not delegate implementation or change unrelated game work.

**Goal:** The actual game lookup uses the verified wiki catalog without selecting a different entity when groups share a raw ID.

**Architecture:** Preserve the existing authenticated API contract, every legacy group/item ID and private game-only entries. Use a group-qualified selection reference only inside the client UI. Keep the source game snapshot frozen; the original E checkout is being edited separately.

- [x] Revalidate the last deployed UI phase and active goal. Previous goal turn made progress: runtime9e97670 deployed as production1c46890e and verified.
- [x] Boot the full frozen game under isolated local Wrangler/D1/R2/DO, with a dedicated local account/character. Actual HUD reproduction: clicking Hắc Diệp Hầu opens Biện Kinh because both IDs are37.
- [ ] RED/GREEN for scoped item selection, legacy references and portal `/play/` HUD asset URL resolution. No renaming of API IDs or gameplay changes.
- [ ] Update `huongdan.js` desktop/mobile rows and `trothu.js` quick lookup to retain group context; add small `lookup-ref.js`. Fix `hud.js` URL base to honor the existing HTML base.
- [ ] Real browser game tests: enter local character through the actual selector, click HUD, search and select repeated IDs in both desktop/mobile, test helper quick lookup and all verified entities, ETag/304 and failed-load retry. Record baseline errors separately; do not silently waive new failures.
- [ ] Stage safe authenticated GET `/api/tra-cuu`, with shared-client flag1 only after review; gameplay writes stay blocked. Verify real client modules and API over staging with owned QA credentials, revoke roles/sessions in finally.
- [ ] Independent runtime/security/release review. Freeze only reviewed files against production1c46890e; commit, artifact tests, stage, rollback flag check, enable production shared flag only after evidence passes, verify and commit release evidence.

Full gameplay regression, public schedule runtime/schema, content publication, privacy/terms completion, five-repeat performance budgets and remaining F gates are separate outstanding requirements of the unchanged original design.
