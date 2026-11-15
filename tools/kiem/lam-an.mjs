// Kiểm map/NPC thật trong Chromium; không đăng nhập hoặc ghi tài khoản.
import assert from "node:assert/strict";
import { chromium } from "../../_round2_lab/node_modules/playwright/index.mjs";
import fs from "node:fs";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://localhost:${Number(process.argv[2] || 3010)}/`, { waitUntil: "load" });
  await page.waitForFunction(() => window.VL?.P?.maps?.maps?.c176, null, { timeout: 60000 });
  const result = await page.evaluate(async () => {
    const { GameMap } = await import("/src/game/map.js"), P = window.VL.P;
    const map = await GameMap.load(P.maps, "c176", "/assets/web/map/");
    const meta = P.maps.maps.c176, s = P.maps.scale;
    const npcs = P.npcThem.maps[176].map((n) => ({ ...n,
      px: (n.x - meta.client.region[0] * 512) * s, py: (n.y - meta.client.region[1] * 1024) / 2 * s }));
    const guide = npcs.find((n) => n.tpl === 661), bank = npcs.find((n) => n.tpl === 228);
    const path = map.path(guide.px, guide.py, bank.px, bank.py, 500000);
    const cam = { x: bank.px - 550, y: bank.py - 350 };
    await Promise.all(map.warm(cam, 1100, 700));
    const cv = document.createElement("canvas"); cv.width = 1100; cv.height = 700;
    document.body.replaceChildren(cv); document.body.style.margin = "0";
    const ctx = cv.getContext("2d"); map.drawBg(ctx, cam, 1100, 700);
    for (const o of map.objectsIn(cam, 1100, 700)) map.drawObj(ctx, o);
    for (const n of npcs) {
      const x = n.px - cam.x, y = n.py - cam.y;
      if (x < 0 || x > 1100 || y < 0 || y > 700) continue;
      ctx.fillStyle = "#ffdf78"; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = "16px sans-serif"; ctx.strokeStyle = "#111"; ctx.lineWidth = 4;
      ctx.strokeText(n.name, x + 10, y); ctx.fillText(n.name, x + 10, y);
    }
    let tilesOk = 0, tilesFailed = 0;
    for (const im of map.tiles.cache.values()) { if (im.complete && im.naturalWidth) tilesOk++; else if (im.complete) tilesFailed++; }
    const mini = new Image(); mini.src = "/assets/web/map/" + meta.mini.file; await mini.decode();
    return { zone: P.maps.zones.find((z) => z.id === 176), w: map.w, h: map.h, cells: map.cells.length,
      objects: map.oImgs.length, tilesOk, tilesFailed, mini: [mini.naturalWidth, mini.naturalHeight], path: path?.length || 0,
      npcs: npcs.map((n) => ({ tpl: n.tpl, name: n.name, free: !!map.grid[Math.floor(n.py / map.ch) * map.gw + Math.floor(n.px / map.cw)] })) };
  });
  assert.equal(result.zone.n, "Lâm An"); assert.equal(result.npcs.length, 10);
  assert.equal(result.npcs.filter((n) => n.name === "Thợ rèn").length, 3);
  assert.ok(result.npcs.every((n) => n.free), "mọi NPC nằm trong vùng client đi được");
  assert.ok(result.path > 0, "tìm đường từ Liễu Nam Vân tới tiền trang");
  assert.ok(result.tilesOk > 0); assert.equal(result.tilesFailed, 0); assert.deepEqual(result.mini, [2208, 1504]);
  assert.deepEqual(errors, []);
  fs.mkdirSync("docs/CHUAN-HOA", { recursive: true });
  await page.screenshot({ path: "docs/CHUAN-HOA/lam-an176.png" });
  console.log(JSON.stringify(result));
} finally { await browser.close(); }
