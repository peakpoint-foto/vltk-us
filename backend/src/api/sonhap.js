// server1: dragonfive.lua Uworld1000_find/high3; jiaoyutasknpc.lua
// education_wushi/Uworld1000_end1/Uworld1000_wuxing. Task1000/1065 do server giữ.
import { json, loi } from "../util.js";
import {realmExpAward} from '../reward-policy.js';
import EXP from "../exp-table.json";
import { nhanMon } from "../tui.js";
import { taoThuongSoNhap } from "../so-nhap-trang-bi.js";
import { diemKyNang } from "../luyen.js";
import { doiOQuyenPhap } from "../so-nhap-quyen.js";
import { thongTinSuaAo } from "../so-nhap-sua-ao.js";
import { grantNpcLuck, npcStateView } from "../npc-luck.js";
import { LETTER_BRANCHES } from "../so-nhap-thu.js";

export async function soNhap({ request, env, nd }) {
  const body = await request.json().catch(() => ({}));
  const slot = Number(body.o ?? 0);
  if (!Number.isInteger(slot) || slot < 0 || slot > 2) return loi(400, "Ô nhân vật không hợp lệ");
  const maps = { longngu: [53], vosu: [53], duocsi: [53], theren: [53], taphoa: [53], thittuoi: [53],
    liunanyun: [176], aoyunzong: [1], tuoba: [37], truyennhan: [37, 176, 162, 80], tientrang: [176], thoren: [176, 80, 162] };
  if (!Object.hasOwn(maps, body.npc)) return loi(400, "NPC không hợp lệ");
  const row = await env.DB.prepare("SELECT data FROM characters WHERE user_id = ? AND slot = ?").bind(nd.id, slot).first();
  if (!row) return loi(409, "Chưa có nhân vật");
  const h = JSON.parse(row.data);
  const zone = Number(h.srv?.vt?.z ?? h.viTri?.z);
  if (!maps[body.npc].includes(zone)) return loi(409, "Hãy tới đúng bản đồ để gặp NPC", "sai-ban-do");
  const tasks = h.taskPc || (h.taskPc = {});
  let stage = Number(tasks[1000]) || 0;
  const meat = Number(tasks[1065]) || 0;
  const action = body.viec || "ds";
  const repairId = typeof action === "string" && /^sua:[1-9]\d*$/.test(action) ? Number(action.slice(4)) : null;
  const owned = [...(h.bag || []), ...Object.values(h.equip || {})].filter(Boolean);
  let repairCost = null;
  const lastFaction = Number(h.lastFaction ?? h.fac ?? -1);
  // nt_getCamp() dựa LastFactionNumber, không phải trạng thái PK/curCamp.
  const guide = [0, 4, 6, 8].includes(lastFaction) ? "aoyunzong" :
    [1, 2, 5, 9].includes(lastFaction) ? "liunanyun" : [3, 7].includes(lastFaction) ? "tuoba" : null;
  const isGuide = ["liunanyun", "aoyunzong", "tuoba"].includes(body.npc);
  const letterBranch = LETTER_BRANCHES.find((b) => b.npc === body.npc);
  if (isGuide && guide !== body.npc) return loi(409, "Hãy gặp người được Long Ngũ giới thiệu cho môn phái của ngươi", "sai-phe");
  const nextGuide = [0, 4, 6, 8].includes(lastFaction) ? "Ngạo Vân Tông ở Phụng Tượng" :
    [1, 2, 5, 9].includes(lastFaction) ? "Liễu Nam Vân ở Lâm An" :
      [3, 7].includes(lastFaction) ? "Thác Bạt Hoài Xuyên ở Biện Kinh" : null;
  if (action !== "ds" && body.buoc !== stage) return loi(409, "Bước nhiệm vụ đã thay đổi, hãy đối thoại lại", "sai-buoc");
  let reward = 0;
  let converted = false;
  const previousRepute = Number(h.repute) || 0;
  if (body.npc === "thittuoi" && action !== "ds" && body.lan !== (Number(tasks.meatSeq) || 0)) return loi(409, "Nhiệm vụ thịt tươi đã thay đổi", "sai-luot");
  const grant = (items) => items.every((item) => nhanMon(h, item));
  if (repairId != null && Number.isSafeInteger(repairId) && body.npc === "thoren") {
    const item = owned.find((it) => it.u === repairId), info = thongTinSuaAo(item);
    if (!info) return loi(409, "Không tìm thấy áo Sơ nhập cần sửa trong túi hoặc trên người");
    if ((Number(h.gold) || 0) < info.price) return loi(409, `Không đủ ngân lượng, cần ${info.price} lượng`);
    h.gold = (Number(h.gold) || 0) - info.price;
    item.ben = info.max; repairCost = info.price;
  } else if (body.npc === "thittuoi" && action === "nhan") {
    if (Number(tasks[1066]) > 0) return loi(409, "Ngươi đã nhận nhiệm vụ thịt tươi rồi", "da-nhan");
    tasks[1066] = 5 + Math.floor(Math.random() * 16);
    tasks.meatSeq = (Number(tasks.meatSeq) || 0) + 1;
  } else if (body.npc === "thittuoi" && action === "tra") {
    const need = Number(tasks[1066]) || 0;
    if (need < 5 || need > 20 || meat < need) return loi(409, "Chưa có nhiệm vụ hoặc chưa đủ thịt tươi", "thieu-thit");
    const time = Math.floor((Number(h.srv?.totalOnlineSeconds) || 0) * 20);
    const times = Number(tasks[1069]) || 0;
    if (time >= (Number(tasks[1068]) || 0) && times >= 0 && times < 3) {
      h.repute = (Number(h.repute) || 0) + 1;
      tasks[1069] = times + 1 === 3 ? 0 : times + 1;
      tasks[1068] = times + 1 === 3 ? time + 43200 : time;
    }
    reward = need * 10; h.gold = (Number(h.gold) || 0) + need * 20;
    tasks[1065] = meat - need; tasks[1066] = 0;
  } else if (action === "nhan" && body.npc === "longngu" && stage === 0) tasks[1000] = stage = 10;
  else if (action === "tra" && body.npc === "vosu" && [10, 20, 30].includes(stage)) {
    if (stage === 10 && meat < 3) return loi(409, "Hãy nhặt đủ 3 miếng thịt tươi", "thieu-thit");
    if (stage === 10) tasks[1065] = meat - 3;
    const skill = 445 + Number(h.series);
    if (!Number.isInteger(skill) || skill < 445 || skill > 449) return loi(409, "Ngũ hành nhân vật không hợp lệ");
    h.skills = h.skills || {}; h.skMin = h.skMin || {};
    h.skills[skill] = Math.max(1, Number(h.skills[skill]) || 0);
    h.skMin[skill] = Math.max(1, Number(h.skMin[skill]) || 0);
    tasks[1000] = stage = 40; reward = 350;
  } else if (action === "tra" && body.npc === "longngu" && [40, 50].includes(stage)) {
    tasks[1000] = stage = 60; reward = 350;
  } else if (action === "tra" && body.npc === "longngu" && [60, 70].includes(stage)) {
    if (Number(h.lvl) < 3) return loi(409, "Hãy luyện tới cấp 3", "thieu-cap");
    tasks[1000] = stage = 80; reward = 350;
  } else if (action === "tra" && body.npc === "duocsi" && [80, 90].includes(stage)) {
    if (!grant([{ k: "potion:2", n: 3 }])) return loi(409, "Hành trang không đủ chỗ trống", "het-o");
    tasks[1000] = stage = 100; reward = 200;
  } else if (action === "tra" && body.npc === "theren" && [100, 110].includes(stage)) {
    tasks[1000] = stage = 120; reward = 200;
  } else if (action === "tra" && body.npc === "taphoa" && [120, 130].includes(stage)) {
    // AddItem(0,5,1|3,1,1,20): bảng boot.txt dòng11/31,
    // đúng loại giày/cấp/hệ; bộ sinh thuộc tính ngẫu nhiên engine chưa ánh xạ.
    const boot = h.sex === "f" ? "boot:31" : "boot:11";
    if (!grant([{ k: boot, n: 1, s: 1, m: 1 }, { k: "townportal:1", n: 2 }])) return loi(409, "Hành trang không đủ chỗ trống", "het-o");
    tasks[1000] = stage = 140; reward = 200;
  } else if (action === "tra" && body.npc === "longngu" && [140, 150].includes(stage)) {
    tasks[1000] = stage = 160;
  } else if (action === "tra" && body.npc === "longngu" && [160, 170].includes(stage)) {
    // dragonfive.lua iwantdotask -> Uworld1000_good3/high9.
    if (Number(h.lvl) < 5) return loi(409, "Hãy luyện tới cấp 5", "thieu-cap");
    tasks[1000] = stage = 180; reward = 800;
  } else if (action === "tra" && body.npc === "vosu" && [180, 190].includes(stage)) {
    if (stage === 180 && meat < 5) return loi(409, "Hãy nhặt đủ 5 miếng thịt tươi", "thieu-thit");
    const series = Number(h.series);
    if (!Number.isInteger(series) || series < 0 || series > 4) return loi(409, "Ngũ hành nhân vật không hợp lệ");
    const weaponSeries = [3, 2, 4, 1, 1][series], necklaceSeries = [1, 0, 3, 2, 2][series];
    // AddVerItem(4,3,...): version4, seed3; AddItem dùng version4 hiện tại.
    const weapon = taoThuongSoNhap("meleeweapon:1", weaponSeries, 50, [1, 2], 3);
    const necklace = taoThuongSoNhap(h.sex === "f" ? "amulet:1" : "amulet:11", necklaceSeries, 60, [2, 2], Math.floor(Math.random() * 0x100000000));
    if (!grant([weapon, necklace])) return loi(409, "Hành trang không đủ chỗ trống", "het-o");
    if (stage === 180) tasks[1065] = meat - 5;
    if ((Number(tasks[1067]) || 0) < 10) {
      const old = [445, 446, 447, 448, 449].find((id) => Number(h.skills?.[id]) > 0);
      if (old) {
        const level = Number(h.skills[old]);
        h.skMin = h.skMin || {};
        // Xóa chiêu tự trả phần điểm đã dùng; AddMagicPoint(native) trả cả
        // cấp được cho miễn phí nên bổ sung đúng phần đó vào tổng điểm.
        h.mt = (Number(h.mt) || 0) + Math.min(level, Math.max(0, Number(h.skMin[old]) || 0));
        delete h.skills[old]; delete h.skMin[old];
        h.skills[old + 89] = 1; h.skMin[old + 89] = 1;
        doiOQuyenPhap(h, old, old + 89);
        converted = true;
        tasks[1067] = 10;
      }
    }
    tasks[1000] = stage = 200; reward = 800;
  } else if (action === "tra" && body.npc === "longngu" && [200, 210].includes(stage)) {
    tasks[1000] = stage = 220; reward = 400;
  } else if (action === "tra" && body.npc === "longngu" && [220, 230].includes(stage)) {
    if (Number(h.lvl) < 10) return loi(409, "Hãy luyện tới cấp 10", "thieu-cap");
    tasks[1000] = stage = 240; reward = 3000;
  } else if (action === "tra" && body.npc === "longngu" && [260, 270].includes(stage)) {
    tasks[1000] = stage = 280; reward = 3000;
  } else if (action === "tra" && body.npc === "longngu" && [280, 290].includes(stage)) {
    if (Number(h.lvl) < 20) return loi(409, "Hãy luyện tới cấp 20", "thieu-cap");
    if (!nextGuide) return loi(409, "Chưa xác định được môn phái của ngươi", "chua-nhap-phai");
    tasks[1000] = stage = 300; reward = 5000;
  } else if (action === "tra" && isGuide && [300, 310].includes(stage)) {
    tasks[1000] = stage = 320; reward = 1000;
  } else if (action === "tra" && isGuide && [320, 330].includes(stage)) {
    tasks[1000] = stage = 340; reward = 1000;
  } else if (action === "tra" && isGuide && [420, 430].includes(stage) && (Number(tasks[letterBranch.main]) || 0) < 10) {
    if (!grant([{ k: "ms:131", n: 1 }])) return loi(409, "Hành trang không đủ chỗ nhận túi thư", "het-o");
    tasks[letterBranch.progress] = 10; tasks[1000] = stage = 440; reward = 20000;
  } else if (action === "laylai" && isGuide && stage === 440 && (Number(tasks[letterBranch.main]) || 0) < 10 && !h.bag?.some((b) => b.k === "ms:131" && b.n > 0)) {
    if (!grant([{ k: "ms:131", n: 1 }])) return loi(409, "Hành trang không đủ chỗ nhận túi thư", "het-o");
    tasks[letterBranch.progress] = 10;
  } else if (action === "tra" && body.npc === "truyennhan" && [340, 350].includes(stage)) {
    tasks[1000] = stage = 360; reward = 5000;
  } else if (action === "tra" && body.npc === "tientrang" && [360, 370].includes(stage)) {
    tasks[1000] = stage = 380; reward = 5000;
  } else if (action === "tra" && body.npc === "thoren" && [380, 390].includes(stage)) {
    const series = Number(h.series);
    if (!Number.isInteger(series) || series < 0 || series > 4) return loi(409, "Ngũ hành nhân vật không hợp lệ");
    const armor = taoThuongSoNhap(h.sex === "f" ? "armor:91" : "armor:1", [2, 3, 1, 4, 0][series], 255, [7], Math.floor(Math.random() * 0x100000000));
    armor.ben = 14; // Uworld1000_repair: SetCurDurability(nItemIdx,14).
    if (!grant([armor])) return loi(409, "Hành trang không đủ chỗ trống", "het-o");
    tasks[1000] = stage = 400;
  } else if (action === "tra" && body.npc === "thoren" && [400, 410].includes(stage)) {
    grantNpcLuck(h); reward = 2000; tasks[1000] = stage = 420;
  } else if (action !== "ds") return loi(409, "Bước nhiệm vụ đã thay đổi, hãy đối thoại lại", "sai-buoc");
  const baseReward = reward;
  if (action !== "ds") {
    // Realm policy scales quest EXP only; gold and item rewards stay native.
    if (env?.REALM_ID) reward = realmExpAward(env, baseReward, 'intro-quest');
    h.exp = (Number(h.exp) || 0) + reward;
    while (h.lvl < EXP.length && h.exp >= EXP[h.lvl - 1]) { h.exp -= EXP[h.lvl - 1]; h.lvl++; }
    h.skPts = diemKyNang(h).con;
    await env.DB.prepare("UPDATE characters SET data = ?, sua_luc = datetime('now') WHERE user_id = ? AND slot = ?")
      .bind(JSON.stringify(h), nd.id, slot).run();
  }
  const options = [];
  let text = "Phiêu bạt giang hồ rất cực khổ, ngươi nên tự luyện tập thêm.";
  if (body.npc === "longngu") {
    if (stage === 0) { text = "Ngươi có muốn tìm hiểu kiến thức sơ lược để tồn tại trong giang hồ không?"; options.push(["Nhận nhiệm vụ Sơ nhập", "nhan"]); }
    else if ([40, 50].includes(stage)) { text = "Ngươi đã tìm Võ sư học võ xong, ta sẽ chỉ dẫn cách rèn luyện tiếp."; options.push(["Tiếp tục nghe chỉ dẫn", "tra"]); }
    else if (stage === 10) text = "Hãy ra ngoài đánh thú lấy 3 miếng thịt tươi, rồi gặp Võ sư.";
    else if ([60, 70].includes(stage)) {
      text = "Hãy luyện tới cấp 3 rồi quay lại gặp Long Ngũ.";
      if (Number(h.lvl) >= 3) options.push(["Xin chỉ dẫn tiếp", "tra"]);
    } else if ([140, 150].includes(stage)) { text = "Ngươi đã học được không ít từ các thương nhân. Hãy nghỉ ngơi rồi rèn luyện tiếp."; options.push(["Tiếp tục nghe chỉ dẫn", "tra"]); }
    else if ([160, 170].includes(stage)) {
      text = "Hãy luyện tới cấp 5 rồi quay lại gặp Long Ngũ. Có thể tìm Võ sư học khinh công.";
      if (Number(h.lvl) >= 5) options.push(["Xin chỉ dẫn tiếp", "tra"]);
    } else if ([180, 190].includes(stage)) text = "Hãy mang 5 miếng thịt tươi tới Võ sư để được chỉ dẫn thêm.";
    else if ([200, 210].includes(stage)) { text = "Ngươi đã được Võ sư chỉ dẫn. Hãy tiếp tục rèn luyện, đến cấp 10 ta sẽ nói thêm về các môn phái."; options.push(["Tiếp tục nghe chỉ dẫn", "tra"]); }
    else if ([220, 230].includes(stage)) {
      text = "Hãy luyện tới cấp 10 rồi trở lại gặp Long Ngũ.";
      if (Number(h.lvl) >= 10) options.push(["Tìm hiểu Thập đại môn phái", "tra"]);
    } else if (stage === 240) text = "Hãy tìm Đệ tử tiếp dẫn để gia nhập một môn phái phù hợp với ngũ hành của ngươi.";
    else if ([260, 270].includes(stage)) { text = "Ngươi đã nhập môn. Ta sẽ chỉ dẫn thêm về nội công, ngoại công và thuộc tính trang bị."; options.push(["Nghe chỉ dẫn sau khi nhập môn", "tra"]); }
    else if ([280, 290].includes(stage)) {
      text = "Hãy luyện tới cấp 20 rồi quay lại gặp Long Ngũ.";
      if (Number(h.lvl) >= 20) options.push(["Xin chỉ dẫn bước tiếp theo", "tra"]);
    } else if (stage === 300 && nextGuide) text = `Hãy đến tìm ${nextGuide}, người đó sẽ tiếp tục giúp đỡ ngươi.`;
  } else if (body.npc === "vosu" && [10, 20, 30].includes(stage)) {
    text = `Ngươi đã thu thập ${Number(tasks[1065]) || 0} miếng thịt tươi. Ta cần 3 miếng để bắt đầu dạy Ngũ Hành quyền pháp.`;
    options.push(["Giao thịt và học võ", "tra"]);
  } else if (body.npc === "vosu" && stage === 40) text = "Ngươi đã học Ngũ Hành quyền pháp. Hãy quay về gặp Long Ngũ.";
  else if (body.npc === "vosu" && [180, 190].includes(stage)) {
    text = `Ngươi hiện có ${Number(tasks[1065]) || 0} miếng thịt tươi. Ta sẽ chỉ dẫn về ngũ hành trang bị và dạy quyền pháp chính tông.`;
    options.push([stage === 180 ? "Giao 5 thịt và nhận chỉ dẫn" : "Tiếp tục nhận chỉ dẫn", "tra"]);
  } else if (body.npc === "vosu" && stage === 200) text = "Ngươi đã nhận trang bị và được chỉ dẫn về Ngũ Hành quyền pháp. Hãy quay về gặp Long Ngũ.";
  const shops = { duocsi: [80, 90], theren: [100, 110], taphoa: [120, 130] };
  if (shops[body.npc]?.includes(stage)) { text = "Long Ngũ bảo ngươi tới học hỏi cách hành tẩu giang hồ. Ta sẽ chỉ dẫn và giúp ngươi."; options.push(["Nghe chỉ dẫn và nhận trợ giúp", "tra"]); }
  const hint = { 80: "Hãy đến gặp Chủ dược điếm.", 100: "Hãy đến gặp Thợ rèn.", 120: "Hãy đến gặp Chủ tiệm tạp hóa.", 140: "Hãy trở về gặp Long Ngũ." };
  if (!options.length && hint[stage]) text = hint[stage];
  const names = { longngu: "Long Ngũ", vosu: "Võ sư", duocsi: "Chủ dược điếm", theren: "Thợ rèn", taphoa: "Chủ tiệm tạp hóa",
    liunanyun: "Liễu Nam Vân", aoyunzong: "Ngạo Vân Tông", tuoba: "Thác Bạt Hoài Xuyên", truyennhan: "Võ Lâm Truyền Nhân", tientrang: "Chủ tiền trang", thoren: "Thợ rèn" };
  if (isGuide) {
    if ([300, 310].includes(stage)) { text = "Ngươi là người Long Ngũ giới thiệu? Hãy tìm hiểu bố cục thành thị rồi trở lại gặp ta."; options.push(["Nghe chỉ dẫn vào thành", "tra"]); }
    else if ([320, 330].includes(stage)) { text = "Ngươi đã xem qua thành thị, bây giờ ta sẽ giới thiệu người giúp ngươi tìm hiểu Phúc Duyên."; options.push(["Xin chỉ dẫn tiếp", "tra"]); }
    else if ([340, 350].includes(stage)) text = "Hãy tìm Võ Lâm Truyền Nhân ở Lâm An hoặc Biện Kinh để nghe chỉ dẫn về Phúc Duyên.";
    else if ([420, 430].includes(stage) && (Number(tasks[letterBranch.main]) || 0) < 10) {
      text = "Long Ngũ gửi cho ngươi một túi thư. Hãy mở túi và đọc thư, rồi tìm người được giới thiệu để tiếp tục hành tẩu giang hồ.";
      options.push(["Nhận túi thư của Long Ngũ", "tra"]);
    } else if (stage === 440 && (Number(tasks[letterBranch.main]) || 0) < 10) {
      text = "Hãy nhấn chuột phải mở túi thư của Long Ngũ, rồi đọc bức thư bên trong.";
      if (!h.bag?.some((b) => b.k === "ms:131" && b.n > 0)) options.push(["Xin nhận lại túi thư đã mất", "laylai"]);
    }
  } else if (body.npc === "truyennhan" && [340, 350].includes(stage)) {
    text = "Phúc Duyên được tích lũy trong quá trình hành tẩu giang hồ. Sau khi nghe chỉ dẫn, hãy tìm Chủ tiền trang Lâm An.";
    options.push(["Nghe chỉ dẫn về Phúc Duyên", "tra"]);
  } else if (body.npc === "tientrang") {
    if ([360, 370].includes(stage)) { text = "Ngươi là người của Ngũ Ca? Ta sẽ chỉ dẫn cách giữ ngân lượng và những điều cần lưu ý khi hành tẩu giang hồ."; options.push(["Nghe chỉ dẫn của Chủ tiền trang", "tra"]); }
    else if (stage === 380) text = "Hãy tìm Thợ rèn trong thành để nhận áo giáp Long Ngũ gửi.";
  } else if (body.npc === "thoren") {
    text = "Ta nhận sửa áo Sơ nhập do Long Ngũ gửi, đang trong túi hoặc trên người. Các loại trang bị khác đang được hoàn thiện.";
    if ([380, 390].includes(stage)) {
      text = "Ngũ Ca có gửi cho ngươi một bộ áo giáp. Áo để lâu đã rỉ sét, còn độ bền 14. Sau khi nhận, nói chuyện lại để xem phí sửa áo.";
      options.push(["Nhận áo giáp của Long Ngũ", "tra"]);
    } else if ([400, 410].includes(stage)) {
      text = "Ngũ Hành tương sinh có thể kích hoạt thuộc tính ẩn trên trang bị. Ta sẽ tặng ngươi +10 may mắn trong một giờ chơi để tìm trang bị tốt hơn.";
      options.push(["Nghe chỉ dẫn và nhận một giờ may mắn", "tra"]);
    } else if (stage === 420) text = `Ngươi đã được chỉ dẫn và nhận trạng thái may mắn. Hãy trở lại tìm ${nextGuide || "người Long Ngũ giới thiệu"} để nhận túi thư của Long Ngũ.`;
    for (const it of owned) {
      const info = thongTinSuaAo(it);
      if (info && Number.isSafeInteger(it.u) && it.u > 0) options.push([`Sửa áo ${it.k === "armor:91" ? "Thục Cẩm y" : "Sa Di phục"} (${info.current}/${info.max}) — ${info.price} lượng`, `sua:${it.u}`]);
    }
  }
  if (body.npc === "thittuoi") {
    names.thittuoi = "Võ sư";
    const need = Number(tasks[1066]) || 0;
    text = `Ngươi hiện có ${Number(tasks[1065]) || 0} miếng thịt tươi. ${need ? `Ta cần ${need} miếng; phần thưởng ${need * 10} EXP và ${need * 20} lượng.` : "Hãy giúp ta tìm thêm thịt tươi."} Danh vọng: ${Number(h.repute) || 0}.`;
    options.length = 0;
    options.push(need ? ["Giao thịt tươi", "tra"] : ["Nhận nhiệm vụ tìm thịt", "nhan"]);
  }
  return json({ ten: names[body.npc], text, options,
    ...(action !== "ds" ? { msg: repairCost != null ? `Đã sửa áo Sơ nhập, phí ${repairCost} lượng` : body.npc === "thittuoi" ? reward ? `Nhận ${reward} EXP và ${baseReward * 2} lượng${h.repute > previousRepute ? ", thêm 1 điểm danh vọng" : ""}` : "Đã nhận nhiệm vụ tìm thịt tươi" : reward ? `Nhận ${reward} EXP` : "Đã cập nhật nhiệm vụ Sơ nhập" } : {}),
    nv: { taskPc: tasks, skills: h.skills, skMin: h.skMin, mt: h.mt, skPts: h.skPts,
      ...npcStateView(h),
      ...(converted ? { oChieu: h.oChieu, nhanh: h.nhanh, auto: h.auto } : {}),
      ...(repairCost != null ? { equip: h.equip } : {}),
      lvl: h.lvl, exp: h.exp, bag: h.bag, gold: h.gold, repute: Number(h.repute) || 0 } });
}
