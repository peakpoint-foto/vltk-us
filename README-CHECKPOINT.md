# Server1 web client checkpoint

The phase branch builds on the shared source snapshot `ea220a0`, which was
created by a concurrent audit. This checkpoint records the verified map/NPC/drop
phase in a separate worktree without including the unfinished combat-budget
changes in the shared working directory.

Code, generated JSON catalogs, schema, focused tests, tools and source-fidelity evidence
are versioned. Account data (`save.json`), credentials, local databases,
dependencies, working caches and the large existing baseline media are excluded.
Existing local media is retained without modification. A fresh clone needs that
baseline media restored before the game can render fully. New Đại Lý162 and Dương Châu80 map
assets are versioned with this phase, together with selected icons and previews.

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

Đại Lý162 can be rebuilt from the adjacent original client/server data:

```text
python -X utf8 tools/giai-ma-map/dung-lam-an.py --city 162
python -X utf8 tools/giai-ma-map/trich-lam-an-npc.py --city 162
python -X utf8 tools/giai-ma-map/trich-npc-lua.py "../server clone/server1/script" "_giai-ma-map/ra/162/npc-lua.json"
node tools/giai-ma-map/phat-hanh-dai-ly.mjs
node tools/giai-ma-map/phat-hanh-dai-ly.mjs --kiem
```

The legacy builder filename defaults to Lâm An176 and also accepts `--city 80`.
Both city publications are included. Its current five NPCs cover Mạc Sầu's
initial letter handoff, three station NPCs and Võ Lâm Truyền Nhân. City shops,
other NPCs and later quest steps remain in the active objective. Dương Châu80 currently publishes four station NPCs, Võ Lâm Truyền Nhân and the smith’s Sơ nhập quest/repair options. Native shops remain pending.

Rebuild Dương Châu using the same three Python commands with city/output80, then run:

```text
node tools/giai-ma-map/phat-hanh-duong-chau.mjs
node tools/giai-ma-map/phat-hanh-duong-chau.mjs --kiem
node tools/kiem/duong-chau.mjs
```

Native pharmacy publications (Đại Lý/Dương Châu) use Sale99. After publishing both cities, rebuild and check catalog/client items/server vendor sites with:

```text
node tools/chuan-hoa/cua-hang-nguon.mjs --sinh
node tools/chuan-hoa/cua-hang-nguon.mjs --kiem
node --import ./backend/test/register.mjs backend/test/cua-hang-mua.mjs
node tools/kiem/duoc-diem.mjs
```

The source currently prices potion41 at1 for purchase and yields3000 on resale; an isolated native economy probe reproduces that anomaly. Source prices are preserved. Detox and scripted pharmacy quest/services are still pending; see the implementation log.

Pharmacy quest data/item142 can be rebuilt and verified with:

```text
node tools/chuan-hoa/duoc-diem-nhiem-vu.mjs --sinh
node tools/chuan-hoa/duoc-diem-nhiem-vu.mjs --kiem
node --import ./backend/test/register.mjs backend/test/duoc-diem-nhiem-vu.mjs
node backend/test/duoc-diem-ui.mjs
```

Detox medicines21–25 now reduce current poison by their native amounts (100/200/400/800/1200) without HP healing or a timed immunity buff. Native item-application corpus: docs/CHUAN-HOA/detox-item-probe.gdb and detox-item-native.txt. Check with backend/test/thuoc-giai-doc.mjs. Poison remains simulated by the existing web combat model; inventory consumption and acknowledgements are server-owned.

City shop catalog now includes native Sale4/5 (Dương Châu) and16/17 (Đại Lý), plus99. Rebuild both city publications before running cua-hang-nguon.mjs --sinh/--kiem. Verify with backend/test/cua-hang-thanh.mjs and tools/kiem/cua-hang-thanh.mjs. Purchases use native goods IDs to distinguish element variants; white equipment has separate inventory slots and native durability. Dynamic city-war tax and special item-use services remain pending.
