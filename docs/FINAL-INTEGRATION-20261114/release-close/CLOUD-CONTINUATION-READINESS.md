# Cloud continuation readiness — 2026-11-14

Status: feasible for JX1 web development, not yet a prepared cloud environment. This is a handoff inventory, not evidence that a cloud clone/build/browser test has passed.

Official product references checked on 2026-11-14:
- https://learn.chatgpt.com/docs/cloud
- https://learn.chatgpt.com/docs/environments/cloud-environments
Codex Cloud supports coding tasks with connected GitHub/GitLab repositories, reusable environments, separate task working files, and review/commit/PR workflows. Environment configuration carries tools, network access and variables/secrets. Existing tasks keep their own state; saved state does not replace source control. The current Windows folder and its other local chats must not be assumed automatically present in a new cloud task.

## Verified local inventory

- Final repository: C:/Users/Admin/.codex/worktrees/jx1-final-integration/WEB VERSION. Branch codex/jx1-final-integration-20261114; HEAD620eb97a4b53c7d531db9f73e5ea92085bb3a0f5 at inventory. Group3 merge remains uncommitted with15 unmerged index paths; this HEAD is not a cloud handoff candidate and working files are not a release.
- `git remote` returned no configured remote in this repository. No repository was created, pushed or published by this readiness check.
- Verified deployed QA source80d4680; evidence-only successor d5e67ef on isolated staging-sn-hotfix worktree. Worker version bac65ffc-7bed-42ab-a611-218db147a7b0. Full five-source integration remains open.
- Stack confirmed in backend/wrangler.toml: JavaScript client and Cloudflare Worker, D1, Durable Object Phong, R2/static media. Use the selected release config explicitly; default wrangler.toml names production resources and is not an implicit deploy instruction.
- No root/backend package.json or lockfile was found by the targeted inventory. Existing test invocation uses Node25.9.0 with `node --import ./backend/test/register.mjs backend/test/<suite>.mjs`; register loads loader.mjs. Wrangler4.162.0 is the tool recorded in the last actual staging deploy. Pin the release tool versions when preparing the cloud environment; do not claim a reproducible install without a fresh test.
- Large baseline media is deliberately excluded by .gitignore and README-CHECKPOINT.md. Source clone alone cannot fully render the game. The prepared static overlay inventory has22,993files /2,340,790,840bytes; baseline media must be provided through an authorized accessible store with a manifest and hash checks. The existing local static payload has an older source snapshot and must not replace final source files.
- Source-fidelity generators/tests reference adjacent server clone/server1 and Client_VLTK, outside the web repository. Native probes use a separate WSL environment. The Windows parent-path junction recently added by final is local infrastructure, not a portable source dependency.
- Browser checks currently use local Playwright under excluded _round2_lab/node_modules. Install browser tooling and browsers in the cloud explicitly and re-run browser checks there. Screenshots in C:/... are not portable URLs or an automatic cloud asset store.

## Handoff to assemble after the integrated candidate is GREEN

1. Record full commit SHA, branch, five-source contribution manifest, test commands, actual results and remaining risks. Commit the needed tests/tools/docs explicitly: .gitignore excludes broad docs/test/tools patterns, so presence on disk is not proof of remote availability.
2. Put the reviewed web repository in the chosen connected private GitHub/GitLab repository; verify the same SHA can be fetched. Keep runtime accounts, save.json, full SQL backups and credentials outside source control. Destination/access are not selected by this inventory.
3. Restore the versioned baseline media through the approved store and hash-check it; include a small documented fixture set for fast tests. Supply native reference data only to tasks that require it.
4. Prepare and validate the environment: release-pinned Node/Wrangler, Python and browser tools required by selected checks; portable relative paths; mock/local D1/DO tests separated from staging tests. Confirm a fresh clone works before calling it ready.
5. Provide a concise CLOUD-HANDOFF/AGENTS instruction entry with source owners, real acceptance evidence, unresolved A/B/C/combat/economy/load work, commands, screenshot reporting after each phase, and release/rollback process. Do not rely on the cloud task having read five local chats.
6. Configure staging service access and necessary credentials in environment settings only when needed. Continue the single-owner deployment queue to prevent cloud/local tasks overwriting each other. Production remains a separate release decision.
7. Keep native Windows/MSVC/DirectX checks and any Windows-only live game verification on a suitable Windows runner; mark absent native/reference checks as not run, not pass.

No cloud task/environment has been created by this report. Final Phase6 handoff should update all moving SHAs and recheck prerequisites; do not use this inventory as a final release manifest.
