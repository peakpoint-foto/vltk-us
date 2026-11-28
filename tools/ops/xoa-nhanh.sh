#!/usr/bin/env bash
# Xóa các nhánh đã nằm trong main hoặc đã squash-merge (claude/DE-XUAT-DON-PR-NHANH-20261128.md mục 2-3).
# Mặc định DRY RUN. Chạy thật: APPLY=1 bash tools/ops/xoa-nhanh.sh
# Mỗi dòng: <nhánh> <sha lúc lập danh sách>. Chỉ xóa khi tip hiện tại còn đúng sha đó (nhánh có commit mới thì bỏ qua).
# Khôi phục một nhánh: git push origin <sha>:refs/heads/<nhánh>
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git fetch -q origin
ok=0; skip=0
while read -r name sha; do
  [ -n "${name:-}" ] || continue
  cur=$(git rev-parse --verify -q "origin/$name" || true)
  if [ -z "$cur" ]; then echo "đã mất: $name"; continue; fi
  if [ "$cur" != "$sha" ]; then echo "BỎ QUA (tip đã đổi): $name"; skip=$((skip+1)); continue; fi
  if [ "${APPLY:-0}" = 1 ]; then git push -q origin --delete "$name" && echo "đã xóa: $name"; else echo "[dry-run] sẽ xóa: $name"; fi
  ok=$((ok+1))
done <<'LIST'
chore/g0-nguong 86dced83e6900b0796a55a4f9315d7d445fd796b
chore/go-release-proof cef36d5281d00a07a2e53e23e06eb0af71803b71
chore/luoi-an-toan 47924957f104317fc46b86e78492408912b31325
chore/r10-r11-r12-don-dep bb5d861c0fce194d098f0b90337767028cc7850a
chore/r6-schema-baseline fd7edac1716ac377a2896b8cba8353837efeb589
chore/tich-hop-nhanh-ton 88d9165676d53799d3d28277ef04343a6fd3db7a
chore/tm12-token c46d7894b45899ac1bab9346e170af6ab8db0afa
chore/v5-port-pr32 46a52e72ae822c31a6d1cc593b5be538fdd617c2
chore/v5-port-pr33 6540f35d20e4bf2a3415bdad249a01dc8c9decb1
chore/v5-port-pr34 5b06a6ddea6aa38b1d54d93c392b777ae7bf9abf
chore/v5-port-pr35 5dd9c78269036afa04783f2cf137db13d7ebb088
chore/v5-port-pr36 168a0d63534f16b2ca00b8b51c6ccde49bf5b13d
chore/v5-port-pr37 1cf772fb04f4c3448c6301fbcbe1f6868fe0540a
chore/v5-port-pr39 cee650a37f12c6c136bef095b9c4e371f212640f
chore/v5-port-pr41 5f40aff11cddcd0671e958c4b4eb8b7c1a4b11da
chore/v5-port-pr42 6167172689298cc74f684a60979f0c49ad43909c
ci/r8-portal-suite 81231b940cfcd9f076975993493013daf20b73df
codex/candidate-1-20261116 128b1af3a2fe2f1fe6a7bccea6f43a01d0e63481
codex/candidate-2-20261116 808683ed749575e24321f698fc9297a364da0db4
codex/candidate-3-20261116 b8ac78deb77d0a220822a31954f114bb03b20139
codex/candidate-4-20261117 2ef9f5b8439c8a7c19357b2edd517497d7fef613
codex/candidate-5-20261117 8975e0f5f4a3873f246d906c7e10d0b6644d3c6a
codex/map-import-20261115 09bd5f3b023a7806e62a65dda813e5e4358a4556
docs/deploy-20261122 36dd9fc9aa9f0cb1caba5ad98258afb3fc85a7be
docs/final-deploy-20261118 4d9d125d2edbadc7b57a3f2fef5f6bd0eb7f9bb5
docs/go-ket-qua-20261118 c659b437fc8f1accb008da54f6202cab884ba2bd
docs/handoff-sau-merge-20261118 c84a15d3b84990bee083aa0d4e966201724847b4
docs/postdeploy-20261118 bd600229838f7812b38d649a138cd85905241817
docs/qa-phase01 8c1114e07359de69102a84083e8bed8262a75522
docs/qa-phase3 c3bfb022441894d715a38136fe88cbda91ad8782
feat/prod-readiness-20261118 f0982fb4908ef9c6505f5faf4c6a269901f39208
feat/ui-v5-main d60195c16951e0728f24937944abcbc060869b5f
fix/b5-boss-tg-guard b1b90bed4f344df47adf6f3a1133867b93aa4307
fix/c1-tongkim-npc 1c4b93119623abedbce164c6eeb2910d7982c45c
fix/chat-zone 2a06d765e80550017ff0ba292cce234a1374f949
fix/client-session-cancel 86ede1825001339bf750b2350d063afd07405373
fix/client-throwheld 971f650ffe2e523b7d22a013dc544715f3ae127c
fix/fail-closed-switches 5647bfb5fecaf67fb7ca8656d07a78834f4c225d
fix/g1-asset-gate 1142b430eaeec24241c76e3cfe006547368c58f3
fix/g10-nearest-round cd0847a2b72c81a1fc8248b5c711816a27fc491b
fix/g11-clamp-name e98acf33e2d1e0aae5298e4c9ea569e32c1a1d0e
fix/g2-window-trans-fill 8d14110c1ab004fe07bd1eef93e92a926a96b4bb
fix/g4-readout-contrast 673cd8e688d544dc35de79d41551bc7519d62650
fix/k1-ktc-20261116 473cbe2115405ce2fc965129333d67a0982b9872
fix/k1-phan2-20261117 af2871d961f4249de2865e69569c83af10867144
fix/m4 943b960da59d665ca45221b3f44172bd58695aff
fix/media-path-404 b9ba28a678b23a486edbfa8214b1fadd293f07a4
fix/minhchu-atomic 37e5dd6e2523ed5b5b51ac6dd25932124e7355d9
fix/nho-20261116 7e628916d01cc5e6b469c9b944cdce0277459753
fix/p2 e5b846212d377ff84453895014ccc2e627a4f348
fix/pagehide-single-path 833a5a07eb16d9ef54018eb10aeae0d96ecc8e69
fix/pin-map-sau-63 f57127d842c1beb653cb9eb11b2fc0a21a4a3746
fix/portal-final-tests 9884c8cc6271016aa56476fee979fe25ff2fb5cf
fix/prod-live-parity-20261118 367e2a3167fbc52610609517d682946d2775cca3
fix/q 8886c4b5a334c613d1341f2bac1ebea6ec088ff1
fix/r1-tongkim-ket-tran 6e56cb28cbdb66ab1006a3dfa5905edf6cfbe50a
fix/r2-nhip-loai-quai c455f06788bd71d916c200b8bc154d720956b030
fix/r3-cho-mon-cam 5f8ca5b86152f3ed80bd029066b9941082143e7a
fix/r4-boss-thuong-uid d4a26fb2aa746ec38bd1ab5ff42edcb130edbddb
fix/r5-realm-hoi-sinh 6872c3dae35a1d660633c3783b74d7249fcde5b7
fix/r9-congtac-cas a1f0c0bd989a1a8b1675315a4bbfb689b23b3586
fix/release-gate-252 fb2bba3b7d94ead39f5b3f4784354cee04b43cbc
fix/staging-portal-vars 82e448cb7b3c906f879f91485a6f6b60470393a7
fix/staging-wiki-route 8f4ec32e7ca79beb1cdcfdb5f7237e6d9edcada2
fix/t022-ma-hoa f42e640f271e687801e87d21ffdc6e0fda8ba6af
fix/thoat-roi 44f168a85658d09e0ce555173304d246c2fc773d
fix/ui-v5-login-killswitch 3fdec3c571ee27c970366b517e0975680756cfd4
fix/ws-single-session 2be25e2cd41da4bf0ee0042d4b99325aa228dba5
integrate/portal-c5 37a767e49baf4a781461f43b01a7ba2bf11070b4
perf/tm14-lazy-assets cd98d78535e92b311b989fa499c536d3faf7a9d7
qa/staging-accounts df3ea6573773246f32b6bf2a3a39fd96ba9952e8
refactor/go-c-kiem-cas a663070dec63714c9888a8b7b4ecb44cafc9dbd3
test/asset-sw-visual b2dc639052fe7547d16a59e1bac184677163cdfe
test/backend-golden-trace 3125c97d19df0ece3c9981ff56035b30815af5cb
test/client-behavior-net-reconnect 99f26f94970a830360528ce6d0e8249c318e4a98
test/client-behavior-traces 9de098f9f0150d2c1070a81a2d4e31efa8ca5662
test/client-touch-minimap e4e14b7ac4b8842f4af4dcd8c5de1afcc4054d30
test/golden-trace-boss-claim 764e155b39050e23f9114c12e0d4d9ea7d07200c
test/q01-rollback-harness f1f292591cae57f24c0ceff2f33bd4781111751b
test/registry-workerd 7d56180e9fa21423d093fa7707116d0271e1e637
test/ui-tren-candidate-3-20261116 383af03106abd67da1d14af9a26a84a3b83c8348
ui/phong-handjet-20261116 e8e9e38beae4bb4ed1c96667a7fdb6830b424bd5
ui/sua-hud-20261116 9b42a7cb60471fb24f5eff03f5159f05cbd04b74
ui/ui-fixes-20261116 35353222c7baa86ef07a8065e42d1c538075e798
LIST
echo "xử lý: $ok, bỏ qua: $skip"
