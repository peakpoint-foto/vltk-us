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
  mobile.results[0].overlap = [{ a: "#jxhud>div.jx-bot", b: "#dt>div.dt-tren", area: 33116 }];
  mobile.results[0].canvas = [{ id: "mm", w: 128, cssw: 63 }];
  fs.writeFileSync(file, JSON.stringify(mobile));
  assert.equal(run().status, 0, "mobile bỏ qua overlap và canvas minimap cố định");

  const chat = structuredClone(ok);
  chat.results[0].chatLast = { ok: false, lastBottom: 606, listBottom: 601, tabTop: 605 };
  fs.writeFileSync(file, JSON.stringify(chat));
  assert.equal(run().status, 1, "tin cuối chạm tab phải đỏ");
  assert.match(run().stdout, /tin cuối/);

  const missing = structuredClone(ok);
  delete missing.results[0].minFont;
  fs.writeFileSync(file, JSON.stringify(missing));
  assert.equal(run().status, 1, "thiếu trường phải fail-closed");
  assert.match(run().stdout, /fail-closed/);

  const badCanvas = structuredClone(ok);
  badCanvas.results[0].canvas = [{ id: "cv", w: 1366, cssw: 1366 }];
  badCanvas.results[0].dpr = 2;
  fs.writeFileSync(file, JSON.stringify(badCanvas));
  assert.equal(run().status, 1, "canvas backing sai phải đỏ");

  const noise = structuredClone(ok);
  noise.results[0].badImgs = 1;
  noise.results[0].overflow = [{ n: "#x" }];
  fs.writeFileSync(file, JSON.stringify(noise));
  assert.equal(run().status, 1, "ảnh hỏng / tràn màn phải đỏ");

  fs.writeFileSync(file, JSON.stringify({ results: [] }));
  assert.equal(run().status, 2, "file rỗng phải dừng, không xanh rỗng");
  console.log("tham-my-nguong: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
