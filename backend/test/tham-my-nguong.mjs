import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = path.join(root, "tools/kiem/tham-my-nguong.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nguong-"));
const file = path.join(tmp, "metrics.json");
const allow = path.join(tmp, "allow.json");
const run = (extra = []) => spawnSync(process.execPath, [script, "--file", file, ...extra], { encoding: "utf8" });

const ok = {
  results: [{
    id: "pc", viewport: "1366x768", dpr: 1, minFont: 12, clip: [], overlap: [],
    asset404Count: 0, badImgs: 0, overflow: [],
    chatLast: { ok: true, lastBottom: 600, listBottom: 601, tabTop: 605 },
    contrastPanel: [{ sel: "#jxhud .jx-lv", ratio: 4.78 }, { sel: "#jxhud .jx-chatbox .jx-tab", ratio: 6.6 }],
    goldFull: { goldPct: 8.2 },
    goldTop: { goldPct: 8.2 },
    canvas: [{ id: "cv", w: 1366, h: 768, cssw: 1366, cssh: 768 }],
  }],
};
try {
  fs.writeFileSync(file, JSON.stringify(ok));
  assert.equal(run().status, 0, "cấu hình sạch phải xanh: " + run().stdout);

  const overlap = structuredClone(ok);
  overlap.results[0].overlap = [{ a: "#jxhud>div.jx-bot", b: "#jxhud>div.jx-chatbox", area: 24552 }];
  fs.writeFileSync(file, JSON.stringify(overlap));
  assert.equal(run().status, 1, "chồng lấn phải đỏ");
  assert.match(run().stdout, /chồng lấn/);

  fs.writeFileSync(allow, JSON.stringify({ overlap: ["#jxhud>div.jx-bot | #jxhud>div.jx-chatbox"] }));
  assert.equal(run(["--allow", allow]).status, 0, "allowlist theo cặp phải miễn trừ đúng cặp");

  const clip = structuredClone(ok);
  clip.results[0].clip = [{ n: ".jw-i", t: "Tiềm năng", sh: 16, ch: 14 }];
  fs.writeFileSync(file, JSON.stringify(clip));
  assert.equal(run().status, 1, "cắt chữ phải đỏ");

  const font = structuredClone(ok);
  font.results[0].minFont = 11;
  fs.writeFileSync(file, JSON.stringify(font));
  assert.equal(run().status, 1, "chữ 11px phải đỏ");

  const asset = structuredClone(ok);
  asset.results[0].asset404Count = 3;
  fs.writeFileSync(file, JSON.stringify(asset));
  assert.equal(run().status, 1, "404 phải đỏ");

  const canvas = structuredClone(ok);
  canvas.results[0].dpr = 3;
  canvas.results[0].canvas = [{ id: "cv", w: 2732, cssw: 1366 }];
  fs.writeFileSync(file, JSON.stringify(canvas));
  assert.equal(run().status, 0, "DPR3 kẹp 2 là đúng chuẩn, không được đỏ");

  const mobile = structuredClone(ok);
  mobile.results[0].mobile = true;
  mobile.results[0].overlap = [];
  mobile.results[0].canvas = [{ id: "mm", w: 128, cssw: 63 }];
  fs.writeFileSync(file, JSON.stringify(mobile));
  assert.equal(run().status, 0, "mobile không chồng lấn: xanh; canvas minimap cố định không bị kiểm");

  const mobileOv = structuredClone(mobile);
  mobileOv.results[0].overlap = [{ a: "#dt>div.a", b: "#dt>div.b", area: 500 }];
  fs.writeFileSync(file, JSON.stringify(mobileOv));
  assert.equal(run().status, 1, "mobile chồng lấn widget vẽ phải đỏ");

  const oneSel = structuredClone(ok);
  oneSel.results[0].contrastPanel = [{ sel: "#jxhud .jx-lv", ratio: 9 }];
  fs.writeFileSync(file, JSON.stringify(oneSel));
  assert.equal(run().status, 1, "desktop chỉ 1 selector tương phản phải đỏ");

  const lowContrast = structuredClone(ok);
  lowContrast.results[0].contrastPanel = [{ sel: "#jxhud .jx-lv", ratio: 2.1 }];
  fs.writeFileSync(file, JSON.stringify(lowContrast));
  assert.equal(run().status, 1, "tương phản dưới 4.5 phải đỏ");
  assert.match(run().stdout, /tương phản/);

  const gold = structuredClone(ok);
  gold.results[0].goldFull = { goldPct: 25 };
  fs.writeFileSync(file, JSON.stringify(gold));
  assert.equal(run().status, 1, "vàng vượt trần phải đỏ");

  const noTop = structuredClone(ok);
  delete noTop.results[0].goldTop;
  fs.writeFileSync(file, JSON.stringify(noTop));
  assert.equal(run().status, 1, "thiếu goldTop phải đỏ");
  assert.match(run().stdout, /thiếu goldTop/);

  const highTop = structuredClone(ok);
  highTop.results[0].goldTop = { goldPct: 30 };
  fs.writeFileSync(file, JSON.stringify(highTop));
  assert.equal(run().status, 1, "vàng dải trên vượt trần phải đỏ");

  const noViewport = structuredClone(ok);
  delete noViewport.results[0].viewport;
  fs.writeFileSync(file, JSON.stringify(noViewport));
  assert.equal(run().status, 1, "thiếu viewport phải đỏ");

  const nan = structuredClone(ok);
  nan.results[0].minFont = NaN;
  fs.writeFileSync(file, JSON.stringify(nan));
  assert.equal(run().status, 1, "NaN phải đỏ");

  const backing = structuredClone(ok);
  backing.results[0].canvas = [{ id: "cv", w: 3000, cssw: 1366 }];
  backing.results[0].dpr = 1;
  fs.writeFileSync(file, JSON.stringify(backing));
  assert.equal(run().status, 1, "backing width sai phải đỏ");

  fs.writeFileSync(file, JSON.stringify({ results: [] }));
  assert.equal(run().status, 2, "file rỗng phải dừng, không xanh rỗng");
  console.log("tham-my-nguong: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
