# E09 B25 — Ghi nhận HP về0 cùng action ACK trong durable storage

Baselinef187834 B24. REDe60ca65:2PASS/11FAIL behavioral checks về thiếu ghi nhận chết, actor/control identity và durability. Phase này nối dấu ghi nhận vào pipeline action hiện có, không chỉ thêm phép tính rời. **Đây là durable HP observation, chưa phải native combat admission hoặc financial reward certificate. E09/goal vẫn OPEN, chưa deploy.**

## Thay đổi

`backend/src/phong/pve-death.js` capture world/Map/actor references, per-life source facts, HP và observation cũ trước fixed internal executor. Sau executor thành công, host kiểm controls không đổi, ghi observation cho từng actor thực sự chuyển HP>0→0, validate world rồi lưu action ACK. `qcEvent` commit tất cả trong cùng DO transaction.

Record private `actor.pveDeath` chứa version1, deterministic ID `pve:zone:actorUid`, state=observed, facts(actor/spawn/life/template/kind/level/series/HPmax/nativeMPS/reviveFrames), fromHp, context(CID/visit/membership/world/source hashes) và action(stream/seq/intent fingerprint). Không có EXP/gold/items, reward owner, paid status, client death declaration hoặc wall-clock/native-frame giả định.

- Chỉ HP canonical trước/sau làm predicate. Executor result `{hp:0,dead:true}` khi actual HP vẫn dương không tạo observation. Actor đã chết không tự được cấp record hồi tố.
- Một area action có thể tạo nhiều observations; mỗi victim giữ facts/fromHp riêng và cùng cause action. ID theo actor life, không theo requester/stream, nên hai streams tranh một actor, exact retry hoặc đổi membership không tạo lần chết thứ hai.
- Context CID là **nguồn hành động**, không phải EXP/loot winner. Native contribution/distribution/team semantics phải chọn recipients; không mặc định trả thưởng cho CID cuối cùng gây damage.
- Records được validate, deep-freeze và seal property trước executor use; không sửa/xoá/đổi sang paid hoặc hồi sinh cùng actor life từ action sau. Loaded records được kiểm lại với world/actor facts và seal lại, không auto-heal corrupted data.
- Không thay storage type/prefix/SQL schema: record nằm trong mob row cũ, enumerable khi spread/structured clone. HP + private observation + action ACK dùng cùng existing transaction. Public actor snapshot vẫn dùng whitelist và không lộ observation/context/stream metadata.

Observation chỉ có structural/source integrity trong server-owned storage, không có chữ ký bearer. Không nhận một JSON observation từ client rồi cấp quyền chỉ vì schema/hash đúng; source hashes không phải authentication. Reader tương lai phải lấy record thật qua internal authoritative owner và kiểm đủ combat/financial provenance.

## Các invariant mới của action

`pve-action.js` yêu cầu durable storage interface cho execution; RAM-only action không được chạy. Existing preview admission/stream helper APIs không tự trở thành combat endpoint. `PveWorld.fetch` production vẫn chỉ có admit/stream, flag mặc định off; không thêm execution/claim/inspection route.

Host giữ actor reference/Map/world identity, source facts cố định cho current preview life. Executor không được thay actor object, đổi Map key, reroll level/series/HPmax/template, hoặc hồi sinh HP0 dưới cùng identity. `pve-world.js` nay kiểm Map key===actor.u, đóng trường hợp relabel/swap key vẫn giữ đúng tập values nhưng làm target lookup lệch actor.

Tất cả stream control rows trong native host phải giữ reference và value của context/receipts/targets/v/stream/seq. Executor thay Map/row, gắn receipt array của người khác hoặc thay state của stream khác sẽ abort trước ACK. Việc chặn pointer alias ngăn host append ACK vào array của actor khác dù hai array trước đó cùng trống.

REDbb6856f: HP/ACK/observation có thể đổi nhưng world revision vẫn giữ1, làm read-side không thấy phiên bản mới. Host nay tăng revision đúng một lần trên accepted action, nhận cả executor legacy đã tăng+1, từ chối jump/decrement/overflow; replay không tăng. Đây là web consistency rule cho commit/version, không phải native combat clock hay balance rule. Không dùng revision để giả lập frame/respawn time của server1.

Hiện world preview chỉ support life1/static native spawn facts. Respawn/new generation, movement/dynamic transforms và native lifecycle/callbacks còn gate riêng. Observation không được xoá theo stream receipt cache hoặc quay vòng generation trước khi có cơ chế archive/settlement an toàn.

## Rollback và recovery

Action executor phải chỉ sửa owned state trong queued `qcEvent`, không giữ references để sửa sau return, không nested commit/delivery/financial mutation giữa chừng. Native hit validation chưa được cung cấp bởi callback fixture; function này vẫn internal.

Exception, invalid/oversized result, metadata/control mutation, validation error hoặc rejected transaction bỏ HP/observation/revision/ACK cùng nhau. Commit promise có thể reject sau khi thực sự commit: `qcEvent` giữ cơ chế invalidated load/reload từ authoritative storage; retry đọc ACK đã lưu và không execute/stamp lần nữa. Deterministic life ID không sinh token mới theo retry.

Records không có settlement/claim consumer, không có payout retry/alarm hoặc D1 economic writer. Không đọc mutable damage/contributor state sau đó để tự dựng lại earned reward; complete native plan và participant/context snapshot phải được freeze trong cùng action/death transaction trước khi có financial flow. B25 không chứng minh rollback side effects mà executor tự gửi ra ngoài.

## Bằng chứng kiểm thử

- New16JSgroups: actual canonical crossing/source record, result-declared fake death, restart/exact parallel replay, two-owner race, AoE facts, membership rotation, forged observation/actor/Map/control identity, existing observation edit/delete/revive, executor/result/storage failures, ambiguous commit,17corrupt-record variants, legacy dead/no-retroactive and RAM refusal, mid-put rollback, revision ownership/exhaustion và cross-stream receipt array alias.
- REDe60ca65 là behavioral failure trên module action đã có, không missing import/syntax. Revision REDbb6856f đạt14PASS/1FAIL trước fix. Mid-put failure test thực sự staging death mob put trước khi ném lỗi, không chỉ reject ở trước transaction callback.
- Newmodule coverage100%lines/100%functions/93.55%branches,80threshold đạt. Latest extra stream/overflow tests không đổi production math.
- Real local workerd/SQLite/D1 fixture28/28:25existing admission/restart checks +3new checks. Test-only subclass thêm private inspection và transaction fault injection, không nằm trong production class routing. SQLite transaction ghi death mob row rồi throw trước ACK vẫn trả lại HP1/revision cũ/seq0/no observation; successful fixed decrement nativeHP1/template539 ghi HP0/private observation/ACK; restart replay giữ exact result/record và không sửa bất kỳ character data/version nào.
- Runtime executor là fixed decrement để thử storage, không native learned-skill/hit/range/resource validation. NativeHP1 được lấy từ source catalog đã kiểm; không dùng fixture này làm positive gameplay hoặc entitlement proof.
- Root regression126JSgroups gồm new16, action14, shared-world22, owner11, admission19, legacyQCcombat9/authority6, room atomic14/budget15. Runtime28PVE +2room receipt D1 =156groups tổng. Source binding program kiểm37native catalogs; HP program kiểm5000supplemental native values/source hashes, ghi riêng không cộng thành test groups.
- Existing room runtime vẫn credit1250000EXP đúng một lần khi cạnh tranh claim và rollback marker failure; đây là backward regression cho room writer cũ, không phải new native death financial integration.
- Independent TypeScript/logic reviewer duyệt production, tự chạy15observations/action14/shared22 ở lượt review; independent code/persistence reviewer tự chạy15observations và28real runtime, duyệt actual mid-write/restart evidence. Thêm test-only coverage cho stream khác và safe revision exhaustion được root chạy16PASS; production không đổi sau final review. Logs `current-b25-*`.

Không đổi native math/config/source extraction: reuse B2 world/HP catalogs đã pinned server1, chạy lại37catalog/5000HP validations. Không thực thi ELF hoặc sửa server1. Không rerun unrelated numeric Python suites để tạo cảm giác coverage mới; B24 source/math proofs giữ nguyên nhưng không được tính vào156groups của B25.

Chạy từ root worktree:

```powershell
node --import ./backend/test/register.mjs backend/test/pve-death-observations.mjs
node --import ./backend/test/register.mjs backend/test/pve-action-stream.mjs
node --import ./backend/test/register.mjs backend/test/pve-admission-runtime.mjs
node --import ./backend/test/register.mjs backend/test/e09-economy-probe.mjs
```

## Bàn giao tiếp

E09 vẫn OPEN: zone19/template11/hero30 không actor/hit evidence vẫn195EXP+118lượng; zone319/template588/hero200 không tái hiện. Probe exit0 xác nhận lỗi còn tồn tại, không phải fixed. Không đổi hoặc đóng legacy kill reward route khi complete migrated positive gameplay chưa có.

Tiếp theo cần authoritative owner/CID/current membership và native actor/skill/resource/clock/range/LOS/combat context, actual native executor và KilledByNpc/death ordering/callbacks. Chỉ sau khi tất cả đó hợp lệ mới có thể dùng crossing record để nối frozen native reward plan B24, source EXP/money/items/drop eligibility và contribution snapshots. HP observation của fixed trusted callback không tự chứng minh những điều kiện đó.

Financial writer cần unique life/death consumption, all-participant atomic D1/DO resource/EXP/money/item/task/globalRNG effects, capacity/metadata conservation, exact serialization, lost-ACK/reconnect/replay recovery và durable outbox delivery. Actor ledger phải được giữ/archived an toàn qua respawn/GC/rollback; không auto-create rewards cho legacy HP0 hoặc caller-selected record. Full world/AI/skill/effects/player death/revive/loot/quest/room/boss/client reconciliation và positive browser/load evidence vẫn mở trong full plan. Goal active, chưa deploy production.
