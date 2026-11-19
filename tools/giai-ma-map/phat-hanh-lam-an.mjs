// Phát hành staging đã giải mã; chỉ thêm map176 và các NPC đã nối chức năng.
import fs from "node:fs";
import {isDeepStrictEqual} from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bangPc, tcvn, docJson } from "../chuan-hoa/lib.mjs";
import { GameMap } from "../../src/game/map.js";
import {nativeText} from './thanh-publisher.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const stage = path.join(root, "_giai-ma-map/ra/176");
const target = path.join(root, "assets/web/map/full/176");
const read = (name) => JSON.parse(fs.readFileSync(path.join(stage, name), "utf8"));
const meta = read("index-entry.json"), grid = read("jmo.json"), objects = read("objects.json");
if (meta.client.id !== 176 || meta.name !== "Lâm An" || grid.w !== meta.w || grid.h !== meta.h)
  throw new Error("Staging không đúng Lâm An176");
const files = ["objects.json", meta.mini.file.split("/").at(-1)];
for (let y = 0; y < meta.tiles.ny; y++) for (let x = 0; x < meta.tiles.nx; x++) {
  const tile = `${x}_${y}.webp`;
  if (fs.existsSync(path.join(stage, tile))) files.push(tile);
}
if (files.length - 2 !== meta.tiles.n) throw new Error("Số tile không khớp metadata");
files.push(...objects.imgs.map(([name]) => name));
for (const name of files) {
  const resolved = path.resolve(stage, name);
  if (!resolved.startsWith(stage + path.sep) || !fs.statSync(resolved).isFile()) throw new Error(`Thiếu/sai tài sản: ${name}`);
}
const rows = bangPc("settings/npcs.txt").rows;
const sprites = docJson("assets/web/npc/npc.json").types;
const source = read("npc-region.json");
const selected = source.filter((r) => /(?:路人_武林盟传人|职能_钱庄老板|职能_车夫|职能_铁匠|职能_药店老板|职能_杂货店老板)\.lua$/.test(r.script));
if (selected.length !== 14) throw new Error(`Cần1truyền nhân/1tiền trang/4xa phu/3thợ rèn/4dược điếm/1tạp hóa, nhận ${selected.length}`);
const lua = docJson("_giai-ma-map/npc-lua.json").filter((r) => r.map === 176 && r.tpl === 661);
if (lua.length !== 1) throw new Error("Thiếu/trùng Liễu Nam Vân nguồn Lua");
selected.push({ ...lua[0], x: lua[0].x * 32, y: lua[0].y * 32, script: "\\script\\江南区\\临安\\临安\\npc\\passerby_liunanyun.lua" });
// Dùng chính vùng liên thông mà client giữ, tránh đặt NPC trên đảo ô trống.
const playable = new GameMap("c176", meta, grid, null, {}), [rx, ry] = meta.client.region;
const free = (x, y) => x >= 0 && y >= 0 && x < grid.gw && y < grid.gh && playable.grid[y * grid.gw + x];
function position(n) {
  const x = Math.floor(n.x / 32) - rx * 16, y = Math.floor(n.y / 32) - ry * 32;
  if (free(x, y)) return [n.x, n.y];
  for (let r = 1; r <= 32; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(x + dx, y + dy))
      return [(x + dx + rx * 16) * 32 + 16, (y + dy + ry * 32) * 32 + 16];
  }
  throw new Error(`NPC không có ô đi được: ${n.tpl}`);
}
const npcs = selected.map((n) => {
  const row = rows[n.tpl], res = row?.NpcResType;
  if (!sprites[res]) throw new Error(`Thiếu hình NPC ${n.tpl}: ${res}`);
  const guide = n.tpl === 661, bank = /钱庄老板/.test(n.script), rider = /车夫/.test(n.script), smith = /职能_铁匠/.test(n.script);
  const pharmacy=/职能_药店老板/.test(n.script),general=/职能_杂货店老板/.test(n.script);
  const [x, y] = position(n);
  return { tpl: n.tpl, res, name: pharmacy?'Dược điếm':general?'Tạp hóa':guide ? tcvn(row.Name) : bank ? "Chủ tiền trang" : smith ? "Thợ rèn" : rider ? tcvn(row.Name) : "Võ Lâm Truyền Nhân",
    x, y, script: pharmacy?'s1:lam-an-pharmacy':general?'s1:lam-an-general':guide ? "s1:passerby_liunanyun" : bank ? "s1:lam-an-bank" : smith ? "s1:lam-an-smith" : rider ? "s1:lam-an-station" : n.script,
    scriptGoc: n.script, sourceXY: [n.x, n.y], kind: "talk", nguon: guide ? "pc-lua" : "pc-region" };
});
const indexFile = path.join(root, "assets/web/map/full/index.json");
const npcFile = path.join(root, "assets/data/npc-them.json");
const index = JSON.parse(fs.readFileSync(indexFile, "utf8")), extra = JSON.parse(fs.readFileSync(npcFile, "utf8"));
index.maps.c176 = meta;
const jmoFile = path.join(root, "assets/web/map/full/jmo/c176.json");
index.jmoFiles = [...new Set([...(index.jmoFiles || []), "c176"])].sort();
if (index.jmo) delete index.jmo.c176;
index.zones = index.zones.filter((z) => z.id !== 176);
index.zones.push({ id: 176, n: "Lâm An", map: "c176", jmo: "c176", kind: "thành" });
// Giữ NPC do công cụ khác quản lý; thay đúng các bản ghi do công cụ này phát hành.
extra.maps[176] = [...(extra.maps[176] || []).filter((n) => !npcs.some((r) => r.tpl === n.tpl && r.scriptGoc === n.scriptGoc)), ...npcs];
const menu = (text, opts) => ({ entry: "main", nodes: { main: { t: "say", text: [text], opts: [...opts, ["Kết thúc", null]] } } });
extra.scripts["s1:passerby_liunanyun"] = menu("Long Ngũ có nhờ ta chỉ dẫn cho người mới bước vào giang hồ.", [["Nhiệm vụ Sơ nhập", "soNhapGuide:liunanyun"]]);
extra.scripts["s1:lam-an-bank"] = menu("Ta có thể chỉ dẫn những điều cần lưu ý khi hành tẩu giang hồ. Dịch vụ tiền trang thường đang được hoàn thiện.", [["Nhiệm vụ Sơ nhập", "soNhapBank"]]);
const stationKey = "s1:lam-an-station";
const previousStation = extra.scripts[stationKey];
const station = menu("Ngươi muốn đi đâu?", [["Đến thành thị", "StationFun"], ["Đến khu luyện công", "WayPointFun"]]);
// bo-sung-xa-phu.mjs owns the return option and its action.
const previousOptions = previousStation?.nodes?.main?.opts ?? [];
const returnIndex = previousOptions.findIndex((option) => option[1] === "TownPortalFun");
if (returnIndex >= 0) station.nodes.main.opts.splice(returnIndex, 0, previousOptions[returnIndex]);
if (previousStation?.nodes?.TownPortalFun) station.nodes.TownPortalFun = previousStation.nodes.TownPortalFun;
extra.scripts[stationKey] = station;
const base='script/江南区/临安/临安/npc/';
const smithText=nativeText(base+'职能_铁匠.lua','tiejiang_city','main',()=>{},(args,L)=>L.G.get('TIEJIANG_DIALOG')).replace(/<dec>|<npc>/g,'');
extra.scripts['s1:lam-an-smith']=menu(smithText,[['Giao dịch','yes'],['Nhiệm vụ Sơ nhập','soNhapCitySmith'],['Sửa áo Sơ nhập','soNhapCitySmith']]);
extra.scripts['s1:lam-an-smith'].nodes.yes={t:'act',acts:[['Sale',1]]};
const generalText=nativeText(base+'职能_杂货店老板.lua','Say','main',L=>{
  L.run('function store_sel_extend() return {} end');
  L.G.set('GetLocalDate',{js:()=>2099010100});
});
extra.scripts['s1:lam-an-general']=menu(generalText,[['Giao dịch','yes']]);
extra.scripts['s1:lam-an-general'].nodes.yes={t:'act',acts:[['Sale',2]]};
const drugId=Number(nativeText(base+'职能_药店老板.lua','Say','main'));
const drugRow=bangPc('settings/stringresource.txt').rows.find(r=>Number(r.ID)===drugId);
if(!drugRow?.STRING)throw Error('Thiếu lời thoại dược điếm '+drugId);
extra.scripts['s1:lam-an-pharmacy']=menu(tcvn(drugRow.STRING),[['Giao dịch','yes']]);
extra.scripts['s1:lam-an-pharmacy'].nodes.yes={t:'act',acts:[['Sale',99,1]]};
if (process.argv.includes("--kiem")) {
  if (!fs.existsSync(jmoFile) || fs.readFileSync(jmoFile, "utf8").trim() !== JSON.stringify(grid)) throw new Error("Lưới Lâm An phát hành lệch");
  if (!isDeepStrictEqual(JSON.parse(fs.readFileSync(indexFile, "utf8")), index) || !isDeepStrictEqual(JSON.parse(fs.readFileSync(npcFile, "utf8")), extra)) throw new Error("Dữ liệu phát hành đã lệch; chạy lại công cụ");
  for (const name of files) if (!fs.existsSync(path.join(target, name)) || !fs.readFileSync(path.join(target, name)).equals(fs.readFileSync(path.join(stage, name)))) throw new Error(`Tài sản phát hành lệch: ${name}`);
} else {
  for (const name of files) { fs.mkdirSync(path.dirname(path.join(target, name)), { recursive: true }); fs.copyFileSync(path.join(stage, name), path.join(target, name)); }
  fs.mkdirSync(path.dirname(jmoFile), { recursive: true }); fs.writeFileSync(jmoFile, JSON.stringify(grid));
  fs.writeFileSync(indexFile, JSON.stringify(index)); fs.writeFileSync(npcFile, JSON.stringify(extra));
}
console.log(`Lâm An176: ${meta.tiles.n}tile, ${objects.objs.length}vật thể, ${npcs.length}NPC; ${process.argv.includes("--kiem") ? "kiểm đạt" : "đã phát hành"}`);
