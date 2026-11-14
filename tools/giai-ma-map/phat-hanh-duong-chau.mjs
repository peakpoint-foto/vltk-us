import { publishCity, nativeText, menu } from "./thanh-publisher.mjs";
import { tcvn } from "../chuan-hoa/lib.mjs";
const base = "script/中原南区/扬州/npc/";
const stationText = nativeText(base + "扬州_驿站车夫对话.lua", "CityStationCommon", "main");
const smithText = nativeText(base + "扬州_铁匠对话.lua", "tiejiang_city", "main", () => {}, (args, L) => L.G.get("TIEJIANG_DIALOG")).replace(/<dec>|<npc>/g, "");
const pharmacyText = nativeText("script/中原南区/扬州/npc/扬州_药店老板对话.lua", "Say", "main", L => { L.G.set("GetTask", { js: () => 0 }); L.G.set("HaveItem", { js: () => 0 }); });
const pharmacy = menu(pharmacyText, [["Giao dịch", "yes"]]); pharmacy.nodes.yes = { t: "act", acts: [["Sale", 99, 1]] };
const generalText = nativeText(base + "扬州_杂货店老板对话.lua", "Say", "main", L => L.run("function store_sel_extend() return {} end"));
const general = menu(generalText, [["Giao dịch", "yes"]]); general.nodes.yes = {t:"act",acts:[["Sale",5]]};
const smith = menu(smithText, [["Giao dịch", "yes"], ["Ta đến nhận nhiệm vụ Sơ nhập", "soNhapCitySmith"], ["Sửa áo Sơ nhập", "soNhapCitySmith"]]); smith.nodes.yes = {t:"act",acts:[["Sale",4]]};
const bankTitle = nativeText(base + "扬州_钱庄老板对话.lua", "Talk", "main", () => {}, args => args[2]);
const bank = { entry: "main", nodes: { main: { t: "talk", text: [bankTitle], next: "main_proc" },
  main_proc: menu(nativeText("script/global/钱庄功能.lua", "Say", "main_proc", L => {
    for (const [key, fn] of Object.entries({ IncludeForRegionVer: () => {}, dofile: () => {}, GetSex: () => 0 })) L.G.set(key, { js: fn });
  })).nodes.main } };
publishCity({ id: 80, name: "Dương Châu", selectNpcs: ({ region, rows }) => {
  const selected = region.filter(n => /(?:扬州_驿站车夫对话|扬州_铁匠对话|扬州_药店老板对话|扬州_杂货店老板对话|扬州_钱庄老板对话|路人_武林盟传人)\.lua$/.test(n.script));
  if (selected.length !== 9 || selected.filter(n => n.script.endsWith("扬州_驿站车夫对话.lua")).length !== 4) throw new Error("Cần4XaPhu/1VLTN/1thợrèn nguồn");
  return selected.map(n => {
    const rider = n.script.endsWith("扬州_驿站车夫对话.lua"), smith = n.script.endsWith("扬州_铁匠对话.lua");
    const drug = n.script.endsWith("扬州_药店老板对话.lua"), general = n.script.endsWith("扬州_杂货店老板对话.lua");
    const bankNpc = n.tpl === 227 && n.script.endsWith("扬州_钱庄老板对话.lua");
    return { ...n, name: bankNpc ? "Ông chủ tiền trang" : general ? "Tạp hóa" : drug ? "Dược điếm" : rider ? tcvn(rows[n.tpl].Name) : smith ? "Thợ rèn" : "Võ Lâm Truyền Nhân", scriptGoc: n.script,
      script: bankNpc ? "s1:duong-chau-bank" : general ? "s1:duong-chau-general" : drug ? "s1:duong-chau-pharmacy" : rider ? "s1:duong-chau-station" : smith ? "s1:duong-chau-smith" : n.script, nguon: "pc-region" };
  });
}, scripts: { "s1:duong-chau-bank": bank, "s1:duong-chau-general": general, "s1:duong-chau-pharmacy": pharmacy,
  "s1:duong-chau-station": menu(stationText, [["Những nơi đã đi qua", "WayPointFun"], ["Những thành thị đã đi qua", "StationFun"], ["Trở lại địa điểm cũ", "TownPortalFun"]]),
  "s1:duong-chau-smith": smith,
} });
