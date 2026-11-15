# Thứ tự chuyển giao vị trí private — kế tiếp group3

Phạm vi: chống stale/out-of-order nhip và phiên cũ, sau khi stalePUT đã sửa. Không thay luật map admission hoặc gọi đây là fullgame release.

Thiết kế: explicit authenticated POST private-position mở một writernonce mới cho characterCID đã privateenrolled/managed. Firstissue cần PRIVATE_FARM_V2=1, reader/reissue existingposition cần còn hoạt động khi flagoff. D1 srv.privatePosition cóCID/nonce/seq/zone/epoch, CAS cùnghero; marker hỏng failclosed. Nhip guard trước sideeffects, seq tăng (cho phép gap) và nonce/CID khớp. Seq/position commit cùng resource/claim mutation. Duplicate/outdated packet409 không commit bất cứ drink/reward/movement gì. Nhip mới cóseqcao hơntớitrước thắng. Latestissued tabnonce vô hiệu writer cũ. Marker phải được giữ trong normal/adminautosave.

Client: PositionCursor opt-in +Net.pulse/leave hỗ trợ khi đã bind explicit. SnapshotACK xác nhận seq chínhrequest và CID/nonce; response cũ sauresponse mới hoặc cursor thay thế bị chặn trước applyServer. Không tựbind từ main, không bậtflag. Mấtpulse dùngseqmới; drink/rewarddurableACK vẫn chốnglặp. Bodyextra không overridepacket do cursorcấp.

TDD: unit cursor API and Worker/D1 firstissue/oldseq/newtab/flagoff/malformedCID/potion pending protection; RED thenGREEN checkpoints. Browser: realmain map53→145, giữ pulse53seqthấp tới sauseqcao145; không lùiD1map/UI, vẫn ordinarykill/claim/pickup. Regressions+dryrun+review+ảnhnewbuild. Handoff dependency cập nhật, chỉ finalsession deploy.

File: backend/private-position.js, api/private-position.js, index route, api/nhip guard/mutation, api/nv positionownership; src/game/private-position.js +net.js; backend/test/private-position-order.mjs; tools/kiem/private-position-order.mjs; docsmanifest.

Còn gate sau checkpoint: server travel/portal authorization, fullmode/globalepoch bound privateDOstreams/castidentities (A→B→A), oldcastcancel, lifecyclemain/CID/fullpaidproducers/resourceeffects/collision/geometry, multitab/reconnect/death fullcycle/edge. Không nới guard, không phasehoànthiệngiả.

## Checkpoint kế: ràng buộc DO stream vào position epoch

Enter binds optional meta.position={cid,stream,epoch} from fresh D1 position (zone must match). Existing legacy meta without position remains readable; first adoption requires reenter, not silently grant oldcast identities. Command/replay/peek reject oldbinding beforepayment/HP/output. Enter resetsstream/casts only, retainsactorHP/generation/budget/outbox. Boundmeta cannot downgrade to missingposition. Coldvalidator accepts optionalstrictbinding; oldreader must not be used after adoption.

Phòng confirm compares admission positionbinding against fresh finalD1context before DOsave; prepayment checks samebinding against its fresh D1hero so travel/rebind duringhash cannot charge a new invalidcast. Gateway also compares initial/final binding afterroomresponse; no oldsnapshot publication across epoch. Canonical owner shape/namespace unchanged. Existing D1paid receipts retainno-refund cancellation policy ifepochchangesafterlegitprepayment; retryreusesproofonlywhileoldstreamstillvalid, nevercopyunusedcaststo newstream.

Tests: API epochadoption, A→B→A oldstream/replay/cast nocharge; samezoneseq changes do not cancel; finalhashrace/paidphase race; preservesactorHP/deathoutbox/budget onreenter/restart. Browser privateview/cast tokenbeforetravel cannotbeusedafterreturn, freshentrysameUUID/HP thenkill/claim/pickup. Fullglobaltravel authorization/clientlifecycle/effects remainfuturegates.
