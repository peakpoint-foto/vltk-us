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
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const WEBP = Buffer.from("RIFF\0\0\0\0WEBP\0\0\0\0");
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const run = (extra = []) => spawnSync(process.execPath, [script, "--dir", tmp, "--allow", allow, ...extra], { encoding: "utf8" });
const write = (p, s) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, s);
};
const mapIndex = () => {
  const obs = Buffer.alloc(13).toString("base64");
  return {
    format: "vl-full-maps",
    version: 1,
    scale: 0.75,
    maps: {
      c1: {
        name: "test",
        w: 100,
        h: 100,
        tiles: { dir: "full/1/", size: 10, nx: 1, ny: 1, n: 1 },
        objects: "full/1/objects.json",
        jmo: "c1",
        mini: { file: "full/1/mini.jpg" },
      },
    },
    jmo: { c1: { w: 100, h: 100, gw: 10, gh: 10, cw: 10, ch: 10, regions: 1, blocked: 0, obs, an: obs } },
    jmoFiles: ["c1"],
  };
};

try {
  write(path.join(tmp, "index.html"), "<html></html>");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");
  write(path.join(tmp, "assets/ui/a.png"), PNG);
  write(path.join(tmp, "assets/ui/b.webp"), WEBP);

  let r = run();
  assert.equal(r.status, 0, "đủ asset phải xanh: " + r.stdout + r.stderr);
  assert.equal(run(["--packaged"]).status, 0, "bundle đủ phải xanh ở packaged mode");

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
  write(path.join(tmp, "assets/ui/b.webp"), WEBP);

  write(css, "#a{background:url(../../assets/ui/a.png.bak)} #b{background:url(../../assets/ui/b.webp)}");
  assert.equal(run().status, 0, "a.png.bak không được khớp thành a.png");
  write(css, "#a{background:url(../../myassets/ui/khong-co.png)} #b{background:url(../../assets/ui/b.webp)}");
  assert.equal(run().status, 0, "myassets/... không phải assets/...");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/../secret.png)}");
  r = run();
  assert.equal(r.status, 1, "đường dẫn thoát root phải đỏ");
  assert.match(r.stdout, /INVALID .*secret\.png/);
  write(css, "#a{background:url(../../assets/%2e%2e/secret.png)} #b{background:url(../../assets/ui/b.webp)}");
  r = run();
  assert.equal(r.status, 1, "đường dẫn mã hoá %2e%2e phải đỏ");
  assert.match(r.stdout, /INVALID .*secret\.png/);
  write(css, "#a{background:url(../../assets\\/ui\\/khong-co.png)} #b{background:url(../../assets/ui/b.webp)}");
  r = run();
  assert.equal(r.status, 1, "JSON/CSS escape \\/ phải được kiểm");
  assert.match(r.stdout, /MISSING assets\/ui\/khong-co\.png/);
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  const outside = path.join(tmp, "outside/ui");
  write(path.join(outside, "a.png"), PNG);
  const linkBundle = path.join(tmp, "link-bundle");
  write(path.join(linkBundle, "index.html"), "<html></html>");
  write(path.join(linkBundle, "src/game/x.css"), "#a{background:url(../../assets/ui/a.png)}");
  fs.mkdirSync(path.join(linkBundle, "assets"), { recursive: true });
  let linkTao = true;
  const linkDich = path.join(linkBundle, "assets/ui");
  try {
    fs.symlinkSync(outside, linkDich, "dir");
  } catch (e) {
    if (process.platform !== "win32" || e.code !== "EPERM") throw e;
    try {
      fs.symlinkSync(path.resolve(outside), linkDich, "junction");
    } catch (e2) {
      linkTao = false;
      console.log(`BO QUA symlink: ${e.code}/${e2.code} (Windows không tạo được symlink lẫn junction)`);
    }
  }
  if (linkTao) {
    const rLink = spawnSync(process.execPath, [script, "--dir", linkBundle], { encoding: "utf8" });
    assert.equal(rLink.status, 1, "symlink thư mục ra ngoài root phải đỏ");
    assert.match(rLink.stdout, /BROKEN assets\/ui\/a\.png/);
  }
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(css, "#a{background:url(https://cdn.example.com/assets/ui/z.png)} #b{background:url(/assets/ui/a.png)} #c{background:url(../../assets/ui/b.webp)}");
  r = run();
  assert.equal(r.status, 0, "URL ngoài miền phải bỏ qua, path tuyệt đối phải kiểm: " + r.stdout);
  assert.match(r.stdout, /external 1/, "phải đếm 1 tham chiếu ngoài miền");
  write(css, "#a{background:url(//cdn.example.com/assets/ui/z.png)} #b{background:url(../../assets/ui/b.webp)}");
  r = run();
  assert.equal(r.status, 0, "URL protocol-relative phải bỏ qua: " + r.stdout);
  assert.match(r.stdout, /external 1/, "phải đếm URL protocol-relative");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/ui/${ten}.png)}");
  r = run();
  assert.equal(r.status, 0, "URL động không được tạo missing giả: " + r.stdout);
  assert.doesNotMatch(r.stdout, /MISSING/, "URL động không được sinh MISSING");
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(css, "#a{background:url(../../assets/ui/A.PNG)} #b{background:url(../../assets/ui/b.webp)}");
  r = run();
  assert.equal(r.status, 1, "sai hoa/thường phải đỏ");
  assert.match(r.stdout, /MISSING assets\/ui\/A\.PNG/);
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(path.join(tmp, "assets/ui/a.png"), "HTML");
  r = run();
  assert.equal(r.status, 1, "file ảnh hỏng nội dung phải đỏ");
  assert.match(r.stdout, /BROKEN assets\/ui\/a\.png/);
  write(path.join(tmp, "assets/ui/a.png"), PNG);

  write(allow, "missing assets/ui/*.webp\n");
  r = run();
  assert.equal(r.status, 2, "allowlist wildcard phải dừng");
  assert.match(r.stdout, /STOP: allowlist không hợp lệ/);
  fs.rmSync(allow);

  const payload = path.join(tmp, "payload");
  write(path.join(payload, "assets/ui/a.png"), PNG);
  write(path.join(payload, "assets/ui/b.webp"), WEBP);
  assert.equal(run(["--payload", payload]).status, 0, "sha trùng thì xanh");

  const payloadAssets = path.join(tmp, "payload-assets", "assets");
  write(path.join(payloadAssets, "ui/a.png"), PNG);
  write(path.join(payloadAssets, "ui/b.webp"), WEBP);
  assert.equal(run(["--payload", payloadAssets]).status, 0, "--payload nhận cả thư mục assets");

  write(path.join(payload, "assets/ui/a.png"), Buffer.concat([PNG, Buffer.from([1])]));
  r = run(["--payload", payload]);
  assert.equal(r.status, 1, "media lệch sha phải đỏ kể cả không --strict");
  assert.match(r.stdout, /CONFLICT assets\/ui\/a\.png/);

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/data/x.json)}");
  write(path.join(tmp, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
  write(path.join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');
  write(path.join(payload, "assets/ui/a.png"), PNG);
  assert.equal(run(["--payload", payload]).status, 0, "JSON lệch chỉ đỏ khi --strict");
  write(path.join(payload, "assets/data/x.json"), '{"a":"assets/ui/b.webp"}');
  const strict = run(["--payload", payload, "--strict"]);
  assert.equal(strict.status, 1, "--strict phải đỏ khi JSON lệch");
  assert.match(strict.stdout, /JSON-DIFF assets\/data\/x\.json/);
  write(path.join(payload, "assets/data/x.json"), '{"a":"assets/ui/a.png"}');

  write(path.join(payload, "assets/ui/a.png"), PNG);
  write(path.join(tmp, "assets/ui/a.png"), "");
  r = run(["--payload", payload]);
  assert.equal(r.status, 1, "file rỗng trong repo không được payload che");
  assert.match(r.stdout, /BROKEN assets\/ui\/a\.png/);
  write(path.join(tmp, "assets/ui/a.png"), PNG);

  const overlay = path.join(tmp, "overlay");
  write(path.join(overlay, "assets/ui/b.webp"), Buffer.concat([WEBP, Buffer.from([1])]));
  fs.rmSync(path.join(tmp, "assets/ui/b.webp"));
  assert.equal(run(["--overlay", overlay]).status, 0, "overlay phải cứu file thiếu trong git");
  write(path.join(payload, "assets/ui/b.webp"), Buffer.concat([WEBP, Buffer.from([2])]));
  r = run(["--overlay", overlay, "--payload", payload]);
  assert.equal(r.status, 1, "overlay lệch payload phải đỏ");
  assert.match(r.stdout, /CONFLICT assets\/ui\/b\.webp/);
  fs.rmSync(path.join(payload, "assets/ui/b.webp"));
  write(path.join(tmp, "assets/ui/b.webp"), WEBP);

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/ui/only-payload.png)}");
  write(path.join(payload, "assets/ui/only-payload.png"), PNG);
  assert.equal(run(["--payload", payload]).status, 0, "file chỉ có trong payload phải xanh ở chế độ hợp nhất");
  r = run(["--payload", payload, "--packaged"]);
  assert.equal(r.status, 1, "packaged mode không được fallback payload");
  assert.match(r.stdout, /MISSING assets\/ui\/only-payload\.png/);
  fs.rmSync(path.join(payload, "assets/ui/only-payload.png"));
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(path.join(tmp, "src/game/t.js"), 'const a="assets/ui/khong-co.png";const b=`${id}`;');
  r = run();
  assert.equal(r.status, 1, "literal trước template vẫn phải kiểm");
  assert.match(r.stdout, /MISSING assets\/ui\/khong-co\.png/);
  write(path.join(tmp, "src/game/t.js"), 'const a="assets/ui/khong-co.png?v=${id}";');
  r = run();
  assert.equal(r.status, 1, "query string không được che pathname thiếu");
  assert.match(r.stdout, /MISSING assets\/ui\/khong-co\.png/);
  fs.rmSync(path.join(tmp, "src/game/t.js"));

  write(path.join(tmp, "src/game/dyn.js"), '// assets/web/item/items.json');
  r = run();
  assert.equal(r.status, 1, "asset động nối chuỗi vẫn phải được kiểm");
  assert.match(r.stdout, /MISSING assets\/web\/item\/items\.json/);
  fs.rmSync(path.join(tmp, "src/game/dyn.js"));

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/data/y.json)}");
  write(path.join(payload, "assets/data/y.json"), "{");
  r = run(["--payload", payload]);
  assert.equal(r.status, 1, "JSON chỉ trong payload vẫn phải parse");
  assert.match(r.stdout, /BAD-JSON assets\/data\/y\.json/);
  fs.rmSync(path.join(payload, "assets/data/y.json"));
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(path.join(tmp, "out.html"), '<img src="../../assets/ui/a.png">');
  r = run();
  assert.equal(r.status, 1, "HTML root với ../../assets phải là ngoài bundle");
  assert.match(r.stdout, /INVALID/);
  fs.rmSync(path.join(tmp, "out.html"));

  write(path.join(tmp, "src/game/t2.js"), 'const a="assets/ui/no%20such.png";');
  r = run();
  assert.equal(r.status, 1, "URL %20 phải decode và kiểm");
  assert.match(r.stdout, /MISSING assets\/ui\/no such\.png/);
  fs.rmSync(path.join(tmp, "src/game/t2.js"));

  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)} #c{background:url(../../assets/data/z.json)}");
  write(path.join(payload, "assets/data/z.json"), '{"icon":"assets/ui/khong-co2.png"}');
  r = run(["--payload", payload]);
  assert.equal(r.status, 1, "JSON trong payload phải kiểm dependency bên trong");
  assert.match(r.stdout, /MISSING assets\/ui\/khong-co2\.png/);
  fs.rmSync(path.join(payload, "assets/data/z.json"));
  write(css, "#a{background:url(../../assets/ui/a.png)} #b{background:url(../../assets/ui/b.webp)}");

  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));
  write(path.join(tmp, "assets/web/map/full/jmo/c1.json"), JSON.stringify(mapIndex().jmo.c1));
  write(path.join(tmp, "assets/web/map/full/1/0_0.webp"), WEBP);
  write(path.join(tmp, "assets/web/map/full/1/objects.json"), "{}");
  write(path.join(tmp, "assets/web/map/full/1/mini.jpg"), JPG);
  assert.equal(run().status, 0, "index map hợp lệ phải xanh");
  const hongMaps = mapIndex();
  hongMaps.maps = [];
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(hongMaps));
  r = run();
  assert.equal(r.status, 1, "maps là mảng/rỗng phải đỏ");
  assert.match(r.stdout, /MAP-INDEX maps/);
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));
  const hongDim = mapIndex();
  Object.assign(hongDim.jmo.c1, { w: 0, h: 0, gw: 0, gh: 0, cw: 0, ch: 0, blocked: 0, obs: "AA==" });
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(hongDim));
  r = run();
  assert.equal(r.status, 1, "collision kích thước 0 phải đỏ");
  assert.match(r.stdout, /MAP-JMO c1\.(gw|w|width)/);
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));
  write(path.join(tmp, "assets/web/map/full/index.json"), "null");
  r = run();
  assert.equal(r.status, 1, "index null phải đỏ");
  assert.match(r.stdout, /MAP-INDEX JSON\/object/);
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));
  write(path.join(tmp, "assets/web/map/full/1/0_0.webp"), "");
  r = run();
  assert.equal(r.status, 1, "tile rỗng phải đỏ");
  assert.match(r.stdout, /BROKEN assets\/web\/map\/full\/1\/0_0\.webp/);
  write(path.join(tmp, "assets/web/map/full/1/0_0.webp"), WEBP);
  fs.rmSync(path.join(tmp, "assets/web/map/full/1/0_0.webp"));
  write(path.join(tmp, "assets/web/map/full/1/99999_99999.webp"), WEBP);
  r = run();
  assert.equal(r.status, 1, "tile ngoài nx/ny phải đỏ");
  assert.match(r.stdout, /MAP-TILE-RANGE c1 99999_99999\.webp/);
  fs.rmSync(path.join(tmp, "assets/web/map/full/1/99999_99999.webp"));
  write(path.join(tmp, "assets/web/map/full/1/0_0.webp"), WEBP);
  const hongObs = mapIndex();
  hongObs.jmo.c1.obs = "!";
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(hongObs));
  r = run();
  assert.equal(r.status, 1, "obs không phải base64 phải đỏ");
  assert.match(r.stdout, /MAP-JMO c1\.obs base64 sai/);
  const hongBits = mapIndex();
  hongBits.jmo.c1.blocked = 1;
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(hongBits));
  r = run();
  assert.equal(r.status, 1, "obs bitcount lệch blocked phải đỏ");
  assert.match(r.stdout, /MAP-JMO c1\.obs bits 0 != blocked 1/);
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));
  fs.rmSync(path.join(tmp, "assets/web/map/full/1/0_0.webp"));
  r = run();
  assert.equal(r.status, 1, "index khai jmo thiếu tile phải đỏ");
  assert.match(r.stdout, /MAP-TILES c1/);
  write(path.join(tmp, "assets/web/map/full/1/0_0.webp"), WEBP);
  const hongJmo = mapIndex();
  delete hongJmo.jmo.c1;
  hongJmo.jmoFiles = [];
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(hongJmo));
  r = run();
  assert.equal(r.status, 1, "maps.jmo thiếu index.jmo phải đỏ");
  assert.match(r.stdout, /MAP-JMO c1 -> c1 thiếu index\.jmo/);
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));

  const jmoIdx = mapIndex();
  jmoIdx.jmo = {};
  jmoIdx.jmoFiles = ["c1"];
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(jmoIdx));
  write(path.join(tmp, "assets/web/map/full/jmo/c1.json"), JSON.stringify(mapIndex().jmo.c1));
  assert.equal(run().status, 0, "index jmoFiles + tệp jmo phải xanh");
  fs.rmSync(path.join(tmp, "assets/web/map/full/jmo/c1.json"));
  r = run();
  assert.equal(r.status, 1, "thiếu tệp jmo trong jmoFiles phải đỏ");
  assert.match(r.stdout, /MAP-JMO-FILE c1/);
  write(path.join(tmp, "assets/web/map/full/jmo/c1.json"), JSON.stringify(mapIndex().jmo.c1));

  const lechJmo = mapIndex();
  lechJmo.jmoFiles = ["c1", "c2"];
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(lechJmo));
  r = run();
  assert.equal(r.status, 1, "jmoFiles lệch maps.jmo phải đỏ");
  assert.match(r.stdout, /MAP-JMO-FILES không khớp/);
  const unsafeJmo = mapIndex();
  unsafeJmo.jmoFiles = ["../c1"];
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(unsafeJmo));
  r = run();
  assert.equal(r.status, 1, "jmoFiles sai tên phải đỏ");
  assert.match(r.stdout, /MAP-JMO-FILE sai tên/);
  write(path.join(tmp, "assets/web/map/full/index.json"), JSON.stringify(mapIndex()));

  write(path.join(tmp, "assets/data/bad.json"), "{");
  r = run();
  assert.equal(r.status, 1, "JSON hỏng phải đỏ");
  assert.match(r.stdout, /BAD-JSON assets\/data\/bad\.json/);
  fs.rmSync(path.join(tmp, "assets/data/bad.json"));

  const empty = path.join(tmp, "empty-bundle");
  write(path.join(empty, "index.html"), "<html></html>");
  write(path.join(empty, "src/game/x.js"), "const a=1;");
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
