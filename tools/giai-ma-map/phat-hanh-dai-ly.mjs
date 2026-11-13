// Phát hành Đại Lý162; dữ liệu/chức năng lấy từ script và vị trí NPC nguồn.
import { publishCity, nativeText, menu } from "./thanh-publisher.mjs";
import { tcvn } from "../chuan-hoa/lib.mjs";
const stationText = nativeText("script/西南南区/大理府/大理府/npc/职能_车夫.lua", "CityStationCommon", "main");
const idleText = nativeText("script/task/newtask/master/zhengpai/zhengpaitasknpc.lua", "Describe", "mochou", L => {
  L.G.set("nt_getTask", { js: () => 0 }); L.G.set("GetName", { js: () => "{name}" }); L.G.set("DescLink_MoChou", "Mạc Sầu");
});
const pharmacyText = nativeText("script/西南南区/大理府/大理府/npc/职能_药店老板.lua", "Say", "main", L => { L.G.set("GetTask", { js: () => 0 }); L.G.set("HaveItem", { js: () => 0 }); });
const pharmacy = menu(pharmacyText, [["Giao dịch", "yes"]]); pharmacy.nodes.yes = { t: "act", acts: [["Sale", 99, 1]] };
const smithText = nativeText("script/西南南区/大理府/大理府/npc/职能_铁匠.lua", "tiejiang_city", "main", () => {}, (args,L) => L.G.get("TIEJIANG_DIALOG")).replace(/<dec>|<npc>/g, "");
const generalText = nativeText("script/西南南区/大理府/大理府/npc/职能_杂货店老板.lua", "Say", "main", L => L.run("function store_sel_extend() return {} end"));
const smith = menu(smithText, [["Giao dịch", "yes"], ["Ta đến nhận nhiệm vụ Sơ nhập", "soNhapCitySmith"], ["Sửa áo Sơ nhập", "soNhapCitySmith"]]); smith.nodes.yes = {t:"act",acts:[["Sale",16]]};
const general = menu(generalText, [["Giao dịch", "yes"]]); general.nodes.yes = {t:"act",acts:[["Sale",17]]};
publishCity({ id: 162, name: "Đại Lý", selectNpcs: ({ region, lua, rows }) => {
  const selected = region.filter(n => /(?:职能_车夫|职能_药店老板|职能_铁匠|职能_杂货店老板|路人_武林盟传人)\.lua$/.test(n.script));
  if (selected.length !== 7 || selected.filter(n => n.script.endsWith("职能_车夫.lua")).length !== 3) throw new Error("Cần3Xa phu/1Võ Lâm Truyền Nhân nguồn");
  const mc = lua.filter(n => n.map === 162 && n.tpl === 646); if (mc.length !== 1) throw new Error("Thiếu/trùng Mạc Sầu nguồn Lua");
  selected.push({ ...mc[0], x: mc[0].x * 32, y: mc[0].y * 32, script: "\\script\\西南南区\\大理府\\大理府\\npc\\路人_莫愁.lua" });
  return selected.map(n => {
    const mochou = n.tpl === 646, rider = n.script.endsWith("职能_车夫.lua");
    const drug = n.script.endsWith("职能_药店老板.lua"), smith = n.script.endsWith("职能_铁匠.lua"), general = n.script.endsWith("职能_杂货店老板.lua");
    return { ...n, name: smith ? "Thợ rèn" : general ? "Tạp hóa" : drug ? "Dược điếm" : mochou ? tcvn(rows[n.tpl].Name) : rider ? tcvn(rows[n.tpl].Name) : "Võ Lâm Truyền Nhân", scriptGoc: n.script,
      script: smith ? "s1:dai-ly-smith" : general ? "s1:dai-ly-general" : drug ? "s1:dai-ly-pharmacy" : mochou ? "s1:mochou" : rider ? "s1:dai-ly-station" : n.script, nguon: mochou ? "pc-lua" : "pc-region" };
  });
}, scripts: { "s1:dai-ly-smith": smith, "s1:dai-ly-general": general, "s1:dai-ly-pharmacy": pharmacy, "s1:dai-ly-station": menu(stationText, [["Những nơi đã đi qua", "WayPointFun"], ["Những thành thị đã đi qua", "StationFun"], ["Trở lại địa điểm cũ", "TownPortalFun"]]), "s1:mochou": menu(idleText) } });
