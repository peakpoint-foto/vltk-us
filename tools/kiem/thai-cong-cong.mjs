// Đọc chính worktree qua Chromium, không đăng nhập hoặc ghi dữ liệu tài khoản.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "../../_round2_lab/node_modules/playwright/index.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("http://thai-cong-cong.test/**", async route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/__verify.html") return route.fulfill({ body: "<!doctype html><html><body style='margin:0;background:#18181c'></body></html>", contentType: "text/html" });
    const file = path.resolve(root, "." + decodeURIComponent(pathname));
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { await route.fulfill({ body: await fs.readFile(file), contentType: file.endsWith(".js") ? "text/javascript" : file.endsWith(".json") ? "application/json" : file.endsWith(".webp") ? "image/webp" : "application/octet-stream" }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.goto("http://thai-cong-cong.test/__verify.html");
  const result = await page.evaluate(async () => {
    const [{ GameMap }, { NpcPack }, full, extra] = await Promise.all([import("/src/game/map.js"), import("/src/npc/npc-pack.js"), fetch("/assets/web/map/full/index.json").then(r => r.json()), fetch("/assets/data/npc-them.json").then(r => r.json())]);
    const map = await GameMap.load(full, "c176", "/assets/web/map/"), meta = full.maps.c176;
    const npcs = extra.maps[176].map(n => ({ ...n, x: (n.x - meta.client.region[0] * 512) * 0.75, y: (n.y - meta.client.region[1] * 1024) / 2 * 0.75 }));
    const mc = npcs.find(n => n.tpl === 714), riders = npcs.filter(n => n.script === "s1:lam-an-station");
    const paths = npcs.filter(n=>n!==mc).map(n => map.path(mc.x, mc.y, n.x, n.y, 500000).length);
    const cam = { x: mc.x - 550, y: mc.y - 350 }, pack = await NpcPack.load("/assets/web/npc/");
    const sprites = await Promise.all(npcs.map(n => pack.ensure(n.res, "stand1")));
    await Promise.all(map.warm(cam, 1100, 700));
    const canvas = document.createElement("canvas"); canvas.width = 1100; canvas.height = 700; document.body.replaceChildren(canvas);
    const ctx = canvas.getContext("2d"); map.drawBg(ctx, cam, 1100, 700);
    ctx.save(); ctx.translate(-cam.x, -cam.y);
    let drawn = false, sprite = null;
    const drawMc = () => { sprite = pack.draw(ctx, mc.res, { act: "stand1", dir: 3, t: 0, x: mc.x, y: mc.y, scale: 0.75 }); };
    for (const o of map.objectsIn(cam, 1100, 700)) { if (!drawn && map.behind(mc, o)) { drawMc(); drawn = true; } map.drawObj(ctx, o); }
    if (!drawn) drawMc();
    ctx.font = "16px sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.strokeStyle = "#15120f"; ctx.fillStyle = "#fff2bd";
    ctx.strokeText(mc.name, mc.x, mc.y - 65); ctx.fillText(mc.name, mc.x, mc.y - 65); ctx.restore();
    return { paths, sprites, sprite: !!sprite, tiles: [...map.tiles.cache.values()].filter(i => i.complete && i.naturalWidth).length, objects: map.objs.length, npcs: npcs.length };
  });
  assert.ok(result.paths.every(n => n > 0)); assert.ok(result.sprites.every(Boolean)); assert.ok(result.sprite); assert.ok(result.tiles > 0); assert.ok(result.objects > 0); assert.equal(result.npcs,18); assert.deepEqual(errors, []);
  await page.screenshot({ path: path.join(root, "docs/CHUAN-HOA/thai-cong-cong-browser.png") });
  console.log("Chromium Thái Công Công tại Lâm An:", JSON.stringify(result));
} finally { await browser.close(); }
