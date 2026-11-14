# FINAL-HANDOFF — Hai realm web, checkpoint H3a

Ngày14/11/2026. Chốt phần đang làm theo yêu cầu điều phối giới hạn thời gian/token. **Không chứng nhận toàn bộ MVP M0–M6, H3 hoặc H4 hoàn tất. Không deploy.** Session final `01a1da56-27f9-7333-877f-d9dd7fc4dbe3` tiếp tục là soleowner staging chung. Không có outboundchat hoặc thao tác staging trong lượt này.

## SHA, base và cách lấy source

- Nhánh `codex/brainstorm-two-realms-design-20261114`.
- GREEN source cuối: `392a0019cb008f388ef8d00bdb314cd03add6979`.
- Tree riêng `WEB VERSION/`: `bf009131106d33d1788018c018ee33a0f7427d4f`.
- Base trước H3a: `4c2c0e99849783a0581ee3d0c25002e3845393ed` (H3.0 stats, tree`0fbc596a0c51ed4e3863538c61e21bad369abf60`). Docs kế tiếp`0cf235056e4e87631d4719789e2bf07176fcc5de` không đổiwebtree.
- Dependency H2: `5fa8b5d5f53acbb030a98bdb67ae1f78f034b15b`, xem`two-realms-web-5fa8b5d.md`; H3.0 xem`two-realms-web-4c2c0e9.md`. BaseH3.0 đã chứa các dependency trước; không lấy riêng resolver mà thiếu catalog/cast/runCAS/migration nền.
- Thứ tự delta trên outerrepo sau base: `0ffd284cf84ce9131a07a628416132c77c9441ce` (REDpure) → `78ff7a79c618336041dcbf28c4ce97fc9fd251a2` (REDruntime/series) → `9357eaa1fe5cb4834845baf70a595caa2a4871ad` (REDnativeMPbypass) → `392a0019cb008f388ef8d00bdb314cd03add6979` (GREEN). Không deploy ở các RED checkpoint.
- Source toàn cây: `git archive 392a0019cb008f388ef8d00bdb314cd03add6979 "WEB VERSION/"`. Repo web độc lập cần import/diff từ đúngsubtree; không cherry-pick nguyênouterrepo đemdocs/backendtests thànhstatic. Nếuđãcóđúngbasewebtree, patch từ`git diff --binary 4c2c0e99849783a0581ee3d0c25002e3845393ed 392a0019cb008f388ef8d00bdb314cd03add6979 -- "WEB VERSION/"` chỉ chứawebdelta (khiapplyvàorepoweb cầnstripwrapperpath đúng). Final tựràsoát/apply, phiênnàykhôngthựchiện.

## Files delta H3a

Mới: `backend/src/va-combat-resolver.js`, `backend/test/va-combat-resolver.mjs`, `backend/test/va-resolver-runtime.mjs`, `backend/test/va-resolver-figure.mjs`.

Sửa: `backend/src/api/nhip.js`, `pve-runs.js`, `pve-va-motion.js`, `pve-va-state.js`, `va-cast.js`, `va-combat-catalog.json`; `backend/test/va-cast-ws-runtime.mjs`, `va-combat-catalog.mjs`; `src/game/vocong.js`, `tools/chuan-hoa/va-combat.mjs`, `package.json`. Docs ngoàisubtree: progress vàplanH1–H4. Không migration/dependency mới.

Manifest chính xác15webfilethayđổi so vớibaseH3.0: `docs/handoff/web-files-392a001.tsv`, gồmrelativepath/Gitblob/persistedworktreeblob. Đãkiểm cả15filetrênđĩakhớpblobcủa392a001 sauGREEN; bao gồm module/testmới vốn bịignoreởparent, không chỉcácfilehiệntrongstatus. Manifestkhôngchứngnhậnbảnghép/stagingcủasessionfinal.

## GREEN đã có

Run3persisted nối tickresolver với cadence500ms/cursor18Hz ≤9frame/call. Có basicmelee/homingranged/singlephysicalstraight childrecipe (native10→216), consume/cancelcostởfire, gearpoison6nhịp/cold/leech, directLOS ởfire/flight/contact, expiry/wave/deathguards. Nativeleveloverride speed18/life4 được dùngthayraw30/life3. Catalogthêmseries từcùng8nguồnhashđãpin, dùngsharedskDamagevớiRNGlocal/defaultbrowserkhôngđổi.

WaveEXP theo webpinned nhưcũ, CTC1x/PHLT2x; runCAS/actorCAS/cost/EXP/award cùngtransaction. `combat.awardSeq` độc lập`castSeq`vàlegacy`seq`; award source`pve-va-cast`. Không dùnghitreportclientlàmquyền. Cácnhánhrecipechưahỗtrợcancelkhôngtrừcost, khônggiảlậpđãhỗtrợmọichiêu.

Review bắt P1legacy`/api/nhip mp:100` hoànMP46→75. Đã có REDnative ở9357eaa rồifixguardtraownedpersistedrun3 vàgiữMPtuyệtđối, khôngdùngflag. Thuốcthật vẫnđi bagconsumeDrinks; **điều này chưa là toàn bộhealthauthorityH4**. Reviewer xácnhậnfix, khôngP1/P2cònđượcpháthiệntrongphạmviH3a.

## Commands và kết quả

Chạy từ`WEB VERSION/backend`:

```powershell
node --import ./test/register.mjs --test ./test/va-combat-resolver.mjs ./test/va-resolver-runtime.mjs ./test/va-cast.mjs ./test/va-cast-runtime.mjs ./test/pve-va-state.mjs ./test/pve-va-motion.mjs ./test/mvp-pve-runtime.mjs ./test/realm-mint-routes.mjs ./test/weekly-pve.mjs ./test/va-combat-catalog.mjs
```

**85/85đạt** trênsourcecuối sauMPfix, gồm9pure/4runtime mới,5writeboundaryrollback/tick+cast/death/movementCAS vàrealmEXP. Purecorecoverage trướcintegration:100%line/81,77%branch; resolvercorekhôngđổi saulầnđo đó. Unitkếtoán dùngtargetHP1 vàRNG0qua contextnộibộ`c.random`, khôngcóheader/packetoverrideRNG vàkhôngglobalpatch. KhônglấyfixtureHP1 làmchứngnhậnbalance/617targetnative.

Nativecuối sauMPfix, từbackend:

```powershell
$env:AUDIT_TOOL_MODULES='C:/Users/Admin/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules'
$env:MVP_VA_RESOLVE='1'
node --import ./test/register.mjs ./test/va-cast-ws-runtime.mjs
```

**CTC/PHLTđềuđạt**:auth/API/D1/WS;2skill10resolve;MP50→46;8tick1commit;forgedpulseMP100vẫngiữ46;restart/replay/death/newcast/legacyvadguards;khôngkill/award, gold95000/quota1giữnguyênngoàientry. Lineup16targetHPnativekhônghạ. RNGnativekhôngép:CTC2miss,PHLT1hit27/1miss. `test:pve:resolve:ws` gọicùngscriptvới`--resolve`; default`test:pve:casts:ws`vẫngiữtestH2khôngtick.

Không chạy lại browser/fullload ởH3a; ảnhbrowsermớinhất ởH3.0 đãkiểmlegacycả2realm. Khôngcoi nó làgameplayv3. Khôngchạylạisuitetrùngrộng saufocusedGREEN theođiềuphốichốtthờigian.

Ảnhphase mới nhấtđãxem: `C:/Users/Admin/.codex/worktrees/two-realms-design/NEWEST/WEB VERSION/test-results/mvp-va-resolver-392a001.png`. NguồnJSON`mvp-va-resolver-ctc.json`/`phlt.json`, SVG`mvp-va-resolver.svg` trongcùngthưmục. Sinhảnh bằng`va-resolver-figure.mjs` sau testnative. Artifactkhôngtracked/deploy. Ảnhbackendtrace, khôngUIgameplaymới.

## Các mục còn mở / bước kế tiếp

1. H3fullrecipe:AOE/multishot/events/magic/buff/curse/trap/dash/aura; hiệnunsupportedcancelkhôngcharge. Geardoc6nhịpkhôngthayfullskillDOT.
2. **Weeklyproofv3chưanối:** validatorhiệncònyêucầulegacyseq>0 trongkhiresolvergiữseq0. Cầnverifyawardledger/cursorriêng vàtestfull617targets/28wave rồiweekly. KhônggáncastSeqvàohitACKđểláchvalidator. H3anày chỉtestv3waveawardbằngHP1fixture, chưachứngminhfull617native.
3. H4HP/ST/NPC/potion/regen/status/clientauthority vàplayability thật cả2realm, geometry/skill/resume/deathbrowser; mớiMPpulsebypassđượcđóng.
4. GiữtoànbộlootVA/VDroster/TK/A03/E07provenance/M5–M6/guild-siege/donateadapter/50–100–200load/pilot7ngày/releasegates trongtodo gốc. Mục tiêuMVPtoànbộchưađạt.

## Flag và rollback

Default/`legacy-v2`giữluồngcũ. **Khôngbật`intent-v3`public** ởcheckpointnày. Persistedrun3vẫnbịguardlegacyvadkểcảtắtflag;khôngdowngrade/xóarun/receipt/journal. KhôngrollbackvềH1khi córun3; giữsourcecóguard/read/exitrun3. Nếumuốnngừngnhậnrun3mới,đểflaglegacy vàsettle/drainrun3hiệncótheoguard,khôngxóanhậtký. Publiccutoverphảidrainrun2vàhoànthànhH3/H4/M6. Stagingchungchỉsessionfinalquyếtđịnhvàthựchiện.
