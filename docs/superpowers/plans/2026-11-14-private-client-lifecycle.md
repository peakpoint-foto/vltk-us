# Opt-in lifecycle của bãi riêng

Mục tiêu: nối mainWorld vào transport/view/basic bridge hiện có, tự lấyowner/CID bằng authenticatedRPC, bindposition trước sequencedpulses, giữ ticket qua cùnghero và đóng client/bridge cũ trước travel. Không tựbật từenv/luat; controller chỉ chạy khi được gắn explicit vào Net.privateFarmLifecycle trong fixture. PRIVATE_FARM_V2 vẫn tắt trênstaging.

Controller enter: capturegeneration/World/hero/slot; failclosedblankordinarypool vàauto pause, sync realposition bằng Net.pulse vàapplyreply đúngWorld; enter RPC lấyowner/enroll. Nếuchưa cócursor cùngCID/hero thì issue+bindposition rồisync vàopenfresh farmstream; nếucó thìadopt initialack0 khôngdoubleenter. Validateaftereveryawait. Plan thiếuslots quanhplayer bằngspotNear và spacing/bounds/walkability; server chọn tpl/lvl/series/HP. Client lưureadonlysnapshot đểplan. Attachordinarybridge, restoredesiredauto. Tickboundedrefresh lấp slots đãchết, khôngretire/repositionelite hoặc rerollwounded. Leave cancelsgeneration, detachesbridge, closesclient, pausesoldWorld; city/shared/native khôngquétNPC/mobs. onErrorbáo1lần vàkhôngfallbacklegacy.

Main hooks optional tại gotoZone/trước load, saupublishWorld (onPulse→receivePulse), sampletick; absentcontroller giữbehaviorlegacy. Client.adoptentry dùngresponse đãauthenticated, guardACK0/owner/currentWorld nhưstart. Testfakes chỉalgorithm/lifecycle; browser mainhooks real53→145→53→145, sourcepool/refill/basicdeath/reward/pickup, đổiWorldgiữresponsecũ khôngapply. RED/GREEN+review+fulltests/dryrun+ảnhnewbuild.

Gates còn: fullpaid/root/child/DOT/trigger/aura bridge, effects/resources/servergeometry/travelrules, fullNPC/shared/native/regression/multitab/reconnect/death vàmaincapabilityrollout. Controller basic-only chưađược tựenable cho ngườichơi.


## Bổ sung sau kiểm thử và review

Gateway truyền trusted initial positionbinding vào DO; admission kiểm binding trước enter, chặn yêu cầu vao cũ đang đợi làm resetstream mới. Publicbody vẫn chỉ o/viec/packet. Backend epoch regression giữ request trước queue, rebind/newentry rồi release oldentry;409 và storage không đổi.

Controller giải quyết cursor khác hero trước pulse, kể cả chuyển hero vào thành;501 chỉ cho phép firstsync/enroll của hero chưa có marker. Generation/currentWorld/hero/cursor kiểm trước bind response. Context opening giữ retry sau lỗi position tạm thời và giữ auto qua leave; basicbridge truyền lựa chọn auto trước khi pause để retry không bật/tắt trái ý người chơi. City cùnghero không gọi farm/position và không quét mob. Người chết/shared/native không mở farm. Không autoactivate module.

Các RED review:59c2f6b đổihero/auto;57e0ee4 retryhandshake;601a57d leavehandshake. Fake cursorclear được sửa đúng realNet và reverify RED bằng đảo duy nhất điều kiện leave, sau đó GREEN. Reviewer xác nhận không còn finding áp dụng trong checkpoint opt-in này.
