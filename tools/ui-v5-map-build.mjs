#!/usr/bin/env node
// Dựng gói bản đồ tạm (webp) cho các bãi QA từ Client_VLTK, vá full/index.json.
// Dùng: JX_CLIENT_DATA=.../Client_VLTK/data node tools/ui-v5-map-build.mjs [id...]
// Sau khi deploy staging, trả index: git checkout -- assets/web/map/full/index.json
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const root = process.cwd(), RA = "_giai-ma-map/ra", OUT = "assets/web/map/full";
const MAPS = {
  225: { p: "西北北区\\沙漠迷宫\\沙漠山洞1", n: "Sa Mạc 1", k: "225" },
  37: { p: "中原北区\\汴京\\汴京", n: "Biện Kinh", k: "c37" },
  53: { p: "两湖区\\巴陵县", n: "Ba Lăng huyện", k: "c53" },
  380: { p: "特殊用地\\冲锋战场", n: "Tống Kim", k: "c380" },
};
const META_ONLY = process.argv.includes("--meta-only");
const ids = process.argv.slice(2).map(Number).filter((n) => MAPS[n]);
try { execFileSync("python3", ["-c", "import PIL"]); } catch { console.error("Cần Pillow để chuyển webp"); process.exit(2); }
for (const id of ids) {
  if (META_ONLY) continue;
  const m = MAPS[id];
  console.log("build", id, m.n);
  if (!process.env.JX_CLIENT_DATA) { console.error("Thiếu JX_CLIENT_DATA (thư mục data của Client_VLTK)"); process.exit(2); }
  execFileSync("python3", ["tools/giai-ma-map/dung-ban-do-tam.py", String(id), m.p, m.n, RA], { stdio: "inherit", env: process.env });
}
const idxp = path.join(OUT, "index.json"), idx = JSON.parse(fs.readFileSync(idxp, "utf8"));
for (const id of ids) {
  const m = MAPS[id], src = path.join(RA, String(id)), dst = path.join(OUT, String(id));
  const meta = JSON.parse(fs.readFileSync(path.join(src, "index-entry.json"), "utf8"));
  if (!META_ONLY) { fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true }); }
  if (!META_ONLY) {
    const py = `import os,sys\nfrom PIL import Image\ns,d=sys.argv[1],sys.argv[2]\nfor f in os.listdir(s):\n p=os.path.join(s,f)\n if f.endswith('.jpg'):\n  Image.open(p).convert('RGB').save(os.path.join(d,f[:-4]+'.webp'),'WEBP',quality=80,method=4)\n elif f.endswith('.png') or f=='objects.json':\n  import shutil; shutil.copy2(p,os.path.join(d,f))\nif os.path.isdir(os.path.join(s,'o')):\n import shutil; shutil.copytree(os.path.join(s,'o'),os.path.join(d,'o'),dirs_exist_ok=True)\n`;
    execFileSync("python3", ["-c", py, src, dst], { stdio: "inherit" });
  }
  meta.tiles = { ...(meta.tiles || {}), ext: "webp" };
  if (meta.mini?.file?.endsWith(".jpg")) meta.mini.file = meta.mini.file.slice(0, -4) + ".webp";
  meta.tam = true; idx.maps[m.k] = meta;
  console.log("published", id, "→", m.k);
}
fs.writeFileSync(idxp, JSON.stringify(idx));
console.log("index cập nhật; deploy rồi git checkout -- assets/web/map/full/index.json");
