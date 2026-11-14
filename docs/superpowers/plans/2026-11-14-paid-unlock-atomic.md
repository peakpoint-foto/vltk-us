# Paid assistant unlock atomic repair

- [x] Reproduce debit-before-history failure, ignored history and missing fresh-schema table on strict SQLite and real local D1. Cover both fee types, replacement CID, retries and concurrency. Commit RED4038c4254b76208f9325846ceba55da046f1f2f8:9PASS/3FAIL per backend.
- [x] Bind raw character ID/version across retries. For paid `mo` unlock only, declare intended history schema and batch Xu/flag write with history upsert/guard. Keep fees and task generation policy unchanged; other task branches remain separate audit work.
- [x] Review, run shared economy regressions (12strict+12D1+60related=84PASS), commit GREENfedc11fc37ab3b1790773a0219b3c486931220ce and detailed dependency/schema/rollback handoff with image. No independent staging deployment; full goal and E09 remain open.
