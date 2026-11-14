# WIP — weekly proof v3, tạm dừng theo yêu cầu điều phối

**Không GREEN, không deploy hoặc tự tiếp tục.** Ngày14/11/2026 nhận yêu cầu tạm dừng mục tiêu sauhandoff để bảo toàn ngân sách/chuyển sangcloud. Phần dưới mới phát sinh saubàn giao392a001; chưa là checkpoint sản phẩm được duyệt.

- GREEN source đã bàn giao vẫn là`392a0019cb008f388ef8d00bdb314cd03add6979`, webtree`bf009131106d33d1788018c018ee33a0f7427d4f`.
- HEAD trước lưuWIPdocs:`7ddc20e5ce05ca71efaf855cd37fe3785b97f683` là**REDtestcommit**, không dùng làmcandidateGREEN.
- Worktree giữ nguyên2trackedmodifications:`backend/src/weekly-progress.js`, `backend/test/va-cast-ws-runtime.mjs`. File mới`backend/test/va-resolver-weekly.mjs` bịparentignore nhưng đãđượclưu trongZIP. TestRED`backend/test/weekly-pve.mjs` đãcommitở7ddc20e và cũng cótrongZIP.

## Phục hồi

Thư mục này trênđĩa có`source-and-evidence.zip`, `tracked-delta-from-392a001.patch`, `manifest.tsv`. ZIP lưu4sourcefileđúngrelativepath từworkspace và4JSONbằngchứng; đãkiểmZIProundtripkhớpfiletrênđĩa. ManifestghiSHA256/size từngfile. Patchchỉgồmdeltatracked soGreen392a001; **khôngchứa file mớiignored**, nênkhôngphục hồibằngpatchđơnđộc.

ZIP/patch/evidence làartifactlocal, khôngpublish/deploy. Khi chuyểncloud phải sao chépZIP+manifest này; không giảđịnhfileignored đãcótronggitarchive. Khôngreset/xóa workingcopy đểchốtbảnGREENcũ. Khimuốntiếptục sauhumanra lệnh, tạocheckoutriêng từGreen392a001 vàkhôiphục4sourcefiletheomanifest; giữcácbằngchứngđểđốichiếu.

## Nội dung WIP

Thayweeklyproofv3từlegacyhitACK sang đủ28receiptserver`pve-va-cast`, đúngsequence/wave/CID/policy/nativeEXP+completionbonus/realm1x2x vàtổngsettledresult. ExactorderedJSONsignature được kiểm ngaytrongtransaction cộngdấu, chốngreceiptđổisauđọc kểcảrunversionkhôngđổi. Unknowncombatversionkhôngfallbacklegacy. Legacyv2giữhợpđồngcũ.

## Bằng chứng đã có, không gọi GREEN

- RED7ddc20e táihiệnv3seq0bịtừchối vàunknownmode4+seq617đượcnhậnnhầm.
- 32focusedweekly/HTTPđạt saudraftfix; module99,25%line/97,17%branch. Reviewer khôngP1/P2trongdiffweeklyproductiontại thờiđiểmreview.
- `va-resolver-weekly.mjs` đạt hai realm:617castthật qua service/28wave/28award/tick/leave rồi8claim→2marks1commit. **HP1/RNGnộibộ0/vịtríserverđặtởtargetnativehợplệ** làfixturekếtoán; geometryvẫnbật. Không làngườichơithật/đườngdithật/balance/nativegameplay617.
- NativeWorkerHTTP/D1 hai realm nhập chínhrecord từfixtureproducertrên:discoverproof,8claim→1commit/2marks,actorwallet/EXPkhôngđổi. NativeCTC/PHLTđềuđạt. Đây lànativeproof/APItest, khôngphảinativechơixong617target.
- Tiếntrìnhtestcuối do phiênnàytạo (session54651) đãhoànthành exit0; khôngcònđợihoặckhởichạylạitest.

## Bước tiếp sau khi human cho tiếp tục

Reviewphầnnativefixturetestmớibổsung, kiểmphạmvischema/queryvàreceiptimmutability, chạyfocusedcầnthiếttừcheckoutphụchồi; chốtquyếtđịnhGREEN hoặcgiữWIP. Chỉ sau đó mớicậpnhậthandoffmớivàảnhphase. Khôngthayhandoff392a001 đãghim. ToànbộH3AOE/event/magic/buff/NPC/health/client/loot/VD/E07/M5–M6/load/pilot vàreleasetheokếhoạchgốc vẫnchưađạt.
