# Server1 web client checkpoint

The phase branch builds on the shared source snapshot `ea220a0`, which was
created by a concurrent audit. This checkpoint records the verified map/NPC/drop
phase in a separate worktree without including the unfinished combat-budget
changes in the shared working directory.

Code, generated JSON catalogs, schema, focused tests, tools and source-fidelity evidence
are versioned. Account data (`save.json`), credentials, local databases,
dependencies, working caches and original/exported bitmap media are excluded.
Existing local media is retained without modification. A fresh clone needs that
media restored before the game can render fully.

Source-normalization tools read the adjacent `server clone/server1` and
`Client_VLTK` directories. These original data directories are outside this
repository. Native probes use the separate `VLTK_Online_Clone` WSL environment;
they do not attach to the running game server. The local browser checks use
Playwright installed under `_round2_lab/node_modules` and a server on port3010.

Useful checks, run from this directory:

```text
node --import ./backend/test/register.mjs backend/test/npc-luck.mjs
node --import ./backend/test/register.mjs backend/test/so-nhap-thanh.mjs
node --import ./backend/test/register.mjs backend/test/trang-bi-native.mjs
node tools/kiem/kiem-module.mjs
```

Progress, verified behavior, known gaps and full-suite results are recorded in
`docs/MAP-SERVER1-IMPLEMENTATION.md`. The overall map/NPC/drop objective remains
active after this checkpoint. Full-suite results refer to the shared workspace,
which also contains integration fixtures belonging to the concurrent audits.
