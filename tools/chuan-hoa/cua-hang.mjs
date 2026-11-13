// Bảng cửa hàng NPC: lấy NPC bán hàng từ mapnpcs, quy toạ độ engine -> toạ độ web
// (cùng công thức san-nhim.json: (x - region[0]*512)*scale , ((y - region[1]*1024)/2)*scale)
//   node tools/chuan-hoa/cua-hang.mjs --sinh  -> backend/src/cua-hang.json
import fs from "node:fs";
import path from "node:path";
import { docJson, CO, WEB, NGAY } from "./lib.mjs";

const MP = docJson("assets/data/mapnpcs.json").maps || {};
const MAP = docJson("assets/web/map/map.json");
// main.js mergeFullMaps nạp kho full sau kho gốc; dùng cùng thứ tự để
// kiểm khoảng cách mua bán trên đúng hệ tọa độ NPC đang được hiển thị.
const FULL = docJson("assets/web/map/full/index.json");
const scale = Number(MAP.scale) || 1;
const byClient = new Map();
for (const m of Object.values({ ...MAP.maps, ...FULL.maps })) if (m.client && m.client.id != null) byClient.set(Number(m.client.id), m);

// Quân Nhu quan (*_shop.lua) dùng cửa hàng Tống Kim riêng, không cấp
// quyền mua bán hàng thường qua /api/do chỉ vì tên script có "shop".
const RE = /买卖|杂货|药店|药铺|兵甲/i;
const shops = [];
for (const [id, m] of Object.entries(MP)) {
  const cid = Number(id), cl = byClient.get(cid);
  if (!cl || !cl.client || !cl.client.region) continue;
  for (const t of (m.talk || [])) {
    const s = String(t.script || "") + " " + String(t.zh || "") + " " + String(t.name || "");
    if (!RE.test(s)) continue;
    const x = (Number(t.x) - cl.client.region[0] * 512) * scale;
    const y = ((Number(t.y) - cl.client.region[1] * 1024) / 2) * scale;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    shops.push({ bai: cid, ten: String(t.name || "").trim(), x: Math.round(x), y: Math.round(y) });
  }
}
console.log(`[cua-hang] ${shops.length} NPC bán hàng ở ${new Set(shops.map((s) => s.bai)).size} bãi`);
for (const s of shops) console.log(`  bãi ${s.bai}: ${s.ten} @ (${s.x}, ${s.y})`);

if (CO.sinh) {
  const f = path.join(WEB, "backend/src/cua-hang.json");
  fs.writeFileSync(f, JSON.stringify({ _nguon: "assets/data/mapnpcs.json + assets/web/map/map.json + assets/web/map/full/index.json (tools/chuan-hoa/cua-hang.mjs --sinh)", _ngay: NGAY, banKinh: 400, shops }));
  console.log(`[cua-hang] --sinh: ghi backend/src/cua-hang.json (${shops.length} NPC)`);
}
