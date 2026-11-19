import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = path.join(root, "tools/kiem/kiem-asset-404.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "asset-gate-"));
const allow = path.join(tmp, "allow.txt");
const css = path.join(tmp, "src/game/x.css");
const run = (extra = []) => spawnSync(process.execPath, [script, "--dir", tmp, "--allow", allow, ...extra], { encoding: "utf8" });
const write = (p, s) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, s);
};

try {
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");
  write(path.join(tmp, "assets/ui/a.png"), "AAA");
  write(path.join(tmp, "assets/ui/b.webp"), "BBB");

  let r = run();
  assert.equal(r.status, 0, "đủ asset phải xanh: " + r.stdout + r.stderr);

  fs.rmSync(path.join(tmp, "assets/ui/b.webp"));
  r = run();
  assert.equal(r.status, 1, "thiếu 1 asset phải đỏ");
  assert.match(r.stdout, /MISSING assets\/ui\/b\.webp/);

  write(allow, "missing assets/ui/b.webp\n");
  assert.equal(run().status, 0, "allowlist 'missing' phải miễn trừ đúng loại");
  write(allow, "conflict assets/ui/b.webp\n");
  assert.equal(run().status, 1, "allowlist 'conflict' không được miễn file thiếu");

  fs.rmSync(allow);
  write(path.join(tmp, "assets/ui/b.webp"), "");
  r = run();
  assert.equal(r.status, 1, "file 0 byte phải bị coi là thiếu");
  assert.match(r.stdout, /BROKEN assets\/ui\/b\.webp/);
  write(path.join(tmp, "assets/ui/b.webp"), "BBB");

  write(css, "#a{background:url(../../assets/ui/a.png.bak)} #b{background:url(../../assets/ui/b.webp)}");
  assert.equal(run().status, 0, "a.png.bak không được khớp thành a.png");
  write(css, "#a{background:url(../../myassets/ui/khong-co.png)} #b{background:url(../../assets/ui/b.webp)}");
  assert.equal(run().status, 0, "myassets/... không phải assets/...");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/../secret.png)}");
  r = run();
  assert.equal(r.status, 1, "đường dẫn thoát root phải đỏ");
  assert.match(r.stdout, /INVALID assets\/\.\.\/secret\.png/);
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(css, "#a{background:url(https://cdn.example.com/assets/ui/z.png)} #b{background:url(/assets/ui/a.png)} #c{background:url(../../assets/ui/b.webp)}");
  r = run();
  assert.equal(r.status, 0, "URL ngoài miền phải bỏ qua, path tuyệt đối phải kiểm: " + r.stdout);
  assert.match(r.stdout, /external 1/, "phải đếm 1 tham chiếu ngoài miền");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/ui/${ten}.png)}");
  r = run();
  assert.equal(r.status, 0, "URL động không được tạo missing giả: " + r.stdout);
  assert.doesNotMatch(r.stdout, /MISSING/, "URL động không được sinh MISSING");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(allow, "missing assets/ui/*.webp\n");
  r = run();
  assert.equal(r.status, 2, "allowlist wildcard phải dừng");
  assert.match(r.stdout, /STOP: allowlist không hợp lệ/);
  fs.rmSync(allow);

  const payload = path.join(tmp, "payload");
  write(path.join(payload, "assets/ui/a.png"), "AAA");
  write(path.join(payload, "assets/ui/b.webp"), "BBB");
  assert.equal(run(["--payload", payload]).status, 0, "sha trùng thì xanh");

  const payloadAssets = path.join(tmp, "payload-assets", "assets");
  write(path.join(payloadAssets, "ui/a.png"), "AAA");
  write(path.join(payloadAssets, "ui/b.webp"), "BBB");
  assert.equal(run(["--payload", payloadAssets]).status, 0, "--payload nhận cả thư mục assets");

  write(path.join(payload, "assets/ui/a.png"), "ZZZ");
  r = run(["--payload", payload]);
  assert.equal(r.status, 1, "media lệch sha phải đỏ kể cả không --strict");
  assert.match(r.stdout, /CONFLICT assets\/ui\/a\.png/);

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/data/x.json)}");
  write(path.join(tmp, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
  write(path.join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
  write(path.join(payload, "assets/ui/a.png"), "AAA");
  assert.equal(run(["--payload", payload]).status, 0, "JSON lệch chỉ đỏ khi --strict");
  write(path.join(payload, "assets/data/x.json"), '{"a":"assets/ui/b.webp"}');
  const strict = run(["--payload", payload, "--strict"]);
  assert.equal(strict.status, 1, "--strict phải đỏ khi JSON lệch");
  assert.match(strict.stdout, /JSON-DIFF assets\/data\/x\.json/);

  write(path.join(payload, "assets/ui/a.png"), "AAA");
  write(path.join(tmp, "assets/ui/a.png"), "");
  r = run(["--payload", payload]);
  assert.equal(r.status, 1, "file rỗng trong repo không được payload che");
  assert.match(r.stdout, /BROKEN assets\/ui\/a\.png/);
  write(path.join(tmp, "assets/ui/a.png"), "AAA");

  const overlay = path.join(tmp, "overlay");
  write(path.join(overlay, "assets/ui/b.webp"), "OVR");
  fs.rmSync(path.join(tmp, "assets/ui/b.webp"));
  assert.equal(run(["--overlay", overlay]).status, 0, "overlay phải cứu file thiếu trong git");
  write(path.join(payload, "assets/ui/b.webp"), "PAY");
  r = run(["--overlay", overlay, "--payload", payload]);
  assert.equal(r.status, 1, "overlay lệch payload phải đỏ");
  assert.match(r.stdout, /CONFLICT assets\/ui\/b\.webp/);
  fs.rmSync(path.join(payload, "assets/ui/b.webp"));
  write(path.join(tmp, "assets/ui/b.webp"), "BBB");

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/ui/only-payload.png)}");
  write(path.join(payload, "assets/ui/only-payload.png"), "ONLY");
  assert.equal(run(["--payload", payload]).status, 0, "file chỉ có trong payload phải xanh");
  fs.rmSync(path.join(payload, "assets/ui/only-payload.png"));
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(path.join(tmp, "assets/web/map/full/index.json"), '{"files":["assets/web/map/full/jmo/a.jmo"]}');
  write(path.join(tmp, "assets/web/map/full/jmo/a.jmo"), "JMO");
  assert.equal(run().status, 0, "index khai jmo có tệp phải xanh");
  fs.rmSync(path.join(tmp, "assets/web/map/full/jmo/a.jmo"));
  r = run();
  assert.equal(r.status, 1, "index khai jmo thiếu tệp phải đỏ");
  assert.match(r.stdout, /MISSING assets\/web\/map\/full\/jmo\/a\.jmo/);

  write(path.join(tmp, "assets/data/bad.json"), "{");
  r = run();
  assert.equal(r.status, 1, "JSON hỏng phải đỏ");
  assert.match(r.stdout, /BAD-JSON assets\/data\/bad\.json/);
  fs.rmSync(path.join(tmp, "assets/data/bad.json"));

  const empty = path.join(tmp, "empty-bundle");
  write(path.join(empty, "index.html"), "<html></html>");
  const rEmpty = spawnSync(process.execPath, [script, "--dir", empty], { encoding: "utf8" });
  assert.equal(rEmpty.status, 2, "bundle không có refs phải dừng, không được xanh rỗng");
  assert.match(rEmpty.stdout, /STOP: không tìm thấy tham chiếu assets\//);

  const bad = spawnSync(process.execPath, [script, "--dir", path.join(tmp, "khong-co")], { encoding: "utf8" });
  assert.equal(bad.status, 2, "root không tồn tại phải dừng, không được xanh rỗng");
  assert.match(bad.stdout, /STOP/);

  console.log("asset-gate: ok");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
