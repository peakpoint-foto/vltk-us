import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Lua } from "../chuan-hoa/lua.mjs";
import { bangPc, docJson, docPc, pcPath, tcvn } from "../chuan-hoa/lib.mjs";
import { GameMap } from "../../src/game/map.js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const menu = (text, opts = []) => ({ entry: "main", nodes: { main: { t: "say", text: [text], opts: [...opts, ["Kết thúc", null]] } } });
export function nativeText(script, binding, entry, configure = () => {}, select = args => args[0]) {
  const L = new Lua(); let text;
  L.G.set("Include", { js: () => {} }); L.G.set(binding, { js: (...args) => { text = tcvn(select(args, L)); } });
  configure(L); L.run(docPc(script)); L.call(entry, []);
  if (!text) throw new Error(`Không lấy được hội thoại nguồn: ${script}`);
  return text;
}
export function publishCity({ id, name, selectNpcs, scripts, walkAnchors }, check = process.argv.includes("--kiem")) {
  if (!Number.isInteger(id) || id <= 0) throw new Error("Mã thành không hợp lệ");
  const stage = path.join(root, "_giai-ma-map/ra", String(id)), target = path.join(root, "assets/web/map/full", String(id));
  const read = file => JSON.parse(fs.readFileSync(path.join(stage, file), "utf8"));
  const meta = read("index-entry.json"), grid = read("jmo.json"), objects = read("objects.json");
  if (meta.client.id !== id || meta.name !== name || grid.w !== meta.w || grid.h !== meta.h) throw new Error(`Staging không đúng ${name}${id}`);
  if(walkAnchors!==undefined){
    if(!Array.isArray(walkAnchors)||!walkAnchors.length||walkAnchors.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw Error('Điểm giữ vùng đi được không hợp lệ');
    meta.giu=walkAnchors;
  }
  const rows = bangPc("settings/npcs.txt").rows, types = docJson("assets/web/npc/npc.json").types;
  const selected = selectNpcs({ region: read("npc-region.json"), lua: read("npc-lua.json"), rows });
  if (!Array.isArray(selected) || !selected.length) throw new Error("Thiếu NPC đã nối chức năng");
  const map = new GameMap(`c${id}`, meta, grid, null, {}), [rx, ry] = meta.client.region;
  const free = (x, y) => x >= 0 && y >= 0 && x < grid.gw && y < grid.gh && map.grid[y * grid.gw + x];
  function position(n) {
    const x = Math.floor(n.x / 32) - rx * 16, y = Math.floor(n.y / 32) - ry * 32;
    if (free(x, y)) return [n.x, n.y];
    for (let r = 1; r <= 32; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && free(x + dx, y + dy)) return [(x + dx + rx * 16) * 32 + 16, (y + dy + ry * 32) * 32 + 16];
    throw new Error(`NPC không có ô đi được: ${n.tpl}`);
  }
  const npcs = selected.map(n => {
    const res = rows[n.tpl]?.NpcResType;
    if (!types[res] || !pcPath(n.scriptGoc) || !Number.isFinite(n.x) || !Number.isFinite(n.y)) throw new Error(`Thiếu nguồn/hình/toạ độ NPC ${n.tpl}`);
    const [x, y] = position(n);
    return { tpl: n.tpl, res, name: n.name, x, y, script: n.script, scriptGoc: n.scriptGoc, sourceXY: [n.x, n.y], kind: "talk", nguon: n.nguon };
  });
  const indexFile = path.join(root, "assets/web/map/full/index.json"), npcFile = path.join(root, "assets/data/npc-them.json");
  const index = JSON.parse(fs.readFileSync(indexFile, "utf8")), extra = JSON.parse(fs.readFileSync(npcFile, "utf8"));
  index.maps[`c${id}`] = meta;
  const jmoName = `c${id}`, jmoFile = path.join(root, "assets/web/map/full/jmo", jmoName + ".json");
  index.jmoFiles = [...new Set([...(index.jmoFiles || []), jmoName])].sort();
  if (index.jmo) delete index.jmo[jmoName];
  const zone = { id, n: name, map: `c${id}`, jmo: `c${id}`, kind: "thành" }, at = index.zones.findIndex(z => z.id === id);
  if (at < 0) index.zones.push(zone); else index.zones[at] = zone;
  extra.maps[id] = [...(extra.maps[id] || []).filter(n => !npcs.some(r => r.tpl === n.tpl && r.scriptGoc === n.scriptGoc)), ...npcs];
  Object.assign(extra.scripts, scripts);
  const files = ["objects.json", "mini.webp", ...objects.imgs.map(([file]) => file)]; let tiles = 0;
  for (let y = 0; y < meta.tiles.ny; y++) for (let x = 0; x < meta.tiles.nx; x++) {
    const file = `${x}_${y}.webp`; if (fs.existsSync(path.join(stage, file))) { files.push(file); tiles++; }
  }
  if (tiles !== meta.tiles.n) throw new Error("Số tile không khớp metadata");
  for (const file of files) {
    const source = path.resolve(stage, file), out = path.resolve(target, file);
    if (!source.startsWith(stage + path.sep) || !out.startsWith(target + path.sep) || !fs.statSync(source).isFile()) throw new Error(`Tài sản ngoài staging/thiếu: ${file}`);
  }
  if (check) {
    if (!fs.existsSync(jmoFile) || fs.readFileSync(jmoFile, "utf8").trim() !== JSON.stringify(grid)) throw new Error(`Lưới ${name} phát hành lệch`);
    if (fs.readFileSync(indexFile, "utf8") !== JSON.stringify(index) || fs.readFileSync(npcFile, "utf8") !== JSON.stringify(extra)) throw new Error(`Dữ liệu ${name} phát hành đã lệch`);
    for (const file of files) if (!fs.existsSync(path.join(target, file)) || !fs.readFileSync(path.join(target, file)).equals(fs.readFileSync(path.join(stage, file)))) throw new Error(`Tài sản phát hành lệch: ${file}`);
  } else {
    for (const file of files) { const out = path.join(target, file); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(path.join(stage, file), out); }
    fs.mkdirSync(path.dirname(jmoFile), { recursive: true }); fs.writeFileSync(jmoFile, JSON.stringify(grid));
    fs.writeFileSync(indexFile, JSON.stringify(index)); fs.writeFileSync(npcFile, JSON.stringify(extra));
  }
  console.log(`${name}${id}: ${tiles}tile,${objects.objs.length}vật thể,${npcs.length}NPC; ${check ? "kiểm đạt" : "đã phát hành"}`);
}
