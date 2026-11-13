// Phát hành Đại Lý162 và NPC đã nối chức năng; giữ toàn bộ inventory nguồn ở staging.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Lua } from "../chuan-hoa/lua.mjs";
import { bangPc, docJson, docPc, pcPath, tcvn } from "../chuan-hoa/lib.mjs";
import { GameMap } from "../../src/game/map.js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const stage = path.join(root, "_giai-ma-map/ra/162"), target = path.join(root, "assets/web/map/full/162");
const read = name => JSON.parse(fs.readFileSync(path.join(stage, name), "utf8"));
const meta = read("index-entry.json"), grid = read("jmo.json"), objects = read("objects.json");
if (meta.client.id !== 162 || meta.name !== "Đại Lý" || grid.w !== meta.w || grid.h !== meta.h) throw new Error("Staging không đúng Đại Lý162");
const rows = bangPc("settings/npcs.txt").rows, types = docJson("assets/web/npc/npc.json").types;
const selected = read("npc-region.json").filter(n => /(?:职能_车夫|路人_武林盟传人)\.lua$/.test(n.script));
if (selected.length !== 4 || selected.filter(n => n.script.endsWith("职能_车夫.lua")).length !== 3) throw new Error("Cần3Xa phu/1Võ Lâm Truyền Nhân nguồn");
const mc = read("npc-lua.json").filter(n => n.map === 162 && n.tpl === 646);
if (mc.length !== 1) throw new Error("Thiếu/trùng Mạc Sầu nguồn Lua");
selected.push({ ...mc[0], x: mc[0].x * 32, y: mc[0].y * 32, script: "\\script\\西南南区\\大理府\\大理府\\npc\\路人_莫愁.lua" });
const map = new GameMap("c162", meta, grid, null, {}), [rx, ry] = meta.client.region;
const free = (x, y) => x >= 0 && y >= 0 && x < grid.gw && y < grid.gh && map.grid[y * grid.gw + x];
function position(n) {
  const x = Math.floor(n.x / 32) - rx * 16, y = Math.floor(n.y / 32) - ry * 32;
  if (free(x, y)) return [n.x, n.y];
  for (let r = 1; r <= 32; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
    if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(x + dx, y + dy)) return [(x + dx + rx * 16) * 32 + 16, (y + dy + ry * 32) * 32 + 16];
  throw new Error(`NPC không có ô đi được: ${n.tpl}`);
}
const npcs = selected.map(n => {
  const row = rows[n.tpl], res = row?.NpcResType;
  if (!types[res] || !pcPath(n.script)) throw new Error(`Thiếu nguồn/hình NPC ${n.tpl}`);
  const mochou = n.tpl === 646, rider = n.script.endsWith("职能_车夫.lua"), [x, y] = position(n);
  return { tpl: n.tpl, res, name: mochou ? tcvn(row.Name) : rider ? tcvn(row.Name) : "Võ Lâm Truyền Nhân", x, y,
    script: mochou ? "s1:mochou" : rider ? "s1:dai-ly-station" : n.script, scriptGoc: n.script, sourceXY: [n.x, n.y], kind: "talk", nguon: mochou ? "pc-lua" : "pc-region" };
});
function nativeText(script, bindName, entry, configure = () => {}) {
  const L = new Lua(); let text;
  L.G.set("Include", { js: () => {} }); L.G.set(bindName, { js: value => { text = tcvn(value); } });
  configure(L); L.run(docPc(script)); L.call(entry, []);
  if (!text) throw new Error(`Không lấy được hội thoại nguồn: ${script}`);
  return text;
}
const stationText = nativeText("script/西南南区/大理府/大理府/npc/职能_车夫.lua", "CityStationCommon", "main");
const idleText = nativeText("script/task/newtask/master/zhengpai/zhengpaitasknpc.lua", "Describe", "mochou", L => {
  L.G.set("nt_getTask", { js: () => 0 }); L.G.set("GetName", { js: () => "{name}" }); L.G.set("DescLink_MoChou", "Mạc Sầu");
});
const indexFile = path.join(root, "assets/web/map/full/index.json"), npcFile = path.join(root, "assets/data/npc-them.json");
const index = JSON.parse(fs.readFileSync(indexFile, "utf8")), extra = JSON.parse(fs.readFileSync(npcFile, "utf8"));
index.maps.c162 = meta; index.jmo.c162 = grid;
index.zones = index.zones.filter(z => z.id !== 162); index.zones.push({ id: 162, n: "Đại Lý", map: "c162", jmo: "c162", kind: "thành" });
extra.maps[162] = [...(extra.maps[162] || []).filter(n => !npcs.some(r => r.tpl === n.tpl && r.scriptGoc === n.scriptGoc)), ...npcs];
extra.scripts["s1:dai-ly-station"] = { entry: "main", nodes: { main: { t: "say", text: [stationText], opts: [["Những nơi đã đi qua", "WayPointFun"], ["Những thành thị đã đi qua", "StationFun"], ["Trở lại địa điểm cũ", "TownPortalFun"], ["Kết thúc", null]] } } };
extra.scripts["s1:mochou"] = { entry: "main", nodes: { main: { t: "say", text: [idleText], opts: [["Kết thúc", null]] } } };
const files = ["objects.json", "mini.webp", ...objects.imgs.map(([name]) => name)]; let tiles = 0;
for (let y = 0; y < meta.tiles.ny; y++) for (let x = 0; x < meta.tiles.nx; x++) {
  const name = `${x}_${y}.webp`; if (fs.existsSync(path.join(stage, name))) { files.push(name); tiles++; }
}
if (tiles !== meta.tiles.n) throw new Error("Số tile không khớp metadata");
for (const name of files) {
  const source = path.resolve(stage, name), out = path.resolve(target, name);
  if (!source.startsWith(stage + path.sep) || !out.startsWith(target + path.sep) || !fs.statSync(source).isFile()) throw new Error(`Tài sản ngoài staging/thiếu: ${name}`);
}
if (process.argv.includes("--kiem")) {
  if (fs.readFileSync(indexFile, "utf8") !== JSON.stringify(index) || fs.readFileSync(npcFile, "utf8") !== JSON.stringify(extra)) throw new Error("Dữ liệu Đại Lý phát hành đã lệch");
  for (const name of files) if (!fs.existsSync(path.join(target, name)) || !fs.readFileSync(path.join(target, name)).equals(fs.readFileSync(path.join(stage, name)))) throw new Error(`Tài sản phát hành lệch: ${name}`);
} else {
  for (const name of files) { const out = path.join(target, name); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(path.join(stage, name), out); }
  fs.writeFileSync(indexFile, JSON.stringify(index)); fs.writeFileSync(npcFile, JSON.stringify(extra));
}
console.log(`Đại Lý162: ${tiles}tile,${objects.objs.length}vật thể,${npcs.length}NPC; ${process.argv.includes("--kiem") ? "kiểm đạt" : "đã phát hành"}`);
