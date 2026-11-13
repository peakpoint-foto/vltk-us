import { publishCity, nativeText, menu } from "./thanh-publisher.mjs";
import { tcvn } from "../chuan-hoa/lib.mjs";
const base = "script/中原南区/扬州/npc/";
const stationText = nativeText(base + "扬州_驿站车夫对话.lua", "CityStationCommon", "main");
const smithText = nativeText(base + "扬州_铁匠对话.lua", "tiejiang_city", "main", () => {}, (args, L) => L.G.get("TIEJIANG_DIALOG")).replace(/<dec>|<npc>/g, "");
publishCity({ id: 80, name: "Dương Châu", selectNpcs: ({ region, rows }) => {
  const selected = region.filter(n => /(?:扬州_驿站车夫对话|扬州_铁匠对话|路人_武林盟传人)\.lua$/.test(n.script));
  if (selected.length !== 6 || selected.filter(n => n.script.endsWith("扬州_驿站车夫对话.lua")).length !== 4) throw new Error("Cần4XaPhu/1VLTN/1thợrèn nguồn");
  return selected.map(n => {
    const rider = n.script.endsWith("扬州_驿站车夫对话.lua"), smith = n.script.endsWith("扬州_铁匠对话.lua");
    return { ...n, name: rider ? tcvn(rows[n.tpl].Name) : smith ? "Thợ rèn" : "Võ Lâm Truyền Nhân", scriptGoc: n.script,
      script: rider ? "s1:duong-chau-station" : smith ? "s1:duong-chau-smith" : n.script, nguon: "pc-region" };
  });
}, scripts: {
  "s1:duong-chau-station": menu(stationText, [["Những nơi đã đi qua", "WayPointFun"], ["Những thành thị đã đi qua", "StationFun"], ["Trở lại địa điểm cũ", "TownPortalFun"]]),
  "s1:duong-chau-smith": menu(smithText, [["Ta đến nhận nhiệm vụ Sơ nhập", "soNhapCitySmith"], ["Sửa áo Sơ nhập", "soNhapCitySmith"]]),
} });
