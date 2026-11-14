# Paid assistant unlock atomic repair

- [ ] Reproduce debit-before-history failure, ignored history and missing fresh-schema table on strict SQLite and real local D1. Cover both fee types, replacement CID, retries and concurrency. Commit RED.
- [ ] Bind raw character ID/version across retries. For paid `mo` unlock only, declare intended history schema and batch Xu/flag write with history upsert/guard. Keep fees and task generation policy unchanged; other task branches remain separate audit work.
- [ ] Review, run shared economy regressions, commit GREEN and detailed dependency/schema/rollback handoff with image. No independent staging deployment; full goal and E09 remain open.
